import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { AppUtilityService } from 'src/app/shared/app-utility/app-utility.service';
import { UnityUserApplicableModulePermission } from 'src/app/shared/SharedEntityTypes/loggedin-user.type';
import { PaginatedResult } from 'src/app/shared/SharedEntityTypes/paginated.type';
import { SearchCriteria } from 'src/app/shared/table-functionality/search-criteria';
import { TableApiServiceService } from 'src/app/shared/table-functionality/table-api-service.service';
import { UnityModules } from 'src/app/shared/unity-rbac-permissions/unity-modules';
import { PermissionService } from 'src/app/shared/unity-rbac-permissions/unity-rbac-permission.service';
import { CUSTOM_DASHBOARDS, CUSTOM_DASHBOARD_BY_ID, CUSTOM_DASHBOARD_DRAFT, CUSTOM_DASHBOARD_PUBLISH } from './app-custom-dashboards-endpoint.const';
import {
  CUSTOM_DASHBOARD_CATEGORIES, getCustomDashboardErrorMessage, getCustomDashboardPermissionNames, getCustomDashboardRefreshLabel
} from './app-custom-dashboards.const';
import { CustomDashboard, CustomDashboardPublishError } from './app-custom-dashboards.type';

@Injectable()
export class AppCustomDashboardsService {

  constructor(private http: HttpClient,
    private tableService: TableApiServiceService,
    private utilSvc: AppUtilityService,
    private permissionSvc: PermissionService) { }

  getDashboards(criteria: SearchCriteria): Observable<PaginatedResult<CustomDashboard>> {
    return this.tableService.getData<PaginatedResult<CustomDashboard>>(CUSTOM_DASHBOARDS(), criteria);
  }

  // The contract soft-deletes with expected_version in the body; HttpClient.delete in
  // Angular 12 does not take a body, so the generic request() is used.
  deleteDashboard(uuid: string, version: number): Observable<void> {
    return this.http.request<void>('DELETE', CUSTOM_DASHBOARD_BY_ID(uuid), { body: { expected_version: version } });
  }

  publishDashboard(uuid: string, version: number): Observable<CustomDashboard> {
    return this.http.post<CustomDashboard>(CUSTOM_DASHBOARD_PUBLISH(uuid), { expected_version: version });
  }

  // Published -> Draft switch: the server answers with the full dashboard (status draft, version
  // + 1). 503 = the published data could not be cleaned up, the dashboard stays published and the
  // user can try again. The caller still checks the returned status.
  moveToDraft(uuid: string, version: number): Observable<CustomDashboard> {
    return this.http.post<CustomDashboard>(CUSTOM_DASHBOARD_DRAFT(uuid), { expected_version: version });
  }

  // Publish answers 400 with { errors: [{ field, panel_id, widget_id, message }] } when the
  // dashboard is not ready, and 503 when publishing is unavailable (the draft is kept). Move to
  // Draft answers 503 when the published data could not be cleaned up (it stays published and can
  // be retried). Any other failure shows the server's reason (see getCustomDashboardErrorMessage).
  getStatusChangeErrorMessage(err: HttpErrorResponse, publish: boolean): string {
    const action = publish ? 'publish' : 'move to draft';
    const reason = getCustomDashboardErrorMessage(err.error);
    if (publish && err.status === 503) {
      return reason ? `Unable to publish: ${reason} The dashboard is kept as draft.` : 'Publishing is unavailable right now. The dashboard is kept as draft.';
    }
    if (!publish && err.status === 503) {
      return reason ? `Unable to move to draft: ${reason} Please try again.`
        : 'Unable to move to draft right now. The dashboard is still published; please try again.';
    }
    const publishErrors: CustomDashboardPublishError[] = err.error && Array.isArray(err.error.errors) ? err.error.errors : [];
    if (publishErrors.length) {
      const more = publishErrors.length > 1 ? ` (+${publishErrors.length - 1} more)` : '';
      return `Unable to ${action}: ${publishErrors[0].message}${more}`;
    }
    return reason ? `Unable to ${action}: ${reason}` : `Failed to ${action} the dashboard. Please try again.`;
  }

  getDeleteErrorMessage(err: HttpErrorResponse): string {
    const reason = getCustomDashboardErrorMessage(err.error);
    return reason ? `Unable to delete: ${reason}` : 'Failed to delete the dashboard. Please try again.';
  }

  convertToViewData(data: CustomDashboard[]): CustomDashboardViewData[] {
    return data.map(d => this.convert(d));
  }

  // canView / canManage follow the same permissions the accessControl directive uses for the
  // row's controls, so the click handlers refuse exactly what the template disables.
  convert(d: CustomDashboard): CustomDashboardViewData {
    const a: CustomDashboardViewData = new CustomDashboardViewData();
    a.uuid = d.uuid;
    a.name = d.name;
    a.version = d.version;
    a.categories = this.getCategoryLabels(d.categories);
    a.refreshInterval = this.getRefreshIntervalLabel(d.refresh, d.refresh_interval_in_sec);
    a.lastModified = d.updated_at ? this.utilSvc.toUnityOneDateFormat(d.updated_at) : 'NA';
    a.isPublished = d.status === 'published';
    a.status = a.isPublished ? 'Published' : 'Draft';
    a.applicableModulePermissions = d.applicable_module_permissions || [];
    const permissions: string[] = getCustomDashboardPermissionNames(a.applicableModulePermissions,
      this.permissionSvc.getModulePermissions(UnityModules.DASHBOARD));
    a.canView = permissions.includes(this.permissionSvc.getViewPermissionName(UnityModules.DASHBOARD));
    a.canManage = permissions.includes(this.permissionSvc.getManagePermissionName(UnityModules.DASHBOARD));
    return a;
  }

  private getCategoryLabels(categories: string[]): string {
    if (!categories || !categories.length) {
      return 'NA';
    }
    return categories.map(value => {
      const category = CUSTOM_DASHBOARD_CATEGORIES.find(c => c.value === value);
      return category ? category.label : value;
    }).join(', ');
  }

  private getRefreshIntervalLabel(refresh: boolean, seconds: number): string {
    return getCustomDashboardRefreshLabel(refresh, seconds);
  }
}

export class CustomDashboardViewData {
  uuid: string;
  name: string;
  version: number;
  categories: string;
  refreshInterval: string;
  lastModified: string;
  isPublished: boolean;
  status: string;
  applicableModulePermissions: UnityUserApplicableModulePermission[] = [];
  canView: boolean;
  canManage: boolean;
  constructor() { }
}
