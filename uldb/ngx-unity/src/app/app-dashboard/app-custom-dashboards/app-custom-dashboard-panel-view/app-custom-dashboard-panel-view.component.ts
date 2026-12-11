import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input, OnChanges, OnDestroy, OnInit, SimpleChanges } from '@angular/core';
import { merge, Observable, Subject } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';
import { AppNotificationService } from 'src/app/shared/app-notification/app-notification.service';
import { Notification } from 'src/app/shared/app-notification/notification.type';
import { AppSpinnerService } from 'src/app/shared/app-spinner/app-spinner.service';
import { ColumnSortedEvent } from 'src/app/shared/table-functionality/sortable-column/sort.service';
import {
  AppCustomDashboardPanelPreviewService, CustomDashboardTableRow, CustomDashboardTableView, CustomDashboardWidgetViewData
} from '../app-custom-dashboard-panel-preview/app-custom-dashboard-panel-preview.service';
import { CustomDashboardChartData, CustomDashboardPanel, CustomDashboardTableData, CustomDashboardWidget } from '../app-custom-dashboards.type';

// One panel of a dashboard as it is shown on the View page: the section header (title, the Table /
// Chart toggle), an optional slot under it for the panel's own filters, and the card with the
// widgets or the table. Used by the View page and by the wizard's Review & Publish step, so the review shows
// exactly what the dashboard will look like. The panel loads its own data:
// - Lazy loading: nothing is fetched until the panel scrolls into view.
// - A panel showing both views loads only the one on screen; the other loads when it is opened.
// - New filters / timeframe, or a new `refresh` count (Auto Refresh), reload the side on screen.
// - A published dashboard loads through the published data APIs; a draft through the metadata ones.
@Component({
  selector: 'app-custom-dashboard-panel-view',
  templateUrl: './app-custom-dashboard-panel-view.component.html',
  styleUrls: ['./app-custom-dashboard-panel-view.component.scss'],
  providers: [AppCustomDashboardPanelPreviewService],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppCustomDashboardPanelViewComponent implements OnInit, OnChanges, OnDestroy {
  @Input() panel: CustomDashboardPanel;
  @Input() title: string;
  // Prefix of the spinner names; must be unique on the page (one per panel).
  @Input() loaderKey: string;
  // Filter values and timeframe the panel loads with.
  @Input() filters: { [key: string]: string[] } = {};
  @Input() timeframe: string;
  // Bumped by the page to reload with the same filters (Auto Refresh).
  @Input() refresh: number = 0;
  // A published dashboard (View page) loads through the published data APIs (data/chart,
  // data/table); drafts and the Review & Publish step keep the metadata chart-data / table-data.
  @Input() dashboardUuid: string = '';
  @Input() published: boolean = false;
  private readonly ngUnsubscribe = new Subject<void>();
  // `reload` cancels every request of the panel still in flight; `tableReload` only the table's.
  private readonly reload = new Subject<void>();
  private readonly tableReload = new Subject<void>();
  // Lazy loading: inView = scrolled into view at least once; loadVersion counts the loads and
  // loadedViews holds the load each side last fetched.
  private inView = false;
  private loadVersion = 0;
  private loadedViews: { chart: number, table: number } = { chart: -1, table: -1 };

  viewMode: string = 'both';
  activeView: 'chart' | 'table' = 'chart';

  widgetConfigs: CustomDashboardWidget[] = [];
  widgets: CustomDashboardWidgetViewData[] = [];

  table: CustomDashboardTableView = new CustomDashboardTableView();
  tableRows: CustomDashboardTableRow[] = [];
  tableSort: string = 'clock';
  tableOrder: string = 'desc';
  tableSearch: string = '';
  tableLoader: string;
  tableMessage: string = '';

  constructor(private previewSvc: AppCustomDashboardPanelPreviewService,
    private spinnerSvc: AppSpinnerService,
    private notificationSvc: AppNotificationService,
    private cdr: ChangeDetectorRef) { }

  ngOnInit(): void {
    this.buildPanel();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.panel && !changes.panel.firstChange) {
      this.stopLoaders();
      this.buildPanel();
      this.loadPanel();
      return;
    }
    const changed = changes.filters || changes.timeframe || changes.refresh;
    if (changed && !changed.firstChange) {
      this.loadPanel();
    }
  }

  ngOnDestroy(): void {
    this.stopLoaders();
    this.reload.next();
    this.reload.complete();
    this.tableReload.next();
    this.tableReload.complete();
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  // First time the panel scrolls into view (appWidgetLazyLoader): it loads from now on.
  onInView(): void {
    if (this.inView) {
      return;
    }
    this.inView = true;
    this.loadPanel();
    this.cdr.markForCheck();
  }

  // The side being opened loads when it has not been fetched since the panel's last load.
  setView(activeView: 'chart' | 'table'): void {
    this.activeView = activeView;
    if (this.inView && this.loadedViews[activeView] !== this.loadVersion) {
      this.loadPanelView(activeView);
    }
  }

  // Header sorting reloads only the table, in the new order (sort = column id or 'clock').
  onTableSorted(event: ColumnSortedEvent): void {
    this.tableSort = event.sortColumn;
    this.tableOrder = event.sortDirection;
    this.loadPanelTable(() => this.notifyLoadError());
  }

  // Search runs over the loaded rows of the Searchable columns.
  onTableSearched(search: string): void {
    this.tableSearch = search;
    this.tableRows = this.previewSvc.filterTableRows(this.table, search);
    this.cdr.markForCheck();
  }

  trackByWidget(_index: number, widget: CustomDashboardWidgetViewData): string {
    return widget.id;
  }

  trackByRow(_index: number, row: { clock: number }): number {
    return row.clock;
  }

  trackByColumn(_index: number, column: { id: string }): string {
    return column.id;
  }

  trackByIndex(index: number): number {
    return index;
  }

  // ---------- private helpers ----------

  // Widget headers (title, tooltip, badge, width, own Time Range, compact) and the view the panel
  // opens on.
  private buildPanel(): void {
    this.viewMode = this.panel.view_mode || 'both';
    this.activeView = this.viewMode === 'table' ? 'table' : 'chart';
    this.widgetConfigs = (this.panel.widgets || []).filter(w => w.chart_type);
    this.widgets = this.widgetConfigs.map((widget, index) => {
      const view: CustomDashboardWidgetViewData = new CustomDashboardWidgetViewData();
      this.previewSvc.applyWidgetSettings(view, widget, index, this.widgetConfigs.length, this.panel.width);
      view.loader = `${this.loaderKey}_widget_${index}`;
      return view;
    });
    this.tableLoader = `${this.loaderKey}_table`;
    this.table = new CustomDashboardTableView();
    this.tableRows = [];
    this.tableMessage = '';
    this.loadedViews = { chart: -1, table: -1 };
  }

  // A panel not in view yet is left alone; it loads, with the inputs of that moment, once it is.
  private loadPanel(): void {
    if (!this.inView) {
      return;
    }
    this.reload.next();
    this.loadVersion++;
    this.loadPanelView(this.activeView);
  }

  // One side of the panel: every widget (chart) or the table, each with its own loader. A failed
  // load shows one notification for the panel.
  private loadPanelView(side: 'chart' | 'table'): void {
    this.loadedViews[side] = this.loadVersion;
    let errorShown = false;
    const onError = () => {
      if (!errorShown) {
        errorShown = true;
        this.notifyLoadError();
      }
    };
    if (side === 'table') {
      this.loadPanelTable(onError);
      return;
    }
    const labels = this.previewSvc.getMetricLabels(this.panel);
    this.widgetConfigs.forEach((widget, index) => {
      const view = this.widgets[index];
      view.chartData = null;
      view.kpiValues = [];
      view.message = '';
      if (!widget.metrics || !widget.metrics.length) {
        view.message = 'No data available';
        return;
      }
      // A widget with its own Time Range loads that range instead of the panel's.
      const request = this.previewSvc.getWidgetRequest(widget, this.timeframe, this.filters);
      const data$: Observable<CustomDashboardChartData> = this.published
        ? this.previewSvc.getPublishedChartData(this.dashboardUuid, this.panel.id, widget, request.timeframe, request.filters)
        : this.previewSvc.getChartData(widget, request.timeframe, request.filters);
      this.loadWidget(view.loader, data$, this.reload,
        (data: CustomDashboardChartData) => {
          const chartView = this.previewSvc.convertToWidgetViewData(data, labels, widget);
          view.chartKey = chartView.chartKey;
          // A narrow widget gets the compact chart: no legend, small labels, no line labels.
          view.chartData = view.compact ? this.previewSvc.toCompactChart(chartView.chartData, true) : chartView.chartData;
          view.kpiValues = chartView.kpiValues;
          view.message = view.chartData || view.kpiValues.length ? ''
            : (data.empty_reason === 'no_matching_metrics'
              ? 'No metrics match the applied filters.' : 'No data available');
        }, () => {
          view.message = 'No data available';
          onError();
        });
    });
  }

  // The table (removed columns are not part of it) in its current sort order. The rows on screen
  // stay until the new ones arrive; the search is applied again to the new rows.
  private loadPanelTable(onError: () => void): void {
    this.tableReload.next();
    this.tableMessage = '';
    const columns = (this.panel.table_columns || []).filter(c => !c.hidden);
    if (!columns.length) {
      this.table = new CustomDashboardTableView();
      this.tableRows = [];
      this.tableMessage = 'No data available';
      return;
    }
    const data$: Observable<CustomDashboardTableData> = this.published
      ? this.previewSvc.getPublishedTableData(this.dashboardUuid, this.panel.id, this.timeframe, this.filters, this.tableSort, this.tableOrder)
      : this.previewSvc.getTableData(columns, this.timeframe, this.filters, this.tableSort, this.tableOrder);
    this.loadWidget(this.tableLoader, data$, merge(this.reload, this.tableReload),
      (data: CustomDashboardTableData) => {
        this.table = this.previewSvc.convertToTableViewData(data, columns);
        this.tableRows = this.previewSvc.filterTableRows(this.table, this.tableSearch);
        this.tableMessage = this.table.rows.length ? ''
          : (data.empty_reason === 'no_matching_metrics'
            ? 'No metrics match the applied filters.' : 'No data available');
      }, () => {
        this.table = new CustomDashboardTableView();
        this.tableRows = [];
        this.tableMessage = 'No data available';
        onError();
      });
  }

  private loadWidget<T>(loaderName: string, request: Observable<T>, cancel: Observable<void>, onSuccess: (res: T) => void, onError: () => void): void {
    this.spinnerSvc.start(loaderName);
    request.pipe(takeUntil(cancel), takeUntil(this.ngUnsubscribe), finalize(() => this.stopLoader(loaderName)))
      .subscribe(res => onSuccess(res), () => onError());
  }

  private stopLoader(loaderName: string): void {
    this.spinnerSvc.stop(loaderName);
    this.cdr.markForCheck();
  }

  private stopLoaders(): void {
    this.widgets.forEach(w => this.spinnerSvc.stop(w.loader));
    if (this.tableLoader) {
      this.spinnerSvc.stop(this.tableLoader);
    }
  }

  private notifyLoadError(): void {
    this.notificationSvc.error(new Notification(`Failed to load data for ${this.title}.`));
  }
}
