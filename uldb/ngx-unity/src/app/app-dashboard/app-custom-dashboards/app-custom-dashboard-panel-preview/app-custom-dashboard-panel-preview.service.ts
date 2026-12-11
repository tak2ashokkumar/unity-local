import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { EChartsOption } from 'echarts';
import { MarkLineComponent } from 'echarts/components';
import { Observable } from 'rxjs';
import { AppUtilityService } from 'src/app/shared/app-utility/app-utility.service';
import { HttpParamPlusEncoder } from 'src/app/shared/http-param-plus-encoder';
import { ECHARTCOLORS, UnityChartConfigService, UnityChartDetails, UnityChartTypes } from 'src/app/shared/unity-chart-config.service';
import {
  CUSTOM_DASHBOARD_CHART_DATA, CUSTOM_DASHBOARD_PUBLISHED_CHART_DATA, CUSTOM_DASHBOARD_PUBLISHED_TABLE_DATA, CUSTOM_DASHBOARD_TABLE_DATA
} from '../app-custom-dashboards-endpoint.const';
import {
  CUSTOM_DASHBOARD_COMPACT_WIDGET_WIDTH, CUSTOM_DASHBOARD_DEFAULT_COLUMN_FORMAT, CUSTOM_DASHBOARD_DEFAULT_COLUMN_STYLE, CUSTOM_DASHBOARD_PREVIEW_POINTS,
  CUSTOM_DASHBOARD_THRESHOLD_COLORS, CUSTOM_DASHBOARD_TIMEFRAMES, CUSTOM_DASHBOARD_WIDGET_LIMIT_DEFAULT, getCustomDashboardChartStyle,
  getCustomDashboardMetricKey, getCustomDashboardPanelColumnClass
} from '../app-custom-dashboards.const';
import {
  CustomDashboardChartData, CustomDashboardChartItem, CustomDashboardMetric, CustomDashboardPanelConfiguration, CustomDashboardTableColumn,
  CustomDashboardTableData, CustomDashboardThreshold, CustomDashboardWidget
} from '../app-custom-dashboards.type';

const AXIS_DATE_FORMAT = 'MMM DD, HH:mm';
// Short time-axis labels, picked from the chart-data timeframe: the time for ranges up to a day,
// the date for longer ones. Any other timeframe keeps AXIS_DATE_FORMAT.
const AXIS_TIME_FORMAT = 'HH:mm';
const AXIS_DAY_FORMAT = 'MMM DD';
const AXIS_TIME_TIMEFRAMES = ['last_1_hour', 'last_6_hours', 'last_24_hours'];
const AXIS_DAY_TIMEFRAMES = ['last_7_days', 'last_30_days', 'last_90_days'];
// Colours of the design's chart thumbnails (blue, green, amber, red, grey track).
const STYLE_BLUE = '#2f80d8';
const STYLE_GREEN = '#00b050';
const STYLE_AMBER = '#fd7e14';
const STYLE_RED = '#dc3545';
const STYLE_TRACK = '#e9edf2';
const STYLE_MUTED = '#8892a2';
// Icon of each chart type in the configuration-time preview's widget footer (design).
const CHART_TYPE_ICONS: { [chartType: string]: string } = {
  line: 'fas fa-chart-line',
  area: 'fas fa-chart-area',
  bar: 'fas fa-chart-bar',
  pie: 'fas fa-chart-pie',
  treemap: 'fas fa-th-large',
  single: 'fas fa-tachometer-alt'
};
// Styles drawn from the latest value of each metric rather than over time.
const RANKING_STYLES = ['Horizontal Ranking Bar', 'Vertical Ranking Bar', 'Bullet Horizontal Chart'];
const FUNNEL_STYLES = ['Basic Funnel', 'Inverted Funnel', 'Left-Aligned Funnel', 'Pyramid Chart'];
const TABLE_DATA_UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
// Text values that show a Status Toggle Switch as on (numbers: on when above 0).
const TABLE_TOGGLE_ON_VALUES = ['up', 'on', 'enabled', 'true', 'ok', 'active', 'running'];
// Brand / Provider Logo icon per device type (Public Cloud: provider of "<provider>:<type id>").
const TABLE_BRAND_ICONS: { [deviceType: string]: string } = {
  aws: 'fab fa-aws',
  azure: 'fab fa-microsoft',
  gcp: 'fab fa-google',
  oci: 'fas fa-cloud',
  vmware_vm: 'fas fa-desktop',
  vmware_vcenter: 'fas fa-server',
  baremetal: 'fas fa-server',
  database_server: 'fas fa-database',
  docker: 'fab fa-docker'
};

@Injectable()
export class AppCustomDashboardPanelPreviewService {

  constructor(private http: HttpClient,
    private chartConfigSvc: UnityChartConfigService,
    private utilSvc: AppUtilityService) { }

  // The plus-safe encoder keeps a '+' in a value (e.g. the "Line Chart + Markline" style) from
  // reaching the server as a space.
  getChartData(widget: CustomDashboardWidget, timeframe: string, filters: { [key: string]: string[] }): Observable<CustomDashboardChartData> {
    let params: HttpParams = new HttpParams({ encoder: new HttpParamPlusEncoder() })
      .set('metrics', JSON.stringify(widget.metrics))
      .set('chart_type', widget.chart_type)
      .set('timeframe', timeframe)
      .set('points', CUSTOM_DASHBOARD_PREVIEW_POINTS);
    if (widget.variant) {
      params = params.set('variant', widget.variant);
    }
    // Top N ('desc') / Bottom N ('asc'): chart-data sorts by value and keeps `limit` results.
    if (widget.sort_dir) {
      params = params.set('sort_dir', widget.sort_dir).set('limit', `${widget.limit || CUSTOM_DASHBOARD_WIDGET_LIMIT_DEFAULT}`);
    }
    if (filters && Object.keys(filters).length) {
      params = params.set('filters', JSON.stringify(filters));
    }
    return this.http.get<CustomDashboardChartData>(CUSTOM_DASHBOARD_CHART_DATA(), { params });
  }

  // Only the columns still in the table are requested. table-data accepts id / header /
  // sortable / metric per column (not the display settings), so the Value Format, Display Style
  // and Searchable settings are applied by the UI from the saved panel. sort = a column id or
  // 'clock' (header sorting); order = 'asc' | 'desc'.
  getTableData(columns: CustomDashboardTableColumn[], timeframe: string, filters: { [key: string]: string[] },
    sort: string = 'clock', order: string = 'desc'): Observable<CustomDashboardTableData> {
    const requested = columns.filter(c => !c.hidden).map(c => ({ id: c.id, header: c.header, sortable: c.sortable, metric: c.metric }));
    // Plus-safe encoder: column headers may contain '+'.
    let params: HttpParams = new HttpParams({ encoder: new HttpParamPlusEncoder() })
      .set('columns', JSON.stringify(requested))
      .set('timeframe', timeframe)
      .set('points', CUSTOM_DASHBOARD_PREVIEW_POINTS)
      .set('sort', sort || 'clock')
      .set('order', order || 'desc');
    if (filters && Object.keys(filters).length) {
      params = params.set('filters', JSON.stringify(filters));
    }
    return this.http.get<CustomDashboardTableData>(CUSTOM_DASHBOARD_TABLE_DATA(), { params });
  }

  // Published dashboards (data/chart): the server runs the widget as it was published (panel_id +
  // widget_id) with the timeframe, points and Top / Bottom N. Same response as chart-data. Drafts
  // and previews use getChartData. `filters` (same format as chart-data) keeps the dashboard
  // filters working as the epic requires; the server is adding it (agreed 2026-12-02) and
  // ignores it until then.
  getPublishedChartData(dashboardUuid: string, panelId: string, widget: CustomDashboardWidget, timeframe: string,
    filters: { [key: string]: string[] }): Observable<CustomDashboardChartData> {
    let params: HttpParams = new HttpParams({ encoder: new HttpParamPlusEncoder() })
      .set('panel_id', panelId)
      .set('widget_id', widget.id)
      .set('timeframe', timeframe)
      .set('points', CUSTOM_DASHBOARD_PREVIEW_POINTS);
    if (widget.sort_dir) {
      params = params.set('sort_dir', widget.sort_dir).set('limit', `${widget.limit || CUSTOM_DASHBOARD_WIDGET_LIMIT_DEFAULT}`);
    }
    if (filters && Object.keys(filters).length) {
      params = params.set('filters', JSON.stringify(filters));
    }
    return this.http.get<CustomDashboardChartData>(CUSTOM_DASHBOARD_PUBLISHED_CHART_DATA(dashboardUuid), { params });
  }

  // Published dashboards (data/table): the server builds the panel's table as it was published.
  // Same response as table-data. Drafts and previews use getTableData. `filters`, `sort` and
  // `order` (same format as table-data) keep the filters and header sorting working as the epic
  // requires; the server is adding them (agreed 2026-12-02) and ignores them until then.
  getPublishedTableData(dashboardUuid: string, panelId: string, timeframe: string, filters: { [key: string]: string[] },
    sort: string = 'clock', order: string = 'desc'): Observable<CustomDashboardTableData> {
    let params: HttpParams = new HttpParams({ encoder: new HttpParamPlusEncoder() })
      .set('panel_id', panelId)
      .set('timeframe', timeframe)
      .set('points', CUSTOM_DASHBOARD_PREVIEW_POINTS)
      .set('sort', sort || 'clock')
      .set('order', order || 'desc');
    if (filters && Object.keys(filters).length) {
      params = params.set('filters', JSON.stringify(filters));
    }
    return this.http.get<CustomDashboardTableData>(CUSTOM_DASHBOARD_PUBLISHED_TABLE_DATA(dashboardUuid), { params });
  }

  // Legend / KPI labels come from the panel's table column headers (the builder fills them
  // with "<device> - <item>"); anything without a column falls back to the API item name.
  getMetricLabels(panel: CustomDashboardPanelConfiguration): { [key: string]: string } {
    const labels: { [key: string]: string } = {};
    (panel.table_columns || []).forEach(c => labels[getCustomDashboardMetricKey(c.metric)] = c.header);
    return labels;
  }

  // The chart picker type of a widget (e.g. "Funnel Chart" for a funnel style of a bar chart).
  getChartTypeLabel(chartType: string, variant?: string): string {
    const chart = getCustomDashboardChartStyle(chartType, variant);
    return chart ? chart.type.label : chartType;
  }

  // The widget's own Time Range ('' = it follows the dashboard / Time Range filter).
  getWidgetTimeRange(widget: CustomDashboardWidget): string {
    const override = widget && widget.filter_overrides && widget.filter_overrides.timerange;
    return override && override.mode === 'override' && override.value && override.value.length ? override.value[0] : '';
  }

  // Timeframe and filters for one widget's chart-data. A widget with its own Time Range uses it,
  // and the Time Range filter is left out (the server lets that filter override the timeframe).
  getWidgetRequest(widget: CustomDashboardWidget, timeframe: string, filters: { [key: string]: string[] }): { timeframe: string, filters: { [key: string]: string[] } } {
    const timeRange = this.getWidgetTimeRange(widget);
    if (!timeRange) {
      return { timeframe, filters };
    }
    const widgetFilters: { [key: string]: string[] } = { ...(filters || {}) };
    delete widgetFilters.timerange;
    return { timeframe: timeRange, filters: widgetFilters };
  }

  // Header settings of a widget: Widget Title ("Widget N" when empty), Tooltip Description, Badge,
  // Widget Width (widgets saved without one keep the old layout: half width when several) and
  // its own Time Range. With the Panel Width it also decides whether the widget is drawn compact
  // (see CUSTOM_DASHBOARD_COMPACT_WIDGET_WIDTH); panels saved without a width are full width.
  applyWidgetSettings(view: CustomDashboardWidgetViewData, widget: CustomDashboardWidget, index: number, count: number, panelWidth: number = 100): void {
    view.id = widget.id;
    view.config = widget;
    view.title = (widget.title || '').trim() || `Widget ${index + 1}`;
    view.tooltip = widget.tooltip || '';
    view.badge = widget.badge || '';
    const width = widget.width || (count > 1 ? 50 : 100);
    view.columnClass = getCustomDashboardPanelColumnClass(width);
    view.compact = (panelWidth || 100) * width / 100 <= CUSTOM_DASHBOARD_COMPACT_WIDGET_WIDTH;
    view.chartTypeLabel = this.getChartTypeLabel(widget.chart_type, widget.variant);
    const chart = getCustomDashboardChartStyle(widget.chart_type, widget.variant);
    view.styleLabel = chart ? chart.style.label : view.chartTypeLabel;
    view.chartIcon = CHART_TYPE_ICONS[widget.chart_type] || 'fas fa-chart-bar';
    const timeRange = this.getWidgetTimeRange(widget);
    const option = CUSTOM_DASHBOARD_TIMEFRAMES.find(t => t.value === timeRange);
    view.timeRangeLabel = timeRange ? (option ? option.label : timeRange) : '';
  }

  // Name of the widget's first metric (the configuration-time preview shows it under the chart).
  getWidgetMetricLabel(widget: CustomDashboardWidget, labels: { [key: string]: string }): string {
    const metric = widget && widget.metrics && widget.metrics.length ? widget.metrics[0] : null;
    return metric ? labels[getCustomDashboardMetricKey(metric)] || '' : '';
  }

  // The configuration-time preview draws each widget small (design: about 75px tall): no legend,
  // a tight grid, small axis labels (time labels are left off), no slice / gauge titles and no
  // threshold line labels. Category labels (metric names, time buckets) show only as many as fit,
  // and metric names are cut shorter. The View page uses it for narrow widgets with the time
  // labels kept (showTimeLabels), as those charts are full height. The options are copied, so the
  // full-size chart is unchanged. echarts options and series are an accepted `any` boundary.
  toCompactChart(chart: UnityChartDetails, showTimeLabels: boolean = false): UnityChartDetails {
    if (!chart) {
      return null;
    }
    const options: any = { ...chart.options };
    delete options.legend;
    if (options.grid) {
      options.grid = { left: 4, right: 12, top: 8, bottom: 4, containLabel: true };
    }
    ['xAxis', 'yAxis'].forEach(key => {
      const axis = options[key];
      if (axis && !Array.isArray(axis)) {
        const axisLabel: any = { ...(axis.axisLabel || {}), fontSize: 9, show: showTimeLabels || axis.type !== 'time' };
        if (axis.type === 'category') {
          axisLabel.interval = 'auto';
          if (axisLabel.width) {
            axisLabel.width = 60;
          }
        }
        options[key] = { ...axis, axisLabel };
      }
    });
    const series: any[] = Array.isArray(options.series) ? options.series : (options.series ? [options.series] : []);
    options.series = series.map(s => {
      switch (s.type) {
        case 'pie':
          return { ...s, label: { show: false }, labelLine: { show: false } };
        case 'gauge':
          return {
            ...s, title: { show: false }, axisLabel: { show: false }, axisTick: { show: false }, splitLine: { show: false },
            detail: { ...(s.detail || {}), fontSize: 12, offsetCenter: [0, s.startAngle === 90 ? 0 : '45%'] }
          };
        case 'funnel':
          return { ...s, top: 4, bottom: 4, label: { ...(s.label || {}), fontSize: 9 } };
        case 'treemap':
          return { ...s, label: { fontSize: 9 } };
        default:
          return {
            ...s,
            label: s.label ? { ...s.label, fontSize: 9 } : s.label,
            markLine: s.markLine ? { ...s.markLine, label: { show: false } } : s.markLine
          };
      }
    });
    const compact: UnityChartDetails = new UnityChartDetails();
    compact.type = chart.type;
    compact.extensions = chart.extensions;
    compact.options = options;
    return compact;
  }

  // No chartData and no KPI values means "no data" (e.g. only text / log items were picked).
  // The widget's style decides how the data is drawn (chart-data returns the same data for every
  // style); chartKey changes with the style so a new chart element is built for it. The widget's
  // Color Thresholds colour KPI values, gauges, bars and slices, and draw a line per rule on
  // charts with a value axis.
  convertToWidgetViewData(data: CustomDashboardChartData, labels: { [key: string]: string }, widget?: CustomDashboardWidget): CustomDashboardWidgetChartView {
    const view: CustomDashboardWidgetChartView = new CustomDashboardWidgetChartView();
    const chart = getCustomDashboardChartStyle(data.chart_type, widget ? widget.variant : data.variant);
    const style = chart ? chart.style.value : '';
    view.chartKey = `${data.chart_type}|${style}`;
    if (data.chart_type === 'single') {
      const values = data.data || [];
      // A gauge draws one number; the KPI Card (or several values, or no number) shows KPI tiles.
      if (style !== 'KPI Card' && values.length === 1 && this.hasValue(values[0].value)) {
        const value = values[0];
        view.chartData = this.convertToGaugeChart(style, Number(value.value), this.getLabel(labels, value.item, value.name),
          value.unit || (value.item && value.item.unit) || '', this.getThresholdColor(this.getThresholdRules(widget, value.item), value.value));
        return view;
      }
      view.kpiValues = values.map(d => ({
        label: this.getLabel(labels, d.item, d.name),
        value: d.value === null || d.value === undefined ? 'NA' : `${d.value}`,
        unit: d.unit || (d.item && d.item.unit) || '',
        color: this.getThresholdColor(this.getThresholdRules(widget, d.item), d.value)
      }));
      return view;
    }
    if (data.chart_type === 'pie' || data.chart_type === 'treemap') {
      const points = (data.data || [])
        .filter(d => d.value !== null && d.value !== undefined)
        .map(d => this.toValuePoint(this.getLabel(labels, d.item, d.name), d.value, this.getThresholdRules(widget, d.item)));
      view.chartData = points.length ? this.convertToValueChart(data.chart_type, style, points) : null;
      return view;
    }
    if (RANKING_STYLES.includes(style)) {
      view.chartData = this.convertToRankingChart(data, labels, widget, style);
    } else if (FUNNEL_STYLES.includes(style)) {
      view.chartData = this.convertToFunnelChart(data, labels, widget, style);
    } else if (style === 'Waterfall Chart') {
      view.chartData = this.convertToWaterfallChart(data, labels);
    } else {
      view.chartData = this.convertToSeriesChart(data, labels, widget, style);
    }
    return view;
  }

  getThresholdHex(color: string): string {
    const option = CUSTOM_DASHBOARD_THRESHOLD_COLORS.find(c => c.value === color);
    return option ? option.hex : color;
  }

  // table-data -> the table on screen. Each column's Value Format, Display Style, Sortable and
  // Searchable come from the saved panel columns (matched by id); table-data only echoes defaults.
  convertToTableViewData(data: CustomDashboardTableData, columns: CustomDashboardTableColumn[]): CustomDashboardTableView {
    const view: CustomDashboardTableView = new CustomDashboardTableView();
    const visibleIndexes: number[] = [];
    data.columns.forEach((c, i) => {
      if (c.hidden) {
        return;
      }
      const saved = (columns || []).find(s => s.id === c.id);
      const format = (saved && saved.format) || c.format || CUSTOM_DASHBOARD_DEFAULT_COLUMN_FORMAT;
      const style = (saved && saved.display_style) || c.display_style || CUSTOM_DASHBOARD_DEFAULT_COLUMN_STYLE;
      const column: CustomDashboardTableViewColumn = new CustomDashboardTableViewColumn();
      column.id = c.id;
      column.header = this.getTableHeader((saved && saved.header) || c.header, c.unit, format);
      column.sortable = saved ? saved.sortable !== false : c.sortable !== false;
      column.searchable = saved ? saved.searchable !== false : c.searchable !== false;
      column.format = format;
      column.style = style;
      column.icon = style === 'brand_logo' ? this.getBrandIcon(c.device_type) : '';
      visibleIndexes.push(i);
      view.columns.push(column);
    });
    // A progress bar of a non-percentage column is relative to the column's largest value.
    const maxima: number[] = visibleIndexes.map(i => Math.max(0, ...data.rows.map(r => Number(r[i + 1])).filter(v => !isNaN(v))));
    view.rows = data.rows.map(row => ({
      clock: row[0],
      time: this.utilSvc.toUnityOneDateFormat(row[0] * 1000),
      cells: visibleIndexes.map((i, n) => this.toTableCell(row[i + 1], view.columns[n], data.columns[i].unit, maxima[n]))
    }));
    view.hasSearch = view.columns.some(c => c.searchable);
    return view;
  }

  // Search runs over the loaded rows (table-data has no search parameter yet) and only looks at
  // the columns marked Searchable, using the text shown in the cell.
  filterTableRows(view: CustomDashboardTableView, search: string): CustomDashboardTableRow[] {
    const term = (search || '').trim().toLowerCase();
    if (!term) {
      return view.rows;
    }
    const indexes: number[] = view.columns.map((c, i) => c.searchable ? i : -1).filter(i => i >= 0);
    return view.rows.filter(row => indexes.some(i => row.cells[i].text.toLowerCase().includes(term)));
  }

  // Legend / KPI label of a series or value: the panel's column header for that metric, else
  // the name the API sends. The metric identity comes from the nested `item`.
  private getLabel(labels: { [key: string]: string }, item: CustomDashboardChartItem, fallback: string): string {
    if (!item) {
      return fallback;
    }
    const key = getCustomDashboardMetricKey(item as CustomDashboardMetric);
    return labels[key] || fallback || item.name;
  }

  // Each series has its own `points`, and the server's clocks differ slightly between series of
  // the same response, so the x axis is a time axis and every series is drawn at its own clocks
  // (a shared category axis would leave gaps between them). Null when no series has any point.
  // Styles: smoothed / step / stacked lines, basic / stacked / gradient areas, bars with a
  // background or with negative values in red. Line with Confidence Band is drawn as a plain line
  // and Line with Markline (Forecast) gets an average line, until chart-data sends bounds /
  // forecast values. Color Thresholds: one dashed line per rule (a rule for every metric is drawn
  // once, on the first series), and bars take the colour of the rule their value meets.
  private convertToSeriesChart(data: CustomDashboardChartData, labels: { [key: string]: string }, widget: CustomDashboardWidget, style: string): UnityChartDetails {
    const series = (data.series || []).map((s, index) => ({
      name: this.getLabel(labels, s.item, s.name),
      unit: s.item ? s.item.unit : '',
      rules: this.getThresholdRules(widget, s.item),
      lineRules: this.getThresholdRules(widget, s.item).filter(r => this.isMetricRule(r) || index === 0),
      points: (s.points || []).filter(p => p.clock !== null && p.clock !== undefined).sort((a, b) => a.clock - b.clock)
    }));
    if (!series.some(s => s.points.length)) {
      return null;
    }

    const chart: UnityChartDetails = new UnityChartDetails();
    const isBar = data.chart_type === 'bar';
    const isArea = data.chart_type === 'area';
    chart.type = isBar ? UnityChartTypes.BAR : UnityChartTypes.LINE;
    // MarkLine draws the threshold lines; it is always registered so adding a rule later works
    // on the chart already on screen.
    chart.extensions = [...this.chartConfigSvc.getChartExtensions(chart.type), MarkLineComponent];
    const options: EChartsOption = isBar ? this.chartConfigSvc.getDefaultVerticalBarChartOptions() : this.chartConfigSvc.getDefaultLineChartOptions();
    const hasLegend = series.length > 1;
    options.tooltip = { trigger: 'axis', axisPointer: { type: 'line' } };
    options.grid = { left: '3%', right: '4%', top: '6%', bottom: hasLegend ? 40 : '3%', containLabel: true };
    // Short labels ("11:10" / "Dec 07") and hideOverlap keep the time labels from running into
    // each other on narrow panels; the tooltip still shows the full date and time.
    const labelFormat = this.getAxisLabelFormat(data.timeframe);
    options.xAxis = {
      type: 'time',
      axisLabel: { formatter: (value: number) => this.utilSvc.toUnityOneDateFormat(value, labelFormat), hideOverlap: true }
    };
    options.yAxis = this.getValueAxis(series.map(s => s.unit));
    if (hasLegend) {
      options.legend = { type: 'scroll', bottom: 0 };
    }
    const stacked = style === 'Stacked Line' || style === 'Stacked Area Chart';
    const average = style === 'Line Chart + Markline'
      ? [{ type: 'average', name: 'Average', lineStyle: { color: STYLE_MUTED, type: 'dashed' }, label: { color: STYLE_MUTED, position: 'insideEndTop', formatter: 'Avg {c}' } }]
      : [];
    // echarts series tuples are an accepted `any` boundary.
    const chartSeries: any[] = series.map((s, index) => {
      // The gradient needs the series colour, so those series get it from the app's chart palette.
      const color = style === 'Gradient Area Chart' ? ECHARTCOLORS[index % ECHARTCOLORS.length] : undefined;
      return {
        name: s.name,
        type: isBar ? 'bar' : 'line',
        color,
        smooth: style === 'Smoothed Line',
        step: style === 'Step Line' ? 'middle' : undefined,
        stack: stacked ? 'total' : undefined,
        showSymbol: false,
        showBackground: style === 'Bar with Background',
        backgroundStyle: style === 'Bar with Background' ? { color: STYLE_TRACK } : undefined,
        areaStyle: isArea ? this.getAreaStyle(style, color) : undefined,
        markLine: this.getThresholdMarkLine(s.lineRules, 'yAxis', average),
        data: s.points.map(p => {
          let pointColor = isBar ? this.getThresholdColor(s.rules, p.value) : '';
          if (!pointColor && style === 'Bar Chart with Negative Value' && Number(p.value) < 0) {
            pointColor = STYLE_RED;
          }
          return pointColor ? { value: [p.clock * 1000, p.value], itemStyle: { color: pointColor } } : [p.clock * 1000, p.value];
        })
      };
    });
    options.series = chartSeries;
    chart.options = options;
    return chart;
  }

  // Basic and stacked areas are see-through; the gradient fades from the series colour to clear.
  // echarts style objects are an accepted `any` boundary.
  private getAreaStyle(style: string, color: string): any {
    if (style === 'Gradient Area Chart') {
      return {
        opacity: 0.6,
        color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color }, { offset: 1, color: 'rgba(255, 255, 255, 0)' }] }
      };
    }
    return { opacity: style === 'Stacked Area Chart' ? 0.45 : 0.35 };
  }

  // Time-axis label format for the chart-data timeframe: "11:10" up to a day, "Dec 07" for longer
  // ranges, and the full date and time for any other timeframe.
  private getAxisLabelFormat(timeframe: string): string {
    if (AXIS_TIME_TIMEFRAMES.includes(timeframe)) {
      return AXIS_TIME_FORMAT;
    }
    return AXIS_DAY_TIMEFRAMES.includes(timeframe) ? AXIS_DAY_FORMAT : AXIS_DATE_FORMAT;
  }

  // Top / Bottom styles rank the metrics by their latest value: one bar per metric, highest first
  // (lowest first for Bottom N). Bullet bars sit on a track. Rules for every metric are drawn as
  // target lines; a rule for one metric colours its bar.
  private convertToRankingChart(data: CustomDashboardChartData, labels: { [key: string]: string }, widget: CustomDashboardWidget, style: string): UnityChartDetails {
    const direction = widget && widget.sort_dir === 'asc' ? 1 : -1;
    const values = this.getLatestValues(data, labels, widget).sort((a, b) => (a.value - b.value) * direction);
    if (!values.length) {
      return null;
    }
    const chart: UnityChartDetails = new UnityChartDetails();
    chart.type = UnityChartTypes.BAR;
    chart.extensions = [...this.chartConfigSvc.getChartExtensions(chart.type), MarkLineComponent];
    const horizontal = style !== 'Vertical Ranking Bar';
    const bullet = style === 'Bullet Horizontal Chart';
    const valueAxis = this.getValueAxis(values.map(v => v.unit));
    // echarts axis / series objects are an accepted `any` boundary.
    const categoryAxis: any = {
      type: 'category',
      data: values.map(v => v.name),
      inverse: horizontal,
      axisLabel: { interval: 0, width: horizontal ? 140 : 90, overflow: 'truncate' }
    };
    const series: any[] = [{
      type: 'bar',
      barWidth: bullet ? '35%' : undefined,
      showBackground: bullet,
      backgroundStyle: bullet ? { color: STYLE_TRACK } : undefined,
      label: { show: true, position: horizontal ? 'right' : 'top' },
      markLine: this.getThresholdMarkLine(this.getAllMetricRules(widget), horizontal ? 'xAxis' : 'yAxis'),
      data: values.map(v => {
        const color = this.getThresholdColor(v.rules, v.value);
        return color ? { value: v.value, itemStyle: { color } } : v.value;
      })
    }];
    chart.options = {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { left: '3%', right: '8%', top: '6%', bottom: '3%', containLabel: true },
      xAxis: horizontal ? valueAxis : categoryAxis,
      yAxis: horizontal ? categoryAxis : valueAxis,
      series
    };
    return chart;
  }

  // Funnel styles draw the metrics' latest values as stages: Basic and Left-Aligned widest first,
  // Inverted and Pyramid narrowest first (the Pyramid comes to a point).
  private convertToFunnelChart(data: CustomDashboardChartData, labels: { [key: string]: string }, widget: CustomDashboardWidget, style: string): UnityChartDetails {
    const values = this.getLatestValues(data, labels, widget);
    if (!values.length) {
      return null;
    }
    const chart: UnityChartDetails = new UnityChartDetails();
    chart.type = UnityChartTypes.FUNNEL;
    chart.extensions = this.chartConfigSvc.getChartExtensions(chart.type);
    const ascending = style === 'Inverted Funnel' || style === 'Pyramid Chart';
    // echarts series objects are an accepted `any` boundary.
    const series: any[] = [{
      type: 'funnel',
      left: '10%',
      top: 10,
      bottom: 40,
      width: '80%',
      sort: ascending ? 'ascending' : 'descending',
      funnelAlign: style === 'Left-Aligned Funnel' ? 'left' : 'center',
      minSize: style === 'Inverted Funnel' ? '20%' : '0%',
      gap: 2,
      label: { show: true, position: 'inside', formatter: '{c}' },
      data: values.map(v => this.toValuePoint(v.name, v.value, v.rules))
    }];
    chart.options = { tooltip: { trigger: 'item', formatter: '{b}: {c}' }, legend: { type: 'scroll', bottom: 0 }, series };
    return chart;
  }

  // Waterfall: how the first metric with data changed from one time bucket to the next (rises
  // green, falls red), starting from its first value in blue. Other metrics are not drawn.
  private convertToWaterfallChart(data: CustomDashboardChartData, labels: { [key: string]: string }): UnityChartDetails {
    const first = (data.series || []).find(s => (s.points || []).some(p => this.hasValue(p.value)));
    if (!first) {
      return null;
    }
    const name = this.getLabel(labels, first.item, first.name);
    const unit = first.item ? first.item.unit : '';
    const points = first.points.filter(p => p.clock !== null && p.clock !== undefined && this.hasValue(p.value)).sort((a, b) => a.clock - b.clock);
    // echarts uses '-' for "no bar here".
    const base: (number | string)[] = [];
    const start: (number | string)[] = [];
    const rise: (number | string)[] = [];
    const fall: (number | string)[] = [];
    points.forEach((p, i) => {
      const value = Number(p.value);
      if (i === 0) {
        base.push(0);
        start.push(value);
        rise.push('-');
        fall.push('-');
        return;
      }
      const previous = Number(points[i - 1].value);
      const change = Number(Math.abs(value - previous).toFixed(4));
      base.push(Math.min(previous, value));
      start.push('-');
      rise.push(value >= previous ? change : '-');
      fall.push(value < previous ? change : '-');
    });
    const chart: UnityChartDetails = new UnityChartDetails();
    chart.type = UnityChartTypes.BAR;
    chart.extensions = this.chartConfigSvc.getChartExtensions(chart.type);
    const hidden = { color: 'transparent', borderColor: 'transparent' };
    // echarts tooltip params and series objects are an accepted `any` boundary.
    const series: any[] = [
      { name: 'base', type: 'bar', stack: 'total', silent: true, itemStyle: hidden, emphasis: { itemStyle: hidden }, data: base },
      { name, type: 'bar', stack: 'total', itemStyle: { color: STYLE_BLUE }, data: start },
      { name: 'Increase', type: 'bar', stack: 'total', itemStyle: { color: STYLE_GREEN }, data: rise },
      { name: 'Decrease', type: 'bar', stack: 'total', itemStyle: { color: STYLE_RED }, data: fall }
    ];
    // The categories keep the full date and time (the tooltip shows them). Ranges up to a day
    // label the axis with the time only; longer ranges keep the date and time, because several
    // bars fall on the same day and a date-only label would repeat.
    const timeOnlyLabels = AXIS_TIME_TIMEFRAMES.includes(data.timeframe);
    chart.options = {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: any) => {
          const index = params && params.length ? params[0].dataIndex : 0;
          const change = index > 0 ? Number((Number(points[index].value) - Number(points[index - 1].value)).toFixed(4)) : null;
          return `${params[0].axisValue}<br/>${name}: ${points[index].value}${unit ? ' ' + unit : ''}` +
            (change === null ? '' : `<br/>Change: ${change > 0 ? '+' : ''}${change}`);
        }
      },
      grid: { left: '3%', right: '4%', top: '6%', bottom: '3%', containLabel: true },
      xAxis: {
        type: 'category',
        data: points.map(p => this.utilSvc.toUnityOneDateFormat(p.clock * 1000, AXIS_DATE_FORMAT)),
        axisLabel: {
          formatter: (value: string, index: number) => timeOnlyLabels
            ? this.utilSvc.toUnityOneDateFormat(points[index].clock * 1000, AXIS_TIME_FORMAT) : value
        }
      },
      yAxis: this.getValueAxis([unit]),
      series
    };
    return chart;
  }

  // Gauge styles draw the single value on 0 - 100 (percentages and values up to 100), else on 0 to
  // the next power of ten. A matching Color Threshold colours the progress arc and the value.
  private convertToGaugeChart(style: string, value: number, label: string, unit: string, color: string): UnityChartDetails {
    const chart: UnityChartDetails = new UnityChartDetails();
    chart.type = UnityChartTypes.GUAGE;
    chart.extensions = this.chartConfigSvc.getChartExtensions(chart.type);
    const max = unit === '%' || (value >= 0 && value <= 100) ? 100 : Math.pow(10, Math.ceil(Math.log10(Math.abs(value))));
    const ring = style === 'Ring Gauge';
    const hide = { show: false };
    // echarts series objects are an accepted `any` boundary.
    const series: any = {
      type: 'gauge',
      min: 0,
      max,
      data: [{ value, name: label }],
      title: { offsetCenter: [0, ring ? '30%' : '85%'], fontSize: 11, width: 200, overflow: 'truncate' },
      detail: {
        offsetCenter: [0, ring ? '-5%' : '55%'],
        fontSize: 20,
        color: color || 'inherit',
        formatter: (v: number) => `${Number(Number(v).toFixed(2))}${unit ? ' ' + unit : ''}`
      }
    };
    switch (style) {
      case 'Progress Gauge':
        Object.assign(series, {
          progress: { show: true, width: 10, itemStyle: { color: color || STYLE_BLUE } },
          pointer: hide, axisTick: hide, splitLine: hide, axisLabel: hide,
          axisLine: { lineStyle: { width: 10, color: [[1, STYLE_TRACK]] } }
        });
        break;
      case 'Grade Gauge':
        Object.assign(series, {
          splitNumber: 3,
          pointer: { length: '55%', width: 6 },
          axisTick: hide, axisLabel: hide,
          splitLine: { length: 12, lineStyle: { color: '#fff', width: 3 } },
          axisLine: { lineStyle: { width: 12, color: [[1 / 3, STYLE_GREEN], [2 / 3, STYLE_AMBER], [1, STYLE_RED]] } }
        });
        break;
      case 'Ring Gauge':
        Object.assign(series, {
          startAngle: 90,
          endAngle: -270,
          progress: { show: true, roundCap: true, width: 12, itemStyle: { color: color || STYLE_BLUE } },
          pointer: hide, axisTick: hide, splitLine: hide, axisLabel: hide,
          axisLine: { lineStyle: { width: 12, color: [[1, STYLE_TRACK]] } }
        });
        break;
      default:
        // Basic Gauge: green / amber / red bands and a pointer.
        Object.assign(series, {
          pointer: { width: 5 },
          axisTick: { distance: -10, length: 4 },
          splitLine: { distance: -10, length: 10 },
          axisLabel: { distance: 14, fontSize: 10 },
          axisLine: { lineStyle: { width: 10, color: [[0.6, STYLE_GREEN], [0.8, STYLE_AMBER], [1, STYLE_RED]] } }
        });
    }
    chart.options = { tooltip: { formatter: '{b}: {c}' }, series: [series] };
    return chart;
  }

  // The latest number of each series (the value Top / Bottom N ranks by), with its unit and rules.
  private getLatestValues(data: CustomDashboardChartData, labels: { [key: string]: string }, widget: CustomDashboardWidget): CustomDashboardLatestValue[] {
    return (data.series || []).map(s => {
      const points = (s.points || []).filter(p => p.clock !== null && p.clock !== undefined && this.hasValue(p.value)).sort((a, b) => a.clock - b.clock);
      return {
        name: this.getLabel(labels, s.item, s.name),
        value: points.length ? Number(points[points.length - 1].value) : null,
        unit: s.item ? s.item.unit : '',
        rules: this.getThresholdRules(widget, s.item)
      };
    }).filter(v => v.value !== null);
  }

  // The value axis shows the unit when the metrics share one; mixed units are left off rather
  // than mislabelled. echarts axis objects are an accepted `any` boundary.
  private getValueAxis(units: string[]): any {
    const distinct = units.filter((unit, index, all) => unit && all.indexOf(unit) === index);
    return distinct.length === 1 ? { type: 'value', axisLabel: { formatter: `{value} ${distinct[0]}` } } : { type: 'value' };
  }

  // One dashed line per Color Threshold rule on the value axis ('xAxis' on horizontal charts),
  // plus any extra lines (e.g. the average). Undefined when there is none. A horizontal line's
  // label sits just above its right end inside the chart; at the default end position it is
  // drawn past the plot area and cut off. echarts markLine objects are an accepted `any` boundary.
  private getThresholdMarkLine(rules: CustomDashboardThreshold[], axis: 'xAxis' | 'yAxis', extra: any[] = []): any {
    const position = axis === 'yAxis' ? 'insideEndTop' : undefined;
    const lines: any[] = rules.map(r => {
      const color = this.getThresholdHex(r.color);
      return { [axis]: r.value, lineStyle: { color, type: 'dashed' }, label: { color, position, formatter: `${r.operator} ${r.value}` } };
    }).concat(extra);
    return lines.length ? { silent: true, symbol: 'none', data: lines } : undefined;
  }

  private getAllMetricRules(widget: CustomDashboardWidget): CustomDashboardThreshold[] {
    return (widget && widget.thresholds ? widget.thresholds : []).filter(t => !this.isMetricRule(t));
  }

  // A pie / treemap slice or funnel stage, coloured by the first rule its value meets.
  private toValuePoint(name: string, value: number, rules: CustomDashboardThreshold[]): CustomDashboardValuePoint {
    const color = this.getThresholdColor(rules, value);
    const point: CustomDashboardValuePoint = { name, value };
    if (color) {
      point.itemStyle = { color };
    }
    return point;
  }

  private hasValue(value: number | string): boolean {
    return value !== null && value !== undefined && value !== '' && !isNaN(Number(value));
  }

  // Rules that apply to one metric of the widget: rules for every metric, plus the rules for its
  // position in the widget's metrics (matched by the metric identity in the chart-data `item`).
  private getThresholdRules(widget: CustomDashboardWidget, item: CustomDashboardChartItem): CustomDashboardThreshold[] {
    const thresholds = widget && widget.thresholds ? widget.thresholds : [];
    if (!thresholds.length) {
      return [];
    }
    const keys: string[] = (widget.metrics || []).map(m => getCustomDashboardMetricKey(m));
    const index = item ? keys.indexOf(getCustomDashboardMetricKey(item as CustomDashboardMetric)) : -1;
    return thresholds.filter(t => !this.isMetricRule(t) || t.metric_index === index);
  }

  private isMetricRule(rule: CustomDashboardThreshold): boolean {
    return rule.metric_index !== undefined && rule.metric_index !== null;
  }

  // Colour of the first rule the value meets; '' when none does (or there is no number).
  private getThresholdColor(rules: CustomDashboardThreshold[], value: number): string {
    if (!rules.length || value === null || value === undefined || isNaN(Number(value))) {
      return '';
    }
    const num = Number(value);
    const rule = rules.find(r => {
      switch (r.operator) {
        case '>': return num > r.value;
        case '>=': return num >= r.value;
        case '<': return num < r.value;
        case '<=': return num <= r.value;
        default: return false;
      }
    });
    return rule ? this.getThresholdHex(rule.color) : '';
  }

  // The unit goes in the header unless the Value Format already shows it in every cell.
  private getTableHeader(header: string, unit: string, format: string): string {
    const unitInCells = format.startsWith('pct_') || format.startsWith('data_') || format === 'power_auto' || format === 'temp_c';
    return unit && !unitInCells ? `${header} (${unit})` : header;
  }

  private getBrandIcon(deviceType: string): string {
    const key = (deviceType || '').split(':')[0];
    return TABLE_BRAND_ICONS[key] || 'fas fa-server';
  }

  // One cell: the formatted text plus what the Display Styles need (progress percentage,
  // toggle state). Text items (log / character) keep their raw text.
  private toTableCell(value: number | string, column: CustomDashboardTableViewColumn, unit: string, max: number): CustomDashboardTableCell {
    const empty = value === null || value === undefined || value === '';
    const num = empty ? NaN : Number(value);
    let percent = 0;
    if (!isNaN(num)) {
      percent = column.format.startsWith('pct_') ? num : (max > 0 ? num / max * 100 : 0);
      percent = Math.min(100, Math.max(0, percent));
    }
    return {
      text: empty ? 'NA' : this.formatTableValue(value, num, column.format, unit),
      percent,
      on: !empty && (isNaN(num) ? TABLE_TOGGLE_ON_VALUES.includes(`${value}`.trim().toLowerCase()) : num > 0),
      empty
    };
  }

  // Value Formats of the design: _0 / _1 / _2 = fixed decimals, _auto = up to 2 decimals.
  private formatTableValue(value: number | string, num: number, format: string, unit: string): string {
    if (isNaN(num) || format === 'text' || format === 'badge') {
      return `${value}`;
    }
    const match = /_(\d)$/.exec(format);
    const decimals: number = match ? Number(match[1]) : null;
    const toText = (n: number, autoDecimals: number): string => decimals === null ? `${Number(n.toFixed(autoDecimals))}` : n.toFixed(decimals);
    if (format.startsWith('num_')) {
      return toText(num, 2);
    }
    if (format.startsWith('pct_')) {
      return `${toText(num, 2)}%`;
    }
    if (format.startsWith('data_')) {
      // The value is in the item's unit (bytes when it has none) and is shown in the largest
      // unit that keeps it at or above 1.
      let index = Math.max(0, TABLE_DATA_UNITS.indexOf((unit || 'B').toUpperCase()));
      let size = num;
      while (Math.abs(size) >= 1024 && index < TABLE_DATA_UNITS.length - 1) {
        size = size / 1024;
        index++;
      }
      return `${toText(size, 2)} ${TABLE_DATA_UNITS[index]}`;
    }
    if (format === 'power_auto') {
      return Math.abs(num) >= 1000 ? `${toText(num / 1000, 2)} kW` : `${toText(num, 2)} W`;
    }
    if (format === 'temp_c') {
      return `${toText(num, 1)} \u00b0C`;
    }
    return `${value}`;
  }

  // Sankey styles are drawn as a treemap of the values (part of the whole) until chart-data sends
  // the flows between stages. Pie styles: basic pie, doughnut, rose (slice length by value) and
  // half doughnut.
  private convertToValueChart(chartType: string, style: string, points: CustomDashboardValuePoint[]): UnityChartDetails {
    const chart: UnityChartDetails = new UnityChartDetails();
    if (chartType === 'treemap') {
      chart.type = UnityChartTypes.TREE_MAP;
      chart.extensions = this.chartConfigSvc.getChartExtensions(chart.type);
      chart.options = {
        tooltip: { trigger: 'item' },
        series: [{ type: 'treemap', roam: false, nodeClick: false, breadcrumb: { show: false }, data: points }]
      };
      return chart;
    }
    chart.type = UnityChartTypes.PIE;
    chart.extensions = this.chartConfigSvc.getChartExtensions(chart.type);
    const options: EChartsOption = this.chartConfigSvc.getDefaultPieChartOptions();
    options.legend = { type: 'scroll', bottom: 0 };
    // echarts series objects are an accepted `any` boundary.
    const series: any = { type: 'pie', radius: ['40%', '65%'], center: ['50%', '45%'], data: points };
    switch (style) {
      case 'Basic Pie':
        series.radius = '65%';
        break;
      case 'Rose Chart':
        series.radius = ['15%', '65%'];
        series.roseType = 'radius';
        break;
      case 'Half Doughnut':
        series.radius = ['45%', '80%'];
        series.center = ['50%', '75%'];
        series.startAngle = 180;
        series.endAngle = 360;
        break;
    }
    options.series = [series];
    chart.options = options;
    return chart;
  }
}

// The latest number of one metric of a widget (ranking bars and funnel stages).
export class CustomDashboardLatestValue {
  name: string;
  value: number;
  unit: string;
  rules: CustomDashboardThreshold[];
  constructor() { }
}

// A pie / treemap slice; itemStyle is set when a Color Threshold rule matches its value.
export class CustomDashboardValuePoint {
  name: string;
  value: number;
  itemStyle?: { color: string };
  constructor() { }
}

// A KPI tile; color = the matching Color Threshold's colour ('' = the default colour).
export class CustomDashboardKpiValue {
  label: string;
  value: string;
  unit: string;
  color: string;
  constructor() { }
}

export class CustomDashboardWidgetChartView {
  // "<chart_type>|<style>": a new key gets a new chart element.
  chartKey: string = '';
  chartData: UnityChartDetails = null;
  kpiValues: CustomDashboardKpiValue[] = [];
  constructor() { }
}

export class CustomDashboardWidgetViewData {
  id: string;
  title: string;
  tooltip: string = '';
  badge: string = '';
  // Bootstrap column from the Widget Width.
  columnClass: string = 'col-12';
  // Narrow widget (Panel Width x Widget Width): the View page draws it compact.
  compact: boolean = false;
  // Label of the widget's own Time Range ('' = the dashboard's).
  timeRangeLabel: string = '';
  chartTypeLabel: string;
  // Configuration-time preview (design): style name badge, chart icon and first metric name.
  styleLabel: string = '';
  chartIcon: string = '';
  metricLabel: string = '';
  loader: string;
  // The saved widget (thresholds, metrics) the chart is drawn from.
  config: CustomDashboardWidget = null;
  // "<chart_type>|<style>": a new key gets a new chart element.
  chartKey: string = '';
  chartData: UnityChartDetails = null;
  kpiValues: CustomDashboardKpiValue[] = [];
  message: string = '';
  // Last chart-data response; lets the preview re-draw a chart without fetching it again.
  rawData: CustomDashboardChartData = null;
  constructor() { }
}

export class CustomDashboardTableViewColumn {
  id: string;
  header: string;
  sortable: boolean;
  searchable: boolean;
  format: string;
  style: string;
  // Brand / Provider Logo style only.
  icon: string;
  constructor() { }
}

export class CustomDashboardTableCell {
  text: string;
  // Progress & Capacity Bar fill, 0 - 100.
  percent: number;
  // Status Toggle Switch state.
  on: boolean;
  empty: boolean;
  constructor() { }
}

export class CustomDashboardTableRow {
  clock: number;
  time: string;
  cells: CustomDashboardTableCell[];
  constructor() { }
}

export class CustomDashboardTableView {
  columns: CustomDashboardTableViewColumn[] = [];
  rows: CustomDashboardTableRow[] = [];
  // At least one column is Searchable (shows the search box).
  hasSearch = false;
  constructor() { }
}
