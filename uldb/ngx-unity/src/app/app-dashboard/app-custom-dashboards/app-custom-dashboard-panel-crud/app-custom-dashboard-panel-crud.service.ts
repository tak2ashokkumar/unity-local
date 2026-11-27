import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { NoWhitespaceValidator } from 'src/app/shared/app-utility/app-utility.service';
import { CUSTOM_DASHBOARD_CHART_RECOMMENDATIONS, CUSTOM_DASHBOARD_PANELS } from '../app-custom-dashboards-endpoint.const';
import {
  CUSTOM_DASHBOARD_DEFAULT_COLUMN_FORMAT, CUSTOM_DASHBOARD_DEFAULT_COLUMN_STYLE, CUSTOM_DASHBOARD_WIDGET_LIMIT_DEFAULT,
  CUSTOM_DASHBOARD_WIDGET_LIMIT_MAX, getCustomDashboardChartStyle, getCustomDashboardColumnStyleForFormat, getCustomDashboardMetricKey
} from '../app-custom-dashboards.const';
import {
  CustomDashboard, CustomDashboardChartRecommendations, CustomDashboardColumnSettings, CustomDashboardDataSource, CustomDashboardMetric,
  CustomDashboardMetricOption, CustomDashboardPanel, CustomDashboardPanelConfiguration, CustomDashboardPanelOperation,
  CustomDashboardTableColumn, CustomDashboardThreshold, CustomDashboardWidget
} from '../app-custom-dashboards.type';

@Injectable()
export class AppCustomDashboardPanelCrudService {

  constructor(private http: HttpClient,
    private builder: FormBuilder) { }

  // ---------- Panel save (add / edit) ----------

  addPanel(uuid: string, version: number, configuration: CustomDashboardPanelConfiguration): Observable<CustomDashboard> {
    const body: CustomDashboardPanelOperation = { expected_version: version, operation: 'add', configuration };
    return this.http.post<CustomDashboard>(CUSTOM_DASHBOARD_PANELS(uuid), body);
  }

  editPanel(uuid: string, version: number, panelId: string, configuration: CustomDashboardPanelConfiguration): Observable<CustomDashboard> {
    const body: CustomDashboardPanelOperation = { expected_version: version, operation: 'edit', panel_id: panelId, configuration };
    return this.http.post<CustomDashboard>(CUSTOM_DASHBOARD_PANELS(uuid), body);
  }

  // Which chart types fit a widget's metrics (e.g. a single value needs exactly one metric).
  getChartRecommendations(metrics: CustomDashboardMetric[]): Observable<CustomDashboardChartRecommendations> {
    const params: HttpParams = new HttpParams().set('metrics', JSON.stringify(metrics));
    return this.http.get<CustomDashboardChartRecommendations>(CUSTOM_DASHBOARD_CHART_RECOMMENDATIONS(), { params });
  }

  // ---------- Form ----------

  // `sources` holds the Data Scope tab's resolved sources; the tab itself owns the pickers.
  buildPanelForm(panel: CustomDashboardPanel, panelNumber: number): FormGroup {
    const sources: CustomDashboardDataSource[] = panel && panel.data_scope && panel.data_scope.sources ? panel.data_scope.sources : [];
    return this.builder.group({
      'title': [panel ? panel.title : `New Panel ${panelNumber}`, [Validators.required, NoWhitespaceValidator]],
      'width': [panel && panel.width ? panel.width : 100],
      'view_mode': [panel && panel.view_mode ? panel.view_mode : 'both'],
      'sources': [sources],
      'table_columns': this.builder.array((panel && panel.table_columns ? panel.table_columns : []).map(c =>
        this.buildColumnForm(c.id, getCustomDashboardMetricKey(c.metric), this.getSavedColumnSettings(c)))),
      // Widgets saved before widget widths existed keep their old layout (half width when several).
      'widgets': this.builder.array((panel && panel.widgets ? panel.widgets : []).map(w =>
        this.buildWidgetForm(w.id, (w.metrics || []).map(m => getCustomDashboardMetricKey(m)), w, panel.widgets.length > 1 ? 50 : 100))),
    });
  }

  // One Table View column (Display Header, Value Format, Display Style, Searchable, Sortable,
  // Exportable). `hidden` = removed from the table; the metric stays in the panel.
  buildColumnForm(id: string, metricKey: string, settings: CustomDashboardColumnSettings): FormGroup {
    return this.builder.group({
      'id': [id],
      'header': [settings.header, [Validators.required, NoWhitespaceValidator]],
      'format': [settings.format],
      'display_style': [settings.display_style],
      'searchable': [settings.searchable],
      'sortable': [settings.sortable],
      'exportable': [settings.exportable],
      'hidden': [settings.hidden],
      'metric_key': [metricKey],
    });
  }

  // A new column gets the design's defaults, picked from the metric name and unit
  // (curate-dashboard.js "intelligent attribute & metric recognition").
  getDefaultColumnSettings(option: CustomDashboardMetricOption): CustomDashboardColumnSettings {
    const name = (option.itemName || '').toLowerCase();
    const unit = (option.unit || '').trim();
    const has = (words: string[]): boolean => words.some(w => name.includes(w));
    let format = CUSTOM_DASHBOARD_DEFAULT_COLUMN_FORMAT;
    if (unit === '%' || has(['utilization', 'usage', '%', 'percent', 'pct', 'ratio', 'free space', 'free_space', 'dpc time', 'io wait'])) {
      format = 'pct_auto';
    } else if (has(['status', 'state', 'health', 'condition'])) {
      format = 'badge';
    } else if (unit === 'B' || has(['size', 'storage', 'memory', 'ram', 'disk', 'bytes', 'gb', 'mb'])) {
      format = 'data_auto';
    } else if (has(['cost', 'billing', 'budget', 'price', '$'])) {
      format = 'num_2';
    }
    return {
      header: `${option.deviceName} - ${option.itemName}`,
      format,
      display_style: getCustomDashboardColumnStyleForFormat(format),
      searchable: true,
      sortable: true,
      exportable: true,
      hidden: false
    };
  }

  // One chart widget: Widget Title, Tooltip Description, Badge, Widget Width, chart type and style,
  // metrics, Target Devices Data (all / Top N / Bottom N with a Count), its own Time Range ('' = the
  // dashboard's) and Color Thresholds. Count is only used (and validated) with Top / Bottom N.
  // A widget saved without a style gets its chart type's default style (the look it had).
  buildWidgetForm(id: string, metricKeys: string[], widget?: CustomDashboardWidget, defaultWidth: number = 100): FormGroup {
    const w: CustomDashboardWidget = widget || { id };
    const metrics = w.metrics || [];
    const chartType = w.chart_type || 'line';
    const chart = getCustomDashboardChartStyle(chartType, w.variant);
    return this.builder.group({
      'id': [id],
      'title': [w.title || '', [Validators.maxLength(250)]],
      'tooltip': [w.tooltip || '', [Validators.maxLength(2500)]],
      'badge': [w.badge || '', [Validators.maxLength(50)]],
      'width': [w.width || defaultWidth],
      'chart_type': [chartType, [Validators.required]],
      'variant': [chart ? chart.style.value : (w.variant || '')],
      'metric_keys': [metricKeys || [], [Validators.required]],
      'sort_dir': [w.sort_dir || ''],
      'limit': [{ value: w.limit || CUSTOM_DASHBOARD_WIDGET_LIMIT_DEFAULT, disabled: !w.sort_dir },
      [Validators.required, Validators.min(1), Validators.max(CUSTOM_DASHBOARD_WIDGET_LIMIT_MAX)]],
      'timerange': [this.getWidgetTimeRange(w)],
      'thresholds': this.builder.array((w.thresholds || []).map(t =>
        this.buildThresholdForm(t, t.metric_index !== undefined && t.metric_index !== null && metrics[t.metric_index]
          ? getCustomDashboardMetricKey(metrics[t.metric_index]) : ''))),
    });
  }

  // A Color Threshold rule; metric_key '' = every metric of the widget.
  buildThresholdForm(threshold?: CustomDashboardThreshold, metricKey: string = ''): FormGroup {
    return this.builder.group({
      'metric_key': [metricKey],
      'operator': [threshold ? threshold.operator : '>', [Validators.required]],
      'value': [threshold ? threshold.value : null, [Validators.required]],
      'color': [threshold ? threshold.color : 'red', [Validators.required]],
    });
  }

  resetPanelFormErrors(): Record<string, string> {
    return {
      'title': '',
    };
  }

  panelFormValidationMessages = {
    'title': {
      'required': 'Panel Heading is required'
    }
  };

  // ---------- Conversions ----------

  // Saved panels only carry the metric ids; the Data Scope tab fills in the labels once
  // its lists load.
  toMetricOptionFromMetric(metric: CustomDashboardMetric): CustomDashboardMetricOption {
    return {
      key: getCustomDashboardMetricKey(metric),
      metric,
      deviceName: metric.device_id,
      itemName: `Item ${metric.item_id}`,
      unit: '',
      aggregations: [metric.aggregation]
    };
  }

  getMetricLabel(option: CustomDashboardMetricOption): string {
    return `${option.deviceName} - ${option.itemName} (${option.metric.aggregation})`;
  }

  // Same metric (device + item), any aggregation.
  getMetricIdentity(metric: CustomDashboardMetric): string {
    return `${metric.device_type}|${metric.device_id}|${metric.item_id}`;
  }

  getMetricsFromPanel(panel: CustomDashboardPanel): CustomDashboardMetric[] {
    const metrics: { [key: string]: CustomDashboardMetric } = {};
    (panel && panel.widgets ? panel.widgets : []).forEach(w => (w.metrics || []).forEach(m => metrics[getCustomDashboardMetricKey(m)] = m));
    (panel && panel.table_columns ? panel.table_columns : []).forEach(c => metrics[getCustomDashboardMetricKey(c.metric)] = c.metric);
    return Object.keys(metrics).map(k => metrics[k]);
  }

  // form.getRawValue() of the panel form -> the contract's panel configuration.
  // `any` here is the reactive-form raw value boundary.
  toPanelConfiguration(value: any, selectedMetrics: CustomDashboardMetricOption[]): CustomDashboardPanelConfiguration {
    const byKey: { [key: string]: CustomDashboardMetric } = {};
    selectedMetrics.forEach(m => byKey[m.key] = m.metric);
    const sources: CustomDashboardDataSource[] = value.sources || [];
    return {
      title: (value.title || '').trim(),
      width: value.width,
      view_mode: value.view_mode,
      data_scope: {
        sources: sources
          .filter(s => s.device_type && s.scope_ids && s.scope_ids.length)
          .map(s => ({ kind: s.kind, device_type: s.device_type, scope_ids: s.scope_ids, device_ids: s.device_ids, status: s.status }))
      },
      widgets: value.widgets.map(w => this.toWidget(w, byKey)),
      table_columns: value.table_columns
        .filter(c => byKey[c.metric_key])
        .map(c => ({
          id: c.id,
          header: (c.header || '').trim(),
          format: c.format,
          display_style: c.display_style,
          searchable: c.searchable,
          sortable: c.sortable,
          exportable: c.exportable,
          hidden: c.hidden,
          metric: byKey[c.metric_key]
        }))
    };
  }

  generateId(prefix: string): string {
    return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  }

  // Widget form value -> the server's widget. Empty texts are left out; Count goes with Top / Bottom
  // N only; a threshold for a metric no longer in the widget is dropped; the rule's metric is
  // saved as its position in the widget's metrics (metric_index).
  // `any` is the reactive-form raw value boundary.
  private toWidget(value: any, byKey: { [key: string]: CustomDashboardMetric }): CustomDashboardWidget {
    const keys: string[] = (value.metric_keys || []).filter(k => byKey[k]);
    const widget: CustomDashboardWidget = {
      id: value.id,
      title: (value.title || '').trim() || undefined,
      tooltip: (value.tooltip || '').trim() || undefined,
      badge: (value.badge || '').trim() || undefined,
      width: value.width,
      chart_type: value.chart_type,
      variant: value.variant || undefined,
      metrics: keys.map(k => byKey[k])
    };
    if (value.sort_dir) {
      widget.sort_dir = value.sort_dir;
      widget.limit = Number(value.limit);
    }
    const thresholds: CustomDashboardThreshold[] = (value.thresholds || [])
      .filter(t => !t.metric_key || keys.includes(t.metric_key))
      .map(t => {
        const rule: CustomDashboardThreshold = { operator: t.operator, value: Number(t.value), color: t.color };
        if (t.metric_key) {
          rule.metric_index = keys.indexOf(t.metric_key);
        }
        return rule;
      });
    if (thresholds.length) {
      widget.thresholds = thresholds;
    }
    if (value.timerange) {
      widget.filter_overrides = { timerange: { mode: 'override', value: [value.timerange] } };
    }
    return widget;
  }

  private getWidgetTimeRange(widget: CustomDashboardWidget): string {
    const override = widget.filter_overrides && widget.filter_overrides.timerange;
    return override && override.mode === 'override' && override.value && override.value.length ? override.value[0] : '';
  }

  // Saved columns keep their settings; columns saved before these settings existed get the defaults.
  private getSavedColumnSettings(column: CustomDashboardTableColumn): CustomDashboardColumnSettings {
    return {
      header: column.header,
      format: column.format || CUSTOM_DASHBOARD_DEFAULT_COLUMN_FORMAT,
      display_style: column.display_style || CUSTOM_DASHBOARD_DEFAULT_COLUMN_STYLE,
      searchable: column.searchable !== false,
      sortable: column.sortable !== false,
      exportable: column.exportable !== false,
      hidden: !!column.hidden
    };
  }
}
