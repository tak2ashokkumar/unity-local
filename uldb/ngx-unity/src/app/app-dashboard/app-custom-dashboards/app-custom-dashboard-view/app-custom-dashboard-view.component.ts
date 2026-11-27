import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { forkJoin, interval, of, Subject } from 'rxjs';
import { catchError, finalize, takeUntil } from 'rxjs/operators';
import { AppNotificationService } from 'src/app/shared/app-notification/app-notification.service';
import { Notification } from 'src/app/shared/app-notification/notification.type';
import { AppSpinnerService } from 'src/app/shared/app-spinner/app-spinner.service';
import { IMultiSelectSettings, IMultiSelectTexts } from 'src/app/shared/multiselect-dropdown/types';
import { AppCustomDashboardDataScopeService } from '../app-custom-dashboard-data-scope/app-custom-dashboard-data-scope.service';
import { AppCustomDashboardGlobalFiltersService } from '../app-custom-dashboard-global-filters/app-custom-dashboard-global-filters.service';
import { CUSTOM_DASHBOARD_VIEW_INLINE_FILTERS, getCustomDashboardErrorMessage } from '../app-custom-dashboards.const';
import { CustomDashboard, CustomDashboardFilterScopeSummary, CustomDashboardViewFilter } from '../app-custom-dashboards.type';
import { AppCustomDashboardViewService, CustomDashboardPanelViewData } from './app-custom-dashboard-view.service';

// Dashboard view of a Custom Dashboard. Layout and behaviour follow the default dashboards
// (Navigator Central, Public Cloud Compute): top bar with the "Whole dashboard" filters that
// apply on the Apply button, then one section per panel. A panel may carry its own filters
// ("Specific panels") that override the top ones for that panel only. Each panel is drawn and
// loaded by app-custom-dashboard-panel-view (also used by the wizard's Review & Publish step).
@Component({
  selector: 'app-custom-dashboard-view',
  templateUrl: './app-custom-dashboard-view.component.html',
  styleUrls: ['./app-custom-dashboard-view.component.scss'],
  providers: [AppCustomDashboardViewService, AppCustomDashboardGlobalFiltersService, AppCustomDashboardDataScopeService],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppCustomDashboardViewComponent implements OnInit, OnDestroy {
  private readonly ngUnsubscribe = new Subject<void>();
  private readonly stopAutoRefresh = new Subject<void>();
  dashboardId: string;
  appliedFilterCriteria: { [key: string]: string[] } = {};

  dashboard: CustomDashboard;
  dashboardUnavailable = false;
  canManage = false;
  refreshedText = '';
  refreshLabel = '';
  refreshCountdown = 0;

  topFilters: CustomDashboardViewFilter[] = [];
  // Up to CUSTOM_DASHBOARD_VIEW_INLINE_FILTERS global filters sit in the title bar; more get their own bar.
  inlineFilters = true;
  filterForm: FormGroup;
  scopeSummaries: CustomDashboardFilterScopeSummary[] = [];
  multiselectSettings: IMultiSelectSettings = {
    isSimpleArray: false,
    lableToDisplay: 'name',
    keyToSelect: 'id',
    selectAsObject: false,
    enableSearch: true,
    checkedStyle: 'fontawesome',
    buttonClasses: 'btn btn-default btn-block',
    dynamicTitleMaxItems: 2,
    displayAllSelectedText: true,
    showCheckAll: true,
    showUncheckAll: true,
    maxHeight: '240px'
  };
  singleSelectSettings: IMultiSelectSettings = {
    ...this.multiselectSettings,
    selectionLimit: 1,
    autoUnselect: true,
    showCheckAll: false
  };
  multiselectTexts: IMultiSelectTexts = {
    checkAll: 'Select all',
    uncheckAll: 'Unselect all',
    checked: 'item selected',
    checkedPlural: 'items selected',
    searchPlaceholder: 'Find',
    // Nothing selected means the filter is not applied, i.e. everything is shown.
    defaultTitle: 'All',
    allSelected: 'All Selected'
  };

  panelViews: CustomDashboardPanelViewData[] = [];
  // Bumped by Auto Refresh; every panel in view reloads with the same filters.
  refreshCount = 0;

  loaderNames = {
    filters: 'customDashboardViewFiltersLoader'
  };

  constructor(private svc: AppCustomDashboardViewService,
    private filtersSvc: AppCustomDashboardGlobalFiltersService,
    private dataScopeSvc: AppCustomDashboardDataScopeService,
    private spinnerSvc: AppSpinnerService,
    private notificationSvc: AppNotificationService,
    private router: Router,
    private route: ActivatedRoute,
    private cdr: ChangeDetectorRef) { }

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntil(this.ngUnsubscribe)).subscribe((params: ParamMap) => {
      this.dashboardId = params.get('dashboardId');
      this.loadFilterOptionsAndDashboard();
    });
  }

  ngOnDestroy(): void {
    this.spinnerSvc.stop(this.loaderNames.filters);
    this.stopAutoRefresh.next();
    this.stopAutoRefresh.complete();
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  // Dashboard, filter options and Public Cloud accounts (Public Cloud / Account / Cloud Type /
  // Time Range options are built by the UI) load first; then each panel (app-custom-dashboard-panel-view)
  // loads when it scrolls into view, with the values set here.
  loadFilterOptionsAndDashboard(): void {
    this.stopAutoRefresh.next();
    this.dashboardUnavailable = false;
    this.filterForm = null;
    this.panelViews = [];
    this.refreshedText = this.svc.getRefreshedText();
    this.spinnerSvc.start(this.loaderNames.filters);
    forkJoin([
      this.svc.getDashboard(this.dashboardId),
      this.filtersSvc.getFilterOptions().pipe(catchError(() => of(null))),
      this.dataScopeSvc.getPublicCloudScopes().pipe(catchError(() => of(null)))
    ]).pipe(takeUntil(this.ngUnsubscribe), finalize(() => this.stopLoader(this.loaderNames.filters)))
      .subscribe(([dashboard, options, accounts]) => {
        const groups = this.filtersSvc.addPublicCloudOptions((options && options.results) || [], accounts ? accounts.results : null);
        this.dashboard = dashboard;
        this.canManage = this.svc.canManageDashboard(dashboard);
        this.refreshLabel = this.svc.getRefreshLabel(dashboard);
        this.topFilters = this.svc.getTopFilters(dashboard, groups);
        this.inlineFilters = this.topFilters.length <= CUSTOM_DASHBOARD_VIEW_INLINE_FILTERS;
        this.filterForm = this.svc.buildFilterForm(this.topFilters);
        this.panelViews = this.svc.convertToPanelViews(dashboard, groups);
        this.updateAppliedFilterCriteria();
        this.loadData();
        this.startAutoRefresh();
      }, (err: HttpErrorResponse) => {
        this.dashboardUnavailable = true;
        // e.g. "Analytics dashboard access denied." or "Not found." from the server.
        const reason = getCustomDashboardErrorMessage(err.error);
        this.notificationSvc.error(new Notification(reason ? `Unable to open the dashboard: ${reason}` : 'Failed to load the dashboard. Please try again!!'));
      });
  }

  // Applies the top filters to every panel (each panel keeps its own override filters).
  applyFilters(): void {
    this.updateAppliedFilterCriteria();
    this.loadData();
    this.startAutoRefresh();
  }

  // Rebuilds the filters from the saved defaults and reloads every panel.
  refreshFilters(): void {
    this.loadFilterOptionsAndDashboard();
  }

  // A panel's own filters reload only that panel (it gets new values).
  applyPanelFilters(view: CustomDashboardPanelViewData): void {
    view.appliedFilters = view.filterForm.getRawValue();
    this.svc.setPanelLoadValues(view, this.dashboard, this.appliedFilterCriteria);
  }

  getMultiselectSettings(filter: CustomDashboardViewFilter): IMultiSelectSettings {
    return filter.multi ? this.multiselectSettings : this.singleSelectSettings;
  }

  getCountdownLabel(): string {
    return this.svc.getCountdownLabel(this.refreshCountdown);
  }

  // Refused when the dashboard's permissions do not include Manage Dashboard (the button is
  // hidden by accessControl in that case).
  goToEdit(): void {
    if (!this.canManage) {
      return;
    }
    this.router.navigate(['../edit'], { relativeTo: this.route });
  }

  goBack(): void {
    this.router.navigate(['../../'], { relativeTo: this.route });
  }

  trackByIndex(index: number): number {
    return index;
  }

  trackByFilter(_index: number, filter: CustomDashboardViewFilter): string {
    return filter.key;
  }

  trackByPanel(_index: number, view: CustomDashboardPanelViewData): string {
    return view.panel.id;
  }

  // ---------- private helpers ----------

  private updateAppliedFilterCriteria(): void {
    this.appliedFilterCriteria = this.filterForm ? this.filterForm.getRawValue() : {};
    this.scopeSummaries = this.svc.getScopeSummaries(this.topFilters, this.appliedFilterCriteria);
  }

  // Every panel gets new values from the applied filters; the panels in view reload with them
  // (lazy loading: the others load with them once they scroll into view).
  private loadData(): void {
    if (!this.dashboard || !this.filterForm) {
      return;
    }
    this.refreshedText = this.svc.getRefreshedText();
    this.panelViews.forEach(view => this.svc.setPanelLoadValues(view, this.dashboard, this.appliedFilterCriteria));
  }

  private stopLoader(loaderName: string): void {
    this.spinnerSvc.stop(loaderName);
    this.cdr.markForCheck();
  }

  // Auto refresh reloads every panel already in view with the applied filters (a new `refresh`
  // count; the others load when they scroll into view); the countdown restarts on Apply.
  private startAutoRefresh(): void {
    this.stopAutoRefresh.next();
    const seconds = this.dashboard && this.dashboard.refresh ? this.dashboard.refresh_interval_in_sec : 0;
    this.refreshCountdown = seconds || 0;
    if (!seconds) {
      return;
    }
    interval(1000).pipe(takeUntil(this.stopAutoRefresh), takeUntil(this.ngUnsubscribe)).subscribe(() => {
      this.refreshCountdown--;
      if (this.refreshCountdown <= 0) {
        this.refreshCountdown = seconds;
        this.refreshedText = this.svc.getRefreshedText();
        this.refreshCount++;
      }
      this.cdr.markForCheck();
    });
  }
}
