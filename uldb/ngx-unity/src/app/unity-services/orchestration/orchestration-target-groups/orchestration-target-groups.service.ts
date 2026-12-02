import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { PaginatedResult } from 'src/app/shared/SharedEntityTypes/paginated.type';
import { SearchCriteria } from 'src/app/shared/table-functionality/search-criteria';
import { TableApiServiceService } from 'src/app/shared/table-functionality/table-api-service.service';
import { InventoryGroupRules, OrchestrationTarget, OrchestrationTargetGroup } from './orchestration-target-groups.type';

@Injectable()
export class OrchestrationTargetGroupsService {
  private readonly endpoint = 'customer/inventory_groups/';

  constructor(private http: HttpClient, private tableService: TableApiServiceService) { }

  getTargetGroups(criteria: SearchCriteria): Observable<PaginatedResult<OrchestrationTargetGroup>> {
    return this.tableService.getData<PaginatedResult<OrchestrationTargetGroup>>(this.endpoint, criteria);
  }

  getTargetGroup(uuid: string): Observable<OrchestrationTargetGroup> {
    return this.http.get<OrchestrationTargetGroup>(`${this.endpoint}${uuid}/`);
  }

  saveTargetGroup(data: OrchestrationTargetGroup, uuid?: string): Observable<OrchestrationTargetGroup> {
    return uuid
      ? this.http.put<OrchestrationTargetGroup>(`${this.endpoint}${uuid}/`, data)
      : this.http.post<OrchestrationTargetGroup>(this.endpoint, data);
  }

  deleteTargetGroup(uuid: string): Observable<any> {
    return this.http.delete(`${this.endpoint}${uuid}/`);
  }

  toggleTargetGroup(uuid: string): Observable<OrchestrationTargetGroup> {
    return this.http.get<OrchestrationTargetGroup>(`${this.endpoint}${uuid}/toggle/`);
  }

  getTags(): Observable<any> {
    return this.http.get<any>('customer/tags/?page_size=0');
  }

  getCloudAccounts(): Observable<any> {
    return this.http.get<any>('customer/cloud_fast/?page_size=0');
  }

  searchInventory(search: string): Observable<OrchestrationTarget[]> {
    return this.http.get<OrchestrationTarget[]>('customer/advanced_search_fast/', {
      params: { search }
    });
  }

  previewDynamicInventory(rules: InventoryGroupRules): Observable<{ count: number; targets: OrchestrationTarget[] }> {
    return this.http.post<{ count: number; targets: OrchestrationTarget[] }>(
      `${this.endpoint}preview/`,
      { rules }
    );
  }
}
