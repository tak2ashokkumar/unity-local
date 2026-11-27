import { DragDropModule } from '@angular/cdk/drag-drop';
import { CurrencyPipe } from '@angular/common';
import { NgModule } from '@angular/core';
import { DateTimeAdapter, MomentDateTimeAdapter, OWL_DATE_TIME_FORMATS, OWL_DATE_TIME_LOCALE } from '@busacca/ng-pick-datetime';
import { NgbDatepickerModule } from '@ng-bootstrap/ng-bootstrap';
import { NgxGraphModule } from '@swimlane/ngx-graph';
import { CalendarModule, DateAdapter } from 'angular-calendar';
import { adapterFactory } from 'angular-calendar/date-adapters/date-fns';
import { EchartsxModule } from 'echarts-for-angular';
import { ChartsModule } from 'ng2-charts';
import { CollapseModule } from 'ngx-bootstrap/collapse';
import { InfiniteScrollModule } from 'ngx-infinite-scroll';
import { MarkdownModule } from 'ngx-markdown';
import { AppCoreModule } from '../app-core/app-core.module';
import { AppHomeModule } from '../app-home/app-home.module';
import { SharedModule } from '../shared/shared.module';
import { UnityTopologyModule } from '../united-view/unity-topology/unity-topology.module';
import { AppCustomDashboardCrudComponent } from './app-custom-dashboards/app-custom-dashboard-crud/app-custom-dashboard-crud.component';
import { AppCustomDashboardDataScopeComponent } from './app-custom-dashboards/app-custom-dashboard-data-scope/app-custom-dashboard-data-scope.component';
import { AppCustomDashboardGlobalFiltersComponent } from './app-custom-dashboards/app-custom-dashboard-global-filters/app-custom-dashboard-global-filters.component';
import { AppCustomDashboardPanelCrudComponent } from './app-custom-dashboards/app-custom-dashboard-panel-crud/app-custom-dashboard-panel-crud.component';
import { AppCustomDashboardPanelPreviewComponent } from './app-custom-dashboards/app-custom-dashboard-panel-preview/app-custom-dashboard-panel-preview.component';
import { AppCustomDashboardPanelViewComponent } from './app-custom-dashboards/app-custom-dashboard-panel-view/app-custom-dashboard-panel-view.component';
import { AppCustomDashboardPanelsComponent } from './app-custom-dashboards/app-custom-dashboard-panels/app-custom-dashboard-panels.component';
import { AppCustomDashboardViewComponent } from './app-custom-dashboards/app-custom-dashboard-view/app-custom-dashboard-view.component';
import { AppCustomDashboardsComponent } from './app-custom-dashboards/app-custom-dashboards.component';
import { AppDashboardCollectionsCrudComponent } from './app-dashboard-collections/app-dashboard-collections-crud/app-dashboard-collections-crud.component';
import { AppCollectionDashboardViewComponent } from './app-dashboard-collections/app-dashboard-collections-view/app-collection-dashboard-view/app-collection-dashboard-view.component';
import { AppDashboardCollectionsViewComponent } from './app-dashboard-collections/app-dashboard-collections-view/app-dashboard-collections-view.component';
import { AppDashboardCollectionsComponent } from './app-dashboard-collections/app-dashboard-collections.component';
import { AppDashboardRoutingModule } from './app-dashboard-routing.module';
import { AppDashboardComponent } from './app-dashboard.component';
import { AppDefaultDashboardsComponent } from './app-default-dashboards/app-default-dashboards.component';
import { ApplicationOverviewDashboardComponent } from './app-default-dashboards/application-overview-dashboard/application-overview-dashboard.component';
import { AstronomyShopApplicationDashboardComponent } from './app-default-dashboards/application-overview-dashboard/astronomy-shop-application-dashboard/astronomy-shop-application-dashboard.component';
import { BankOfAnthosApplicationDashboardComponent } from './app-default-dashboards/application-overview-dashboard/bank-of-anthos-application-dashboard/bank-of-anthos-application-dashboard.component';
import { EasyTradeApplicationDashboardComponent } from './app-default-dashboards/application-overview-dashboard/easy-trade-application-dashboard/easy-trade-application-dashboard.component';
import { ExecutiveAiBusinessSummaryComponent } from './app-default-dashboards/application-overview-dashboard/executive-ai-business-summary/executive-ai-business-summary.component';
import { CloudCostOverviewDashboardComponent } from './app-default-dashboards/cloud-cost-overview-dashboard/cloud-cost-overview-dashboard.component';
import { ResourceLevelDashboardComponent } from './app-default-dashboards/cloud-cost-overview-dashboard/resource-level-dashboard/resource-level-dashboard.component';
import { ContainerKubernetesDashboardComponent } from './app-default-dashboards/container-kubernetes-dashboard/container-kubernetes-dashboard.component';
import { K8sChartCardComponent } from './app-default-dashboards/container-kubernetes-dashboard/k8s-dashboard-widgets/k8s-chart-card.component';
import { K8sDashboardSectionComponent } from './app-default-dashboards/container-kubernetes-dashboard/k8s-dashboard-widgets/k8s-dashboard-section.component';
import { K8sDataTableComponent } from './app-default-dashboards/container-kubernetes-dashboard/k8s-dashboard-widgets/k8s-data-table.component';
import { K8sKpiStripComponent } from './app-default-dashboards/container-kubernetes-dashboard/k8s-dashboard-widgets/k8s-kpi-strip.component';
import { DatabaseDashboardComponent } from './app-default-dashboards/database-dashboard/database-dashboard.component';
import { DiscoveryDashboardComponent } from './app-default-dashboards/discovery-dashboard/discovery-dashboard.component';
import { EventAnalyticsDashboardComponent } from './app-default-dashboards/event-analytics-dashboard/event-analytics-dashboard.component';
import { InfrastructureOverviewDashboardComponent } from './app-default-dashboards/infrastructure-overview-dashboard/infrastructure-overview-dashboard.component';
import { InterfaceDetailsDashboardComponent } from './app-default-dashboards/interface-details-dashboard/interface-details-dashboard.component';
import { IotDevicesSummaryDashboardComponent } from './app-default-dashboards/iot-devices-summary-dashboard/iot-devices-summary-dashboard.component';
import { NavigatorCentralComponent } from './app-default-dashboards/navigator-central/navigator-central.component';
import { NetworkDashboardComponent } from './app-default-dashboards/network-dashboard/network-dashboard.component';
import { NetworkDevicesOverviewDashboardComponent } from './app-default-dashboards/network-devices-overview-dashboard/network-devices-overview-dashboard.component';
import { OrchestrationOverviewDashboardComponent } from './app-default-dashboards/orchestration-overview-dashboard/orchestration-overview-dashboard.component';
import { PrivateCloudComputeDashboardComponent } from './app-default-dashboards/private-cloud-compute-dashboard/private-cloud-compute-dashboard.component';
import { PublicCloudComputeDashboardComponent } from './app-default-dashboards/public-cloud-compute-dashboard/public-cloud-compute-dashboard.component';
import { SdwanChartCardComponent } from './app-default-dashboards/sdwan-dashboard/sdwan-dashboard-widgets/sdwan-chart-card.component';
import { SdwanDataTableComponent } from './app-default-dashboards/sdwan-dashboard/sdwan-dashboard-widgets/sdwan-data-table.component';
import { SdwanSectionComponent } from './app-default-dashboards/sdwan-dashboard/sdwan-dashboard-widgets/sdwan-section.component';
import { SdwanDashboardComponent } from './app-default-dashboards/sdwan-dashboard/sdwan-dashboard.component';
import { NetappStorageDashboardComponent } from './app-default-dashboards/storage-dashboard/netapp-storage-dashboard/netapp-storage-dashboard.component';
import { PureStorageDashboardComponent } from './app-default-dashboards/storage-dashboard/pure-storage-dashboard/pure-storage-dashboard.component';
import { StorageDashboardComponent } from './app-default-dashboards/storage-dashboard/storage-dashboard.component';
import { UnifiedAiopsCommandCentreComponent } from './app-default-dashboards/unified-aiops-command-centre/unified-aiops-command-centre.component';
import { AppPersonaDashboardCrudComponent } from './app-persona-dashboards/app-persona-dashboard-crud/app-persona-dashboard-crud.component';
import { AppPersonaDashboardViewComponent } from './app-persona-dashboards/app-persona-dashboard-view/app-persona-dashboard-view.component';
import { AppPersonaDashboardsComponent } from './app-persona-dashboards/app-persona-dashboards.component';
// import { DashboardMapWidgetComponent } from '../app-home/dashboard-map-widget/dashboard-map-widget.component';

export const MY_NATIVE_FORMATS = {
  parseInput: 'LL LT',
  fullPickerInput: 'DD MMM, YYYY hh:mm A',
  datePickerInput: 'LL',
  timePickerInput: 'LT',
  monthYearLabel: 'MMM YYYY',
  dateA11yLabel: 'LL',
  monthYearA11yLabel: 'MMMM YYYY',
};

@NgModule({
  declarations: [
    AppDashboardComponent,
    AppDefaultDashboardsComponent,
    CloudCostOverviewDashboardComponent,
    OrchestrationOverviewDashboardComponent,
    ResourceLevelDashboardComponent,
    InfrastructureOverviewDashboardComponent,
    IotDevicesSummaryDashboardComponent,
    NetworkDevicesOverviewDashboardComponent,
    InterfaceDetailsDashboardComponent,
    ApplicationOverviewDashboardComponent,
    AstronomyShopApplicationDashboardComponent,
    BankOfAnthosApplicationDashboardComponent,
    EasyTradeApplicationDashboardComponent,
    ExecutiveAiBusinessSummaryComponent,
    PrivateCloudComputeDashboardComponent,
    PublicCloudComputeDashboardComponent,
    DatabaseDashboardComponent,
    EventAnalyticsDashboardComponent,
    UnifiedAiopsCommandCentreComponent,
    NavigatorCentralComponent,
    AppDashboardCollectionsComponent,
    AppDashboardCollectionsCrudComponent,
    AppDashboardCollectionsViewComponent,
    AppCollectionDashboardViewComponent,
    AppPersonaDashboardsComponent,
    AppPersonaDashboardCrudComponent,
    AppPersonaDashboardViewComponent,
    DiscoveryDashboardComponent,
    NetworkDashboardComponent,
    StorageDashboardComponent,
    NetappStorageDashboardComponent,
    PureStorageDashboardComponent,
    ContainerKubernetesDashboardComponent,
    K8sDashboardSectionComponent,
    K8sKpiStripComponent,
    K8sChartCardComponent,
    K8sDataTableComponent,
    SdwanDashboardComponent,
    SdwanSectionComponent,
    SdwanChartCardComponent,
    SdwanDataTableComponent,
    AppCustomDashboardsComponent,
    AppCustomDashboardCrudComponent,
    AppCustomDashboardPanelsComponent,
    AppCustomDashboardPanelCrudComponent,
    AppCustomDashboardPanelPreviewComponent,
    AppCustomDashboardPanelViewComponent,
    AppCustomDashboardGlobalFiltersComponent,
    AppCustomDashboardDataScopeComponent,
    AppCustomDashboardViewComponent
  ],
  imports: [
    AppCoreModule,
    SharedModule,
    AppDashboardRoutingModule,
    ChartsModule,
    NgbDatepickerModule,
    CalendarModule.forRoot({
      provide: DateAdapter,
      useFactory: adapterFactory
    }),
    // ModalModule.forRoot(),
    CollapseModule.forRoot(),
    DragDropModule,
    InfiniteScrollModule,
    NgxGraphModule,
    EchartsxModule,
    MarkdownModule,
    AppHomeModule,
    UnityTopologyModule
  ],
  exports: [],
  providers: [
    { provide: DateTimeAdapter, useClass: MomentDateTimeAdapter, deps: [OWL_DATE_TIME_LOCALE] },
    { provide: OWL_DATE_TIME_FORMATS, useValue: MY_NATIVE_FORMATS },
    CurrencyPipe
  ]
})
export class AppDashboardModule { }
