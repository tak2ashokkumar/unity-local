import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, ValidationErrors } from '@angular/forms';
import { forkJoin, Observable, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import {
  CUSTOM_DASHBOARD_APM_APPLICATIONS, CUSTOM_DASHBOARD_APM_SERVICES, CUSTOM_DASHBOARD_BY_ID, CUSTOM_DASHBOARD_FILTER_OPTIONS
} from '../app-custom-dashboards-endpoint.const';
import { CUSTOM_DASHBOARD_GLOBAL_FILTERS, CUSTOM_DASHBOARD_SOURCE_KINDS, CUSTOM_DASHBOARD_TIMEFRAMES } from '../app-custom-dashboards.const';
import {
  CustomDashboard, CustomDashboardApmApplication, CustomDashboardApmOptions, CustomDashboardApmService, CustomDashboardDefinition,
  CustomDashboardFilterOption, CustomDashboardFilterOptionGroup, CustomDashboardFilterOptionsResponse, CustomDashboardGlobalFilter,
  CustomDashboardListResponse, CustomDashboardPanel, CustomDashboardScope
} from '../app-custom-dashboards.type';

// An enabled filter applies to the whole dashboard, to specific panels, or both; with
// "Specific panels" it must name at least one panel.
export function AppliesToValidator(group: AbstractControl): ValidationErrors | null {
  if (!group.get('enabled').value) {
    return null;
  }
  const appliesDashboard: boolean = group.get('applies_dashboard').value;
  const appliesPanels: boolean = group.get('applies_panels').value;
  const targets: string[] = group.get('targets').value || [];
  if (!appliesDashboard && !appliesPanels) {
    return { appliesToRequired: true };
  }
  return appliesPanels && !targets.length ? { targetsRequired: true } : null;
}

// "Applies to" in the builder, and how it is saved with the contract's fields:
// - Whole dashboard: global_filters[].scope_mode = 'all' (one filter at the top of the dashboard).
// - Specific panels: each chosen panel gets filter_overrides[key] = { mode: 'override', value }
//   (its own filter, starting from the dashboard default, which overrides the top one).
// - Only specific panels: scope_mode = 'panels' + targets, so there is no filter at the top.
@Injectable()
export class AppCustomDashboardGlobalFiltersService {

  constructor(private http: HttpClient,
    private builder: FormBuilder) { }

  // No key: the server returns all 12 filter keys with their options.
  getFilterOptions(): Observable<CustomDashboardFilterOptionsResponse> {
    return this.http.get<CustomDashboardFilterOptionsResponse>(CUSTOM_DASHBOARD_FILTER_OPTIONS());
  }

  // Options the UI builds itself, as the story defines these filters (whatever the filter-options
  // API sends for them today):
  // - Public Cloud: the providers that have accounts (AWS, Azure, GCP, Oracle Cloud).
  // - Account / Subscription: every Public Cloud account, from the same accounts the Data Scope
  //   tree lists. accounts null = the accounts could not be loaded.
  // - Cloud Type: Data Center, Private Cloud and Public Cloud (the Data Scope source kinds).
  // - Time Range: the story's ranges incl. Last 90 days (CUSTOM_DASHBOARD_TIMEFRAMES), the same list
  //   as the widget Time Range.
  addPublicCloudOptions(groups: CustomDashboardFilterOptionGroup[], accounts: CustomDashboardScope[]): CustomDashboardFilterOptionGroup[] {
    const providers: CustomDashboardFilterOption[] = [];
    (accounts || []).filter(a => a.provider && !providers.some(p => p.id === a.provider.id))
      .forEach(a => providers.push({ id: a.provider.id, name: a.provider.name }));
    const accountOptions: CustomDashboardFilterOption[] = (accounts || []).map(a => ({ id: a.id, name: a.provider ? `${a.name} (${a.provider.name})` : a.name }));
    const reason = accounts ? 'No public cloud accounts found.' : 'Failed to fetch public cloud accounts.';
    const uiGroups: CustomDashboardFilterOptionGroup[] = [
      { key: 'publiccloud', available: providers.length > 0, reason: providers.length ? null : reason, options: providers },
      { key: 'account', available: accountOptions.length > 0, reason: accountOptions.length ? null : reason, options: accountOptions },
      { key: 'cloudtype', available: true, reason: null, options: CUSTOM_DASHBOARD_SOURCE_KINDS.map(k => ({ id: k.value, name: k.label })) },
      { key: 'timerange', available: true, reason: null, options: CUSTOM_DASHBOARD_TIMEFRAMES.map(t => ({ id: t.value, name: t.label })) }
    ];
    return this.mergeOptionGroups(groups, uiGroups);
  }

  // Application and Service values from the existing APM APIs: every application, then the
  // services of each application (app_id). page_size=0 asks for the whole list; a paginated
  // answer ({ results }) is read too. A failed services call leaves that application's services
  // out; services is null when every services call failed.
  getApmOptions(): Observable<CustomDashboardApmOptions> {
    const params: HttpParams = new HttpParams().set('page_size', 0);
    return this.http.get<CustomDashboardApmApplication[] | CustomDashboardListResponse<CustomDashboardApmApplication>>(
      CUSTOM_DASHBOARD_APM_APPLICATIONS(), { params }).pipe(switchMap(res => {
        const applications = this.toList(res);
        if (!applications.length) {
          const empty: CustomDashboardApmOptions = { applications, services: [] };
          return of(empty);
        }
        const requests = applications.map(app => this.http.get<CustomDashboardApmService[] | CustomDashboardListResponse<CustomDashboardApmService>>(
          CUSTOM_DASHBOARD_APM_SERVICES(), { params: params.set('app_id', app.id) }).pipe(
            map(list => this.toList(list)),
            catchError(() => of(null))));
        return forkJoin(requests).pipe(map((lists: CustomDashboardApmService[][]): CustomDashboardApmOptions => {
          const loaded = lists.filter(list => list);
          return { applications, services: loaded.length ? loaded.reduce((all, list) => all.concat(list), [] as CustomDashboardApmService[]) : null };
        }));
      }));
  }

  // Application / Service options the UI builds from the APM APIs (whatever the filter-options
  // API sends for them today). Values: the application id and the service uuid. A service is
  // shown with its application, e.g. "cart (astronomy-shop)", because the same service name can
  // appear in more than one application. apm null = the applications could not be loaded.
  addApmOptions(groups: CustomDashboardFilterOptionGroup[], apm: CustomDashboardApmOptions): CustomDashboardFilterOptionGroup[] {
    const applications = apm ? apm.applications : [];
    const applicationOptions: CustomDashboardFilterOption[] = applications.map(a => ({ id: `${a.id}`, name: a.name }));
    const serviceOptions: CustomDashboardFilterOption[] = (apm && apm.services ? apm.services : []).map(s => {
      const application = applications.find(a => a.id === s.parent_app);
      return { id: s.uuid || `${s.id}`, name: application ? `${s.name} (${application.name})` : s.name };
    });
    const applicationReason = apm ? 'No applications found.' : 'Failed to fetch applications.';
    const serviceReason = apm && apm.services ? 'No services found.' : 'Failed to fetch services.';
    const uiGroups: CustomDashboardFilterOptionGroup[] = [
      { key: 'application', available: applicationOptions.length > 0, reason: applicationOptions.length ? null : applicationReason, options: applicationOptions },
      { key: 'service', available: serviceOptions.length > 0, reason: serviceOptions.length ? null : serviceReason, options: serviceOptions }
    ];
    return this.mergeOptionGroups(groups, uiGroups);
  }

  // Global filters are part of the definition and saved with PATCH. The complete definition is
  // sent, so the panels are kept; they carry the per-panel filter overrides. The dashboard's
  // timeframe (there is no Timeframe field on the Basics step) follows the Time Range filter's
  // default when one is set.
  saveGlobalFilters(dashboard: CustomDashboard, globalFilters: CustomDashboardGlobalFilter[], panels: CustomDashboardPanel[]): Observable<CustomDashboard> {
    const body: { expected_version: number, definition: CustomDashboardDefinition, timeframe?: string } = {
      expected_version: dashboard.version,
      definition: { ...(dashboard.definition || {}), panels, global_filters: globalFilters }
    };
    const timeRange = globalFilters.find(f => f.key === 'timerange');
    if (timeRange && timeRange.enabled && timeRange.default_values.length) {
      body.timeframe = timeRange.default_values[0];
    }
    return this.http.patch<CustomDashboard>(CUSTOM_DASHBOARD_BY_ID(dashboard.uuid), body);
  }

  // Saved filters keep their order and status; filters never saved follow in the default order
  // and start Off. Panels chosen under "Specific panels" are the targets plus every panel that
  // overrides the filter.
  buildFiltersForm(saved: CustomDashboardGlobalFilter[], groups: CustomDashboardFilterOptionGroup[], panels: CustomDashboardPanel[]): FormGroup {
    const savedKeys = (saved || []).map(f => f.key);
    const keys = [...savedKeys, ...CUSTOM_DASHBOARD_GLOBAL_FILTERS.map(f => f.key).filter(k => !savedKeys.includes(k))];
    return this.builder.group({
      'filters': this.builder.array(keys.map(key => {
        const filter = (saved || []).find(f => f.key === key);
        const group = groups.find(g => g.key === key);
        const available = group ? group.available : false;
        const overridden = (panels || []).filter(p => p.filter_overrides && p.filter_overrides[key] && p.filter_overrides[key].mode === 'override').map(p => p.id);
        // Targets of deleted panels are dropped.
        const targets = [...(filter && filter.targets ? filter.targets : []), ...overridden]
          .filter((id, i, all) => all.indexOf(id) === i && (panels || []).some(p => p.id === id));
        const scopeMode = filter && filter.scope_mode ? filter.scope_mode : 'all';
        return this.builder.group({
          'key': [key],
          'enabled': [available && !!filter && filter.enabled],
          'multi': [filter ? filter.multi : key !== 'timerange'],
          'applies_dashboard': [scopeMode !== 'panels'],
          'applies_panels': [scopeMode === 'panels' || overridden.length > 0],
          'targets': [targets],
          'default_values': [filter && filter.default_values ? filter.default_values : []],
        }, { validators: [AppliesToValidator] });
      }))
    });
  }

  // `any` is the reactive-form raw value boundary.
  toGlobalFilters(value: any): CustomDashboardGlobalFilter[] {
    return value.filters.map(f => {
      const onlyPanels = !f.applies_dashboard && f.applies_panels;
      const filter: CustomDashboardGlobalFilter = {
        key: f.key,
        enabled: f.enabled,
        multi: f.multi,
        scope_mode: onlyPanels ? 'panels' : 'all',
        default_values: this.getDefaultValues(f)
      };
      if (onlyPanels) {
        filter.targets = f.targets;
      }
      return filter;
    });
  }

  // Each panel chosen under "Specific panels" of an enabled filter overrides it, starting from
  // the dashboard default; every other override of these filters is cleared. Overrides of keys
  // this step does not manage are left as they are.
  // `any` is the reactive-form raw value boundary.
  toPanelsWithOverrides(value: any, panels: CustomDashboardPanel[]): CustomDashboardPanel[] {
    return (panels || []).map(panel => {
      const overrides = { ...(panel.filter_overrides || {}) };
      value.filters.forEach(f => {
        delete overrides[f.key];
        if (f.enabled && f.applies_panels && (f.targets || []).includes(panel.id)) {
          overrides[f.key] = { mode: 'override', value: this.getDefaultValues(f) };
        }
      });
      const updated: CustomDashboardPanel = { ...panel, filter_overrides: overrides };
      if (!Object.keys(overrides).length) {
        delete updated.filter_overrides;
      }
      return updated;
    });
  }

  // `any` is the reactive-form raw value boundary.
  private getDefaultValues(filter: any): string[] {
    const values: string[] = filter.default_values || [];
    return filter.multi ? values : values.slice(0, 1);
  }

  // The UI-built groups replace the filter-options ones with the same key; the rest follow.
  private mergeOptionGroups(groups: CustomDashboardFilterOptionGroup[], uiGroups: CustomDashboardFilterOptionGroup[]): CustomDashboardFilterOptionGroup[] {
    return [
      ...groups.map(group => uiGroups.find(u => u.key === group.key) || group),
      ...uiGroups.filter(u => !groups.some(g => g.key === u.key))
    ];
  }

  // A plain list, or the results of a paginated answer.
  private toList<T>(res: T[] | CustomDashboardListResponse<T>): T[] {
    return Array.isArray(res) ? res : (res && res.results) || [];
  }
}
