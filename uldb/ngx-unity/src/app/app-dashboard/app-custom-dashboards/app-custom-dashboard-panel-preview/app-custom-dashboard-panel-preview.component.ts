import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input, OnChanges, OnDestroy, OnInit, SimpleChanges } from '@angular/core';
import { Subject } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';
import { AppSpinnerService } from 'src/app/shared/app-spinner/app-spinner.service';
import { ColumnSortedEvent } from 'src/app/shared/table-functionality/sortable-column/sort.service';
import { getCustomDashboardMetricKey } from '../app-custom-dashboards.const';
import {
  CustomDashboardChartData, CustomDashboardPanelConfiguration, CustomDashboardTableColumn, CustomDashboardTableData, CustomDashboardWidget
} from '../app-custom-dashboards.type';
import {
  AppCustomDashboardPanelPreviewService, CustomDashboardTableRow, CustomDashboardTableView, CustomDashboardWidgetViewData
} from './app-custom-dashboard-panel-preview.service';

// Spinner names must be unique per instance: the panel editor shows more than one preview.
let previewInstanceCount = 0;

// Configuration-time preview in the panel editor (wizard Step 2), drawn as in the design
// (curate-dashboard.js renderLivePreviewChartView / renderLivePreviewTableView / renderChartPreview):
// - Live Panel Preview: one compact box per widget (the widget being edited highlighted, style
//   badge, small chart, metric name footer) and a compact table.
// - With widgetId: the "Live Real-Time Chart Preview" of that one widget (just its chart).
// The editor sends a new panel object on every edit, so the preview only fetches again when what
// it shows really changed, and keeps the current chart / table on screen until new data arrives.
// (The Review & Publish step and the View page use app-custom-dashboard-panel-view instead.)
@Component({
  selector: 'app-custom-dashboard-panel-preview',
  templateUrl: './app-custom-dashboard-panel-preview.component.html',
  styleUrls: ['./app-custom-dashboard-panel-preview.component.scss'],
  providers: [AppCustomDashboardPanelPreviewService],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppCustomDashboardPanelPreviewComponent implements OnInit, OnChanges, OnDestroy {
  @Input() panel: CustomDashboardPanelConfiguration;
  @Input() timeframe: string;
  @Input() filters: { [key: string]: string[] } = {};
  @Input() heading: string = 'Live Panel Preview';
  // The widget whose settings are being edited (highlighted in the Live Panel Preview).
  @Input() activeWidgetId: string;
  // Set: preview only this widget, full size ("Live Real-Time Chart Preview").
  @Input() widgetId: string;
  private readonly ngUnsubscribe = new Subject<void>();
  private readonly reloadWidgets = new Subject<void>();
  private readonly reloadTable = new Subject<void>();
  private readonly instanceId = ++previewInstanceCount;
  // What the widgets / table / labels were last built from; unchanged parts are not fetched again.
  private widgetsSignature: string = null;
  private tableSignature: string = null;
  private tableDisplaySignature: string = null;
  private labelsSignature: string = null;
  // Columns and response of the table on screen: display-only edits (header, format, style,
  // sortable) are applied to them without fetching again.
  private tableColumns: CustomDashboardTableColumn[] = [];
  private tableData: CustomDashboardTableData = null;

  activeView: 'chart' | 'table' = 'chart';

  widgetViews: CustomDashboardWidgetViewData[] = [];
  tableView: CustomDashboardTableView = new CustomDashboardTableView();
  tableRows: CustomDashboardTableRow[] = [];
  tableSort: string = 'clock';
  tableOrder: string = 'desc';
  tableLoader: string;
  tableMessage: string = '';

  constructor(private svc: AppCustomDashboardPanelPreviewService,
    private spinnerSvc: AppSpinnerService,
    private cdr: ChangeDetectorRef) { }

  ngOnInit(): void {
    this.tableLoader = `customPanelPreviewTable_${this.instanceId}`;
    this.loadPreview();
  }

  ngOnChanges(changes: SimpleChanges): void {
    const changed = changes.panel || changes.timeframe || changes.filters;
    if (changed && !changed.firstChange) {
      this.loadPreview();
    }
  }

  ngOnDestroy(): void {
    this.widgetViews.forEach(w => this.spinnerSvc.stop(w.loader));
    this.spinnerSvc.stop(this.tableLoader);
    this.reloadWidgets.next();
    this.reloadWidgets.complete();
    this.reloadTable.next();
    this.reloadTable.complete();
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  setView(view: 'chart' | 'table'): void {
    this.activeView = view;
  }

  // Header sorting asks table-data for the rows in that order (sort = column id or 'clock').
  onTableSorted(event: ColumnSortedEvent): void {
    this.tableSort = event.sortColumn;
    this.tableOrder = event.sortDirection;
    this.loadTable(this.tableColumns);
  }

  trackByWidget(_index: number, widget: CustomDashboardWidgetViewData): string {
    return widget.id;
  }

  // A different chart type or style gets a new chart element (the echarts directive registers the
  // chart modules only when it is created, and merges new options into the old ones).
  trackByChartKey(_index: number, chartKey: string): string {
    return chartKey;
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

  private loadPreview(): void {
    if (!this.panel) {
      this.reloadWidgets.next();
      this.reloadTable.next();
      this.widgetViews = [];
      this.tableView = new CustomDashboardTableView();
      this.tableRows = [];
      this.tableData = null;
      this.widgetsSignature = null;
      this.tableSignature = null;
      this.tableDisplaySignature = null;
      this.labelsSignature = null;
      this.cdr.markForCheck();
      return;
    }
    const viewMode = this.widgetId ? 'chart' : (this.panel.view_mode || 'both');
    this.activeView = viewMode === 'table' ? 'table' : (viewMode === 'chart' ? 'chart' : this.activeView);

    // Timeframe and filters go with every request, so they are part of both signatures. A widget's
    // data depends on its chart type, metrics, Top / Bottom N and own Time Range; its style (chart-data
    // returns the same data for every style), title, tooltip, badge, width, thresholds and the
    // metric labels are only display.
    const context = JSON.stringify([this.timeframe || '', this.filters || {}]);
    const widgets = (this.panel.widgets || []).filter(w => w.chart_type && (!this.widgetId || w.id === this.widgetId));
    const labels = this.svc.getMetricLabels(this.panel);
    const widgetsSignature = context + JSON.stringify(widgets.map(w =>
      [w.id, w.chart_type, (w.metrics || []).map(m => getCustomDashboardMetricKey(m)),
      w.sort_dir || '', w.sort_dir ? w.limit : null, this.svc.getWidgetTimeRange(w)]));
    const labelsSignature = JSON.stringify([labels, widgets.map(w => [w.variant || '', w.title, w.tooltip, w.badge, w.width, w.thresholds || []])]);
    if (widgetsSignature !== this.widgetsSignature) {
      this.widgetsSignature = widgetsSignature;
      this.labelsSignature = labelsSignature;
      this.loadWidgets(widgets, labels);
    } else if (labelsSignature !== this.labelsSignature) {
      // Only display settings changed: update the headers and re-draw from the data already loaded.
      this.labelsSignature = labelsSignature;
      this.widgetViews.forEach((view, index) => {
        this.applySettings(view, widgets[index], index, widgets.length, labels);
        if (view.rawData) {
          this.applyChartData(view, labels);
        }
      });
    }

    // The single-widget preview has no table.
    if (this.widgetId) {
      return;
    }
    // Removed (hidden) columns are not part of the table. Sorting by a column that is no longer
    // in the table goes back to the default (newest first).
    const columns = (this.panel.table_columns || []).filter(c => !c.hidden);
    if (this.tableSort !== 'clock' && !columns.some(c => c.id === this.tableSort)) {
      this.tableSort = 'clock';
      this.tableOrder = 'desc';
    }
    const tableSignature = context + JSON.stringify(columns.map(c => [c.id, getCustomDashboardMetricKey(c.metric)]));
    const tableDisplaySignature = JSON.stringify(columns.map(c => [c.id, c.header, c.format, c.display_style, c.sortable]));
    this.tableColumns = columns;
    if (tableSignature !== this.tableSignature) {
      this.tableSignature = tableSignature;
      this.tableDisplaySignature = tableDisplaySignature;
      this.loadTable(columns);
    } else if (tableDisplaySignature !== this.tableDisplaySignature) {
      this.tableDisplaySignature = tableDisplaySignature;
      this.applyTableData();
    }
  }

  // Widgets are kept by id (and their spinners named by id), so a widget keeps its chart while
  // it reloads, and adding / removing widgets never reuses another widget's spinner.
  private loadWidgets(widgets: CustomDashboardWidget[], labels: { [key: string]: string }): void {
    this.reloadWidgets.next();
    this.widgetViews = widgets.map((widget, index) => {
      const view: CustomDashboardWidgetViewData = this.widgetViews.find(v => v.id === widget.id) || new CustomDashboardWidgetViewData();
      this.applySettings(view, widget, index, widgets.length, labels);
      view.loader = `customPanelPreviewWidget_${this.instanceId}_${widget.id}`;
      return view;
    });
    widgets.forEach((widget, index) => {
      const view = this.widgetViews[index];
      if (!widget.metrics || !widget.metrics.length) {
        this.clearChart(view, 'Select at least one metric for this widget.');
        return;
      }
      view.message = '';
      this.spinnerSvc.start(view.loader);
      const request = this.svc.getWidgetRequest(widget, this.timeframe, this.filters);
      this.svc.getChartData(widget, request.timeframe, request.filters)
        .pipe(takeUntil(this.reloadWidgets), takeUntil(this.ngUnsubscribe), finalize(() => this.stopLoader(view.loader)))
        .subscribe((data: CustomDashboardChartData) => {
          view.rawData = data;
          this.applyChartData(view, labels);
        }, () => {
          this.clearChart(view, 'Failed to load chart data.');
        });
    });
  }

  // Widget header settings plus the design's metric name footer. When the panel's widget width is
  // not used (single-widget preview) the widget takes the whole card.
  private applySettings(view: CustomDashboardWidgetViewData, widget: CustomDashboardWidget, index: number, count: number,
    labels: { [key: string]: string }): void {
    this.svc.applyWidgetSettings(view, widget, index, count);
    view.metricLabel = this.svc.getWidgetMetricLabel(widget, labels);
    if (this.widgetId) {
      view.columnClass = 'col-12';
    }
  }

  // The Live Panel Preview draws each widget small (design); the single-widget preview full size.
  private applyChartData(view: CustomDashboardWidgetViewData, labels: { [key: string]: string }): void {
    const chartView = this.svc.convertToWidgetViewData(view.rawData, labels, view.config);
    view.chartKey = chartView.chartKey;
    view.chartData = this.widgetId ? chartView.chartData : this.svc.toCompactChart(chartView.chartData);
    view.kpiValues = chartView.kpiValues;
    view.message = view.chartData || view.kpiValues.length ? ''
      : (view.rawData && view.rawData.empty_reason === 'no_matching_metrics'
        ? 'No metrics match the applied filters.' : 'No data for the selected metrics.');
  }

  private clearChart(view: CustomDashboardWidgetViewData, message: string): void {
    view.rawData = null;
    view.chartKey = '';
    view.chartData = null;
    view.kpiValues = [];
    view.message = message;
  }

  // The table keeps its rows on screen until the new rows arrive.
  private loadTable(columns: CustomDashboardTableColumn[]): void {
    this.reloadTable.next();
    this.tableMessage = '';
    if (!columns.length) {
      this.tableData = null;
      this.tableView = new CustomDashboardTableView();
      this.tableRows = [];
      this.tableMessage = (this.panel.table_columns || []).length
        ? 'Every column is removed. Use Add Column in Table View to bring one back.'
        : 'Select metrics in Data Scope to see table columns.';
      return;
    }
    this.spinnerSvc.start(this.tableLoader);
    this.svc.getTableData(columns, this.timeframe, this.filters, this.tableSort, this.tableOrder)
      .pipe(takeUntil(this.reloadTable), takeUntil(this.ngUnsubscribe), finalize(() => this.stopLoader(this.tableLoader)))
      .subscribe((data: CustomDashboardTableData) => {
        this.tableData = data;
        this.applyTableData();
      }, () => {
        this.tableData = null;
        this.tableView = new CustomDashboardTableView();
        this.tableRows = [];
        this.tableMessage = 'Failed to load table data.';
      });
  }

  // Builds the table from the last response with the current column settings.
  private applyTableData(): void {
    if (!this.tableData) {
      return;
    }
    this.tableView = this.svc.convertToTableViewData(this.tableData, this.tableColumns);
    this.tableRows = this.tableView.rows;
    this.tableMessage = this.tableView.rows.length ? ''
      : (this.tableData.empty_reason === 'no_matching_metrics'
        ? 'No metrics match the applied filters.' : 'No data for the selected columns.');
    this.cdr.markForCheck();
  }

  private stopLoader(loader: string): void {
    this.spinnerSvc.stop(loader);
    this.cdr.markForCheck();
  }
}
