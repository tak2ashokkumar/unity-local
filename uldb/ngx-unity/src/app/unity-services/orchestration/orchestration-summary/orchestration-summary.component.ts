import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { EChartsOption } from 'echarts';
import { Subject } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';
import { AppMainService } from 'src/app/app-main/app-main.service';
import { AppNotificationService } from 'src/app/shared/app-notification/app-notification.service';
import { Notification } from 'src/app/shared/app-notification/notification.type';
import { AppSpinnerService } from 'src/app/shared/app-spinner/app-spinner.service';
import { UserInfoService } from 'src/app/shared/user-info.service';
import { UnityChatbotService } from 'src/app/unity-chatbot/unity-chatbot.service';
import { ChartNames, ExecutionsOverviewViewData, ExecutionsSummaryViewData, OrchestrationSummaryService, RecentFailureViewModel, TaskWidgetViewData, UpccomingExecutionViewModel, WorkflowWidgetViewData } from './orchestration-summary.service';

@Component({
  selector: 'orchestration-summary',
  templateUrl: './orchestration-summary.component.html',
  styleUrls: ['./orchestration-summary.component.scss'],
  providers: [OrchestrationSummaryService],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class OrchestrationSummaryComponent implements OnInit, OnDestroy {
  private readonly ngUnsubscribe = new Subject<void>();

  taskWidget: TaskWidgetViewData = new TaskWidgetViewData();
  workflowWidget: WorkflowWidgetViewData = new WorkflowWidgetViewData();
  executionSummaryWidget: ExecutionsSummaryViewData;
  executionsOverviewViewData: ExecutionsOverviewViewData;

  recentFailureViewData: RecentFailureViewModel[] = [];
  upcomingExecutionViewData: UpccomingExecutionViewModel[] = [];

  constructor(private svc: OrchestrationSummaryService,
    private notificationSvc: AppNotificationService,
    private spinnerSvc: AppSpinnerService,
    private router: Router,
    private route: ActivatedRoute,
    private aiSvc: UnityChatbotService,
    private userInfoSvc: UserInfoService,
    private appSvc: AppMainService,
    private cdr: ChangeDetectorRef) { }

  ngOnInit(): void {
    this.executionSummaryWidget = this.svc.executionSummaryWidgetData();
    this.executionsOverviewViewData = this.svc.executionsOverviewViewData();
    this.getTaskWidgetData();
    this.getWorkflowWidgetData();
    this.getRecentFailureData();
    this.getUpcomingExecutionData();
  }

  ngOnDestroy(): void {
    this.spinnerSvc.stop('main');
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  getTaskWidgetData(): void {
    this.spinnerSvc.start(this.taskWidget.loader);
    this.taskWidget.byStatusChartData = null;
    this.taskWidget.byTargetChartData = null;
    this.taskWidget.byScriptTypeChartData = null;
    this.svc.getTaskWidgetData()
      .pipe(takeUntil(this.ngUnsubscribe), finalize(() => this.stopLoader(this.taskWidget.loader)))
      .subscribe(res => {
        this.taskWidget.count = res ? res.total : 0;
        if (this.taskWidget.count) {
          this.taskWidget.byStatusChartData = this.svc.convertToTaskByStatusChartsData(res.status);
          this.taskWidget.byTargetChartData = this.svc.convertToTaskByTargetTypeChartsData(res.target_type);
          this.taskWidget.byScriptTypeChartData = this.svc.convertToTaskByScriptTypeChartData(res.type);
        }
      }, () => {
        this.notificationSvc.error(new Notification('Failed to get Task Details'));
      });
  }

  getWorkflowWidgetData(): void {
    this.spinnerSvc.start(this.workflowWidget.loader);
    this.workflowWidget.byStatusChartData = null;
    this.workflowWidget.byCategoryChartData = null;
    this.svc.getWorkflowWidgetData()
      .pipe(takeUntil(this.ngUnsubscribe), finalize(() => this.stopLoader(this.workflowWidget.loader)))
      .subscribe(res => {
        this.workflowWidget.count = res ? res.total : 0;
        if (this.workflowWidget.count) {
          this.workflowWidget.byStatusChartData = this.svc.convertToWorkflowByStatusChartsData(res.status);
          this.workflowWidget.byTargetTypeChartData = this.svc.convertToWorkflowByTargetTypeChartsData(res.target_type);
          this.workflowWidget.byCategoryChartData = this.svc.convertToWorkflowByCategoryChartData(res.categories);
        }
      }, () => {
        this.notificationSvc.error(new Notification('Failed to get Workflow Details'));
      });
  }

  onExecutionSummaryWidgetFormChanged(event: any): void {
    this.executionSummaryWidget.formData = event;
    this.getExecutionSummaryWidgetData();
    this.userInfoSvc.isInsightsEnabled && this.getInsight();
  }

  getExecutionSummaryWidgetData(): void {
    this.spinnerSvc.start(this.executionSummaryWidget.loader);
    this.executionSummaryWidget.counts = null;
    this.executionSummaryWidget.byTypeChartData = null;
    this.executionSummaryWidget.avgExecutionTimeViewData = null;
    this.executionSummaryWidget.byUserChartData = null;
    this.svc.getExecutionSummaryWidgetData(this.executionSummaryWidget?.formData?.from, this.executionSummaryWidget?.formData?.to)
      .pipe(takeUntil(this.ngUnsubscribe), finalize(() => this.stopLoader(this.executionSummaryWidget.loader)))
      .subscribe(res => {
        this.executionSummaryWidget.counts = this.svc.convertToExecutionByCounts(res.exec_count_summary);
        this.executionSummaryWidget.byTypeChartData = this.svc.convertToExecutionByTypeChartData(res);
        this.executionSummaryWidget.avgExecutionTimeViewData = this.svc.convertToAvgExecutionTimeData(res);
        this.executionSummaryWidget.byUserChartData = this.svc.convertToExecutionByUserChartData(res.execution_by_user);
      }, () => {
        this.notificationSvc.error(new Notification('Failed to get Execution Summary Details'));
      });
  }

  onExecutionsOverviewWidgetFormChanged(event: any): void {
    this.executionsOverviewViewData.formData = event;
    this.svc.dateRange = this.executionsOverviewViewData.formData;
    this.getExecutionsOverviewData();
  }

  getExecutionsOverviewData(): void {
    this.spinnerSvc.start(this.executionsOverviewViewData.loader);
    this.executionsOverviewViewData.successRateChartData = null;
    this.executionsOverviewViewData.efficiencyChartData = null;
    this.svc.getExecutionsOverviewData(this.executionsOverviewViewData?.formData?.from, this.executionsOverviewViewData?.formData?.to)
      .pipe(takeUntil(this.ngUnsubscribe), finalize(() => this.stopLoader(this.executionsOverviewViewData.loader)))
      .subscribe(res => {
        this.executionsOverviewViewData.successRateChartData = this.svc.convertToExecutionsBySuccessRateChartData(res.execution_success_rate);
        this.executionsOverviewViewData.efficiencyChartData = this.svc.convertToExecutionsByEfficiencyChartData(res.execution_efficiency);
      }, () => {
        this.notificationSvc.error(new Notification('Failed to get Executions Details'));
      });
  }

  getRecentFailureData(): void {
    this.svc.getRecentFailureData()
      .pipe(takeUntil(this.ngUnsubscribe), finalize(() => this.cdr.markForCheck()))
      .subscribe(res => {
        this.recentFailureViewData = this.svc.convertToRecentFailureViewData(res);
      }, () => {
        this.notificationSvc.error(new Notification('Failed to get Recent Failures'));
      });
  }

  getUpcomingExecutionData(): void {
    this.svc.getUpcomingExecutionData()
      .pipe(takeUntil(this.ngUnsubscribe), finalize(() => this.cdr.markForCheck()))
      .subscribe(res => {
        this.upcomingExecutionViewData = this.svc.convertToUpcomingExecutionViewData(res);
      }, () => {
        this.notificationSvc.error(new Notification('Failed to get Upcoming Executions'));
      });
  }

  onChartClick(chartInstance: any): void {
    chartInstance.on('click', (params: any) => {
      this.goTo(chartInstance.getOption(), params)
    });
  }

  goTo(option: EChartsOption, params: any): void {
    switch (option.targetEntity) {
      case 'Task': this.goToTasks(option.chartName as string, params); break;
      case 'Workflow': this.goToWorkflows(option.chartName as string, params); break;
      case 'Execution': this.goToExecutions(option.chartName as string, params); break;
      default: return;
    }
  }

  goToTasks(chartName?: string, params?: any): void {
    switch (chartName) {
      case ChartNames.TASKS_BY_STATUS:
        this.router.navigate(['tasks'], { queryParams: { enabled: params.name }, relativeTo: this.route.parent });
        break;
      case ChartNames.TASKS_BY_TARGET:
        this.router.navigate(['tasks'], { queryParams: { target: params.name }, relativeTo: this.route.parent });
        break;
      case ChartNames.TASKS_BY_TYPE:
        this.router.navigate(['tasks'], { queryParams: { script_type: params.name }, relativeTo: this.route.parent });
        break;
      default:
        this.router.navigate(['tasks'], { relativeTo: this.route.parent });
    }
  }

  goToWorkflows(chartName?: string, params?: any): void {
    switch (chartName) {
      case ChartNames.WORKFLOWS_BY_STATUS:
        this.router.navigate(['workflows'], { queryParams: { workflow_status: params.name }, relativeTo: this.route.parent });
        break;
      case ChartNames.WORKFLOWS_BY_CATEGORY:
        this.router.navigate(['workflows'], { queryParams: { category: params.name }, relativeTo: this.route.parent });
        break;
      default:
        this.router.navigate(['workflows'], { relativeTo: this.route.parent });
    }
  }

  goToExecutions(chartName?: string, _params?: any): void {
    switch (chartName) {
      case ChartNames.EXECUTIONS_BY_TYPE:
        break;
      case ChartNames.EXECUTIONS_BY_USER:
        break;
      case ChartNames.EXECUTIONS_BY_SUCCESS_RATE:
        break;
      case ChartNames.EXECUTIONS_BY_EFFICIENCY:
        break;
      default:
    }
  }

  execute(data: any): void {
    if (data.type === "Task") {
      this.router.navigate(['tasks', data.taskOrWorkflowId, data.targetType, 'execute'], { relativeTo: this.route.parent, state: { taskReturnUrl: this.router.url } });
    } else if (data.triggerType && data.triggerType !== 'chat-trigger') {
      this.router.navigate(['workflows', data.taskOrWorkflowId, 'trigger-execute', data.triggerType], { relativeTo: this.route.parent });
    } else if (data.triggerType === 'chat-trigger') {
      this.aiSvc.onChatTrigger$.next(true);
      this.appSvc.$assistantData.next({ sourceName: 'workflow', apiUrl: `/rest/orchestration/agentic_workflow/${data.uuid}/chat/`, entityId: data.uuid, entity: data.name });
    } else {
      this.router.navigate(['workflows', data.taskOrWorkflowId, 'execute'], { relativeTo: this.route.parent });
    }
  }

  schedule(data: UpccomingExecutionViewModel): void {
    if (data.type === "Task") {
      this.router.navigate(['tasks', data.taskOrWorkflowId, data.targetType, 'scheduleTasks'], { relativeTo: this.route.parent, state: { taskReturnUrl: this.router.url } });
    } else {
      this.router.navigate(['workflows', data.taskOrWorkflowId, 'trigger-execute', 'Schedule Trigger'], { relativeTo: this.route.parent });
    }
  }

  redirectToTaskOrWorkflowEdit(data: any): void {
    if (data.type === "Task") {
      this.router.navigate(['tasks', data.taskOrWorkflowId, 'edit'], { relativeTo: this.route.parent, state: { taskReturnUrl: this.router.url } });
    } else {
      this.router.navigate(['workflows', 'dynamic-workflow', data.taskOrWorkflowId, 'edit'], {
        relativeTo: this.route.parent,
        state: { workflowReturnUrl: this.router.url }
      });
    }
  }

  redirectToExecutionPage(data: RecentFailureViewModel): void {
    if (data.type === "Task") {
      this.router.navigate(['executions', data.uuid, data.id, 'tasklogs'], { relativeTo: this.route.parent });
    } else if (data.isAgentic) {
      this.router.navigate(['workflows/dynamic-workflow', data.uuid, 'execute'], {
        relativeTo: this.route.parent,
        state: { workflowReturnUrl: this.router.url }
      });
    } else {
      this.router.navigate(['executions', data.uuid, 'workflow-logs'], { relativeTo: this.route.parent, queryParams: { isAgentic: data.isAgentic } });
    }
  }

  getInsight(): void {
    this.aiSvc.onDevopsFilterChange(this.executionSummaryWidget?.formData?.from, this.executionSummaryWidget?.formData?.to);
  }

  trackByFailure(_index: number, item: RecentFailureViewModel): string {
    return item.uuid;
  }

  trackByUpcoming(_index: number, item: UpccomingExecutionViewModel): string {
    return item.taskOrWorkflowId;
  }

  private stopLoader(loader: string): void {
    this.spinnerSvc.stop(loader);
    this.cdr.markForCheck();
  }
}
