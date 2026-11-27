import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, EventEmitter, Input, OnDestroy, OnInit, Output, ViewChild } from '@angular/core';
import { AbstractControl, FormArray, FormGroup } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Observable, Subject } from 'rxjs';
import { debounceTime, finalize, takeUntil } from 'rxjs/operators';
import { AppNotificationService } from 'src/app/shared/app-notification/app-notification.service';
import { Notification } from 'src/app/shared/app-notification/notification.type';
import { AppSpinnerService } from 'src/app/shared/app-spinner/app-spinner.service';
import { AppUtilityService } from 'src/app/shared/app-utility/app-utility.service';
import { IMultiSelectSettings } from 'src/app/shared/multiselect-dropdown/types';
import { AppCustomDashboardDataScopeComponent } from '../app-custom-dashboard-data-scope/app-custom-dashboard-data-scope.component';
import {
  CustomDashboardChartStyleOption, CustomDashboardChartTypeOption, CustomDashboardColumnStyleOption, CUSTOM_DASHBOARD_CHART_TYPES,
  CUSTOM_DASHBOARD_COLUMN_FORMATS, CUSTOM_DASHBOARD_COLUMN_STYLES, CUSTOM_DASHBOARD_MAX_THRESHOLDS, CUSTOM_DASHBOARD_PANEL_WIDTHS,
  CUSTOM_DASHBOARD_THRESHOLD_COLORS, CUSTOM_DASHBOARD_THRESHOLD_OPERATORS, CUSTOM_DASHBOARD_TIMEFRAMES, CUSTOM_DASHBOARD_VIEW_MODES,
  CUSTOM_DASHBOARD_WIDGET_LIMIT_MAX, CUSTOM_DASHBOARD_WIDGET_RANKINGS, getCustomDashboardChartStyle, getCustomDashboardColumnStyleForFormat,
  getCustomDashboardErrorMessage
} from '../app-custom-dashboards.const';
import {
  CustomDashboard, CustomDashboardChartRecommendation, CustomDashboardChartRecommendations, CustomDashboardDataScopeChange,
  CustomDashboardDataSource, CustomDashboardMetric, CustomDashboardMetricOption, CustomDashboardPanel, CustomDashboardPanelConfiguration
} from '../app-custom-dashboards.type';
import { AppCustomDashboardPanelCrudService } from './app-custom-dashboard-panel-crud.service';

const PREVIEW_DEBOUNCE_MS = 600;

@Component({
  selector: 'app-custom-dashboard-panel-crud',
  templateUrl: './app-custom-dashboard-panel-crud.component.html',
  styleUrls: ['./app-custom-dashboard-panel-crud.component.scss'],
  providers: [AppCustomDashboardPanelCrudService]
})
export class AppCustomDashboardPanelCrudComponent implements OnInit, OnDestroy {
  @Input() dashboard: CustomDashboard;
  @Input() panel: CustomDashboardPanel;
  @Input() panelNumber: number = 1;
  @Output() saved = new EventEmitter<{ dashboard: CustomDashboard, panelId: string }>();
  private readonly ngUnsubscribe = new Subject<void>();
  private revalidateBound = false;
  panelId: string;

  panelForm: FormGroup;
  panelFormErrors: Record<string, string>;
  panelFormValidationMessages: any;
  submitted = false;
  // Panel-level rules that span the tabs (not single form controls).
  panelErrors: { metrics: string, columns: string, widgets: string } = { metrics: '', columns: '', widgets: '' };

  widths: number[] = CUSTOM_DASHBOARD_PANEL_WIDTHS;
  viewModes = CUSTOM_DASHBOARD_VIEW_MODES;
  previewPanel: CustomDashboardPanelConfiguration;

  activeTab: 'datascope' | 'table' | 'chart' = 'datascope';

  // Saved selection handed to the Data Scope tab once; it reports changes back.
  initialSources: CustomDashboardDataSource[] = [];
  initialMetrics: CustomDashboardMetricOption[] = [];
  dataScopeCount = 0;
  selectedMetrics: CustomDashboardMetricOption[] = [];

  // Table View: the columns in the table, in order, and the removed ones (Add Column).
  visibleColumns: FormGroup[] = [];
  removedColumns: FormGroup[] = [];
  columnFormats = CUSTOM_DASHBOARD_COLUMN_FORMATS;
  columnStyles = CUSTOM_DASHBOARD_COLUMN_STYLES;

  // Chart picker: the design's chart types and styles, their thumbnails (by style value), and per
  // widget id the server's answer on which chart types fit its metrics.
  chartTypes = CUSTOM_DASHBOARD_CHART_TYPES;
  chartThumbnails: { [styleValue: string]: SafeHtml } = {};
  chartRecommendations: { [widgetId: string]: CustomDashboardChartRecommendations } = {};
  private recommendationSignatures: { [widgetId: string]: string } = {};

  // Widget whose settings were last clicked / typed in (highlighted in the Live Panel Preview).
  activeWidgetId: string = null;

  widgetRankings = CUSTOM_DASHBOARD_WIDGET_RANKINGS;
  widgetLimitMax = CUSTOM_DASHBOARD_WIDGET_LIMIT_MAX;
  timeframes = CUSTOM_DASHBOARD_TIMEFRAMES;
  thresholdOperators = CUSTOM_DASHBOARD_THRESHOLD_OPERATORS;
  thresholdColors = CUSTOM_DASHBOARD_THRESHOLD_COLORS;
  maxThresholds = CUSTOM_DASHBOARD_MAX_THRESHOLDS;
  metricSelectOptions: { key: string, label: string }[] = [];
  metricSettings: IMultiSelectSettings = {
    isSimpleArray: false,
    lableToDisplay: 'label',
    keyToSelect: 'key',
    selectAsObject: false,
    enableSearch: true,
    checkedStyle: 'fontawesome',
    buttonClasses: 'btn btn-default btn-block btn-sm',
    dynamicTitleMaxItems: 1,
    displayAllSelectedText: true,
    showCheckAll: true,
    showUncheckAll: true,
    appendToBody: true
  };

  @ViewChild(AppCustomDashboardDataScopeComponent) dataScope: AppCustomDashboardDataScopeComponent;

  constructor(private svc: AppCustomDashboardPanelCrudService,
    private utilSvc: AppUtilityService,
    private spinnerSvc: AppSpinnerService,
    private notificationSvc: AppNotificationService,
    private sanitizer: DomSanitizer) { }

  ngOnInit(): void {
    this.panelId = this.panel ? this.panel.id : null;
    this.panelForm = this.svc.buildPanelForm(this.panel, this.panelNumber);
    this.panelFormErrors = this.svc.resetPanelFormErrors();
    this.panelFormValidationMessages = this.svc.panelFormValidationMessages;
    this.initialSources = this.panelForm.get('sources').value;
    this.selectedMetrics = this.svc.getMetricsFromPanel(this.panel).map(m => this.svc.toMetricOptionFromMetric(m));
    this.initialMetrics = [...this.selectedMetrics];
    this.dataScopeCount = this.selectedMetrics.length;
    this.buildChartThumbnails();
    this.updateMetricSelectOptions();
    this.refreshColumnLists();
    this.refreshPreview();
    this.loadChartRecommendations();
    this.panelForm.valueChanges.pipe(debounceTime(PREVIEW_DEBOUNCE_MS), takeUntil(this.ngUnsubscribe)).subscribe(() => {
      this.refreshPreview();
      this.loadChartRecommendations();
    });
  }

  ngOnDestroy(): void {
    this.spinnerSvc.stop('main');
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  get tableColumns(): FormArray {
    return this.panelForm.get('table_columns') as FormArray;
  }

  get widgets(): FormArray {
    return this.panelForm.get('widgets') as FormArray;
  }

  // Only real edits block leaving the step; an untouched new panel is simply dropped.
  isDirty(): boolean {
    return this.panelForm.dirty;
  }

  isNew(): boolean {
    return !this.panelId;
  }

  hasTabError(tab: 'datascope' | 'table' | 'chart'): boolean {
    if (!this.submitted) {
      return false;
    }
    switch (tab) {
      case 'datascope': return !!this.panelErrors.metrics;
      case 'table': return !!this.panelErrors.columns || this.tableColumns.invalid;
      default: return !!this.panelErrors.widgets || this.widgets.invalid;
    }
  }

  setWidth(width: number): void {
    this.panelForm.get('width').setValue(width);
    this.panelForm.markAsDirty();
  }

  setViewMode(mode: string): void {
    this.panelForm.get('view_mode').setValue(mode);
    this.panelForm.markAsDirty();
  }

  setTab(tab: 'datascope' | 'table' | 'chart'): void {
    this.activeTab = tab;
  }

  // ---------- Data Scope ----------

  // The Data Scope tab resolved a new selection: keep the sources, the table columns and
  // the widget metrics in step with it.
  onScopeChange(event: CustomDashboardDataScopeChange): void {
    const previous = this.selectedMetrics;
    this.selectedMetrics = event.metrics;
    this.dataScopeCount = event.selectedCount;
    this.syncColumnsAndWidgets(previous);
    this.updateMetricSelectOptions();
    this.panelForm.get('sources').setValue(event.sources);
    if (event.userChange) {
      this.panelForm.markAsDirty();
    }
  }

  getMetricLabel(option: CustomDashboardMetricOption): string {
    return this.svc.getMetricLabel(option);
  }

  // ---------- Table / Chart ----------

  getColumnMetricLabel(metricKey: string): string {
    const option = this.selectedMetrics.find(m => m.key === metricKey);
    return option ? this.getMetricLabel(option) : metricKey;
  }

  // Removing a column takes it out of the table only; its metric stays selected in Data Scope
  // (saved as hidden), and Add Column brings it back.
  removeColumn(column: FormGroup): void {
    column.get('hidden').setValue(true);
    this.panelForm.markAsDirty();
    this.refreshColumnLists();
  }

  restoreColumn(column: FormGroup): void {
    column.get('hidden').setValue(false);
    this.panelForm.markAsDirty();
    this.refreshColumnLists();
  }

  // Drag and drop works on the columns in the table; removed columns keep their place in the
  // saved list, so the moved column goes to the position of the column it was dropped on.
  onColumnDrop(event: CdkDragDrop<FormGroup[]>): void {
    if (event.previousIndex === event.currentIndex) {
      return;
    }
    const from = this.tableColumns.controls.indexOf(this.visibleColumns[event.previousIndex]);
    const to = this.tableColumns.controls.indexOf(this.visibleColumns[event.currentIndex]);
    const control = this.tableColumns.at(from);
    this.tableColumns.removeAt(from);
    this.tableColumns.insert(to, control);
    this.panelForm.markAsDirty();
    this.refreshColumnLists();
  }

  // As in the design, a new Value Format also picks its best-fit Display Style. The selected
  // value comes from the event, so it does not depend on the form control updating first.
  onColumnFormatChange(column: FormGroup, format: string): void {
    column.get('display_style').setValue(getCustomDashboardColumnStyleForFormat(format));
  }

  setColumnStyle(column: FormGroup, style: string): void {
    column.get('display_style').setValue(style);
    this.panelForm.markAsDirty();
  }

  getColumnStyle(column: FormGroup): CustomDashboardColumnStyleOption {
    return this.columnStyles.find(s => s.value === column.get('display_style').value) || this.columnStyles[0];
  }

  // The picker type of a widget comes from its saved style (several types save the same chart_type).
  getWidgetChartType(widget: AbstractControl): CustomDashboardChartTypeOption {
    const chart = getCustomDashboardChartStyle(widget.get('chart_type').value, widget.get('variant').value);
    return chart ? chart.type : null;
  }

  // Picking a type selects its first style (as in the design); the type already selected keeps its
  // style. Top / Bottom also turns on Top N when the widget shows all devices.
  pickChartType(widget: AbstractControl, type: CustomDashboardChartTypeOption): void {
    const current = this.getWidgetChartType(widget);
    if (this.getChartTypeBlock(widget, type) || (current && current.value === type.value)) {
      return;
    }
    this.setWidgetChartStyle(widget, type.styles[0]);
    if (type.sortDir && !widget.get('sort_dir').value) {
      widget.get('sort_dir').setValue(type.sortDir);
      this.onWidgetRankingChange(widget, type.sortDir);
    }
  }

  pickChartStyle(widget: AbstractControl, style: CustomDashboardChartStyleOption): void {
    this.setWidgetChartStyle(widget, style);
  }

  // The server's reason when a chart type does not fit the widget's metrics ('' = it fits, or the
  // check has not answered).
  getChartTypeBlock(widget: AbstractControl, type: CustomDashboardChartTypeOption): string {
    const recommendation = this.getChartRecommendation(widget, type.styles[0].chartType);
    return recommendation && !recommendation.compatible ? (recommendation.reason || 'Not available for the selected metrics.') : '';
  }

  getChartTypeTooltip(widget: AbstractControl, type: CustomDashboardChartTypeOption): string {
    const block = this.getChartTypeBlock(widget, type);
    return block ? `${type.label}: ${block}` : type.label;
  }

  // The server's note on the selected chart type: why it does not fit, or e.g. that some metrics
  // are non-numeric and show latest values only.
  getChartFitNote(widget: AbstractControl): string {
    const recommendation = this.getChartRecommendation(widget, widget.get('chart_type').value);
    return recommendation ? (recommendation.reason || (recommendation.compatible ? '' : 'Not available for the selected metrics.')) : '';
  }

  setActiveWidget(widget: AbstractControl): void {
    this.activeWidgetId = widget.get('id').value;
  }

  // The widget being edited; the first widget until another one is clicked (as in the design).
  getActiveWidgetId(): string {
    const ids: string[] = this.widgets.controls.map(w => w.get('id').value);
    return ids.includes(this.activeWidgetId) ? this.activeWidgetId : (ids[0] || null);
  }

  // A second or later widget starts at half the panel width.
  addWidget(): void {
    this.widgets.push(this.svc.buildWidgetForm(this.svc.generateId('w'), this.selectedMetrics.length ? [this.selectedMetrics[0].key] : [],
      null, this.widgets.length ? 50 : 100));
    this.panelForm.markAsDirty();
  }

  removeWidget(index: number): void {
    this.widgets.removeAt(index);
    this.panelForm.markAsDirty();
  }

  setWidgetWidth(widget: AbstractControl, width: number): void {
    widget.get('width').setValue(width);
    this.panelForm.markAsDirty();
  }

  // Count (N) only applies to Top / Bottom N, so it is disabled (and not validated) for all devices.
  // The selected value comes from the event, so it does not depend on the control updating first.
  onWidgetRankingChange(widget: AbstractControl, sortDir: string): void {
    const limit = widget.get('limit');
    if (sortDir) {
      limit.enable();
    } else {
      limit.disable();
    }
  }

  getWidgetThresholds(widget: AbstractControl): FormArray {
    return widget.get('thresholds') as FormArray;
  }

  addThreshold(widget: AbstractControl): void {
    const thresholds = this.getWidgetThresholds(widget);
    if (thresholds.length >= this.maxThresholds) {
      return;
    }
    thresholds.push(this.svc.buildThresholdForm());
    this.panelForm.markAsDirty();
  }

  removeThreshold(widget: AbstractControl, index: number): void {
    this.getWidgetThresholds(widget).removeAt(index);
    this.panelForm.markAsDirty();
  }

  // "Applies to" choices of a threshold rule: the widget's own metrics.
  getWidgetMetricOptions(widget: AbstractControl): { key: string, label: string }[] {
    const keys: string[] = widget.get('metric_keys').value || [];
    return this.metricSelectOptions.filter(o => keys.includes(o.key));
  }

  getThresholdHex(color: string): string {
    const option = this.thresholdColors.find(c => c.value === color);
    return option ? option.hex : color;
  }

  savePanel(): void {
    this.submitted = true;
    const panelRulesValid = this.validatePanelRules();
    if (this.panelForm.invalid || !panelRulesValid) {
      this.panelFormErrors = this.utilSvc.validateForm(this.panelForm, this.panelFormValidationMessages, this.panelFormErrors);
      this.bindRevalidationOnChanges();
      this.openFirstTabWithError();
      this.notificationSvc.error(new Notification('Please fix the highlighted fields before saving the panel.'));
      return;
    }
    const configuration = this.svc.toPanelConfiguration(this.panelForm.getRawValue(), this.selectedMetrics);
    const knownIds: string[] = (this.dashboard.definition && this.dashboard.definition.panels ? this.dashboard.definition.panels : []).map(p => p.id);
    const request$: Observable<CustomDashboard> = this.panelId
      ? this.svc.editPanel(this.dashboard.uuid, this.dashboard.version, this.panelId, configuration)
      : this.svc.addPanel(this.dashboard.uuid, this.dashboard.version, configuration);
    this.spinnerSvc.start('main');
    request$.pipe(takeUntil(this.ngUnsubscribe), finalize(() => this.spinnerSvc.stop('main')))
      .subscribe((res: CustomDashboard) => {
        if (!this.panelId) {
          // The add response carries every panel; the new one is the id we did not have before.
          const added = (res.definition && res.definition.panels ? res.definition.panels : []).find(p => !knownIds.includes(p.id));
          this.panelId = added ? added.id : null;
        }
        this.panelForm.markAsPristine();
        this.submitted = false;
        this.panelErrors = { metrics: '', columns: '', widgets: '' };
        this.notificationSvc.success(new Notification('Panel saved successfully.'));
        this.saved.emit({ dashboard: res, panelId: this.panelId });
      }, (err: HttpErrorResponse) => {
        const reason = getCustomDashboardErrorMessage(err.error);
        this.notificationSvc.error(new Notification(reason ? `Failed to save panel: ${reason}` : 'Failed to save panel. Please try again.'));
      });
  }

  trackByIndex(index: number): number {
    return index;
  }

  trackByColumn(_index: number, column: FormGroup): string {
    return column.get('id').value;
  }

  trackByValue(_index: number, option: { value: string }): string {
    return option.value;
  }

  // ---------- private helpers ----------

  // The design's thumbnails are fixed SVG markup from the constants (no user input), so they are
  // marked safe once here; Angular would otherwise strip the SVG from [innerHTML].
  private buildChartThumbnails(): void {
    this.chartTypes.forEach(t => t.styles.forEach(s => this.chartThumbnails[s.value] = this.sanitizer.bypassSecurityTrustHtml(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 70" width="44" height="30">${s.svg}</svg>`)));
  }

  private setWidgetChartStyle(widget: AbstractControl, style: CustomDashboardChartStyleOption): void {
    widget.get('chart_type').setValue(style.chartType);
    widget.get('variant').setValue(style.value);
    this.panelForm.markAsDirty();
  }

  private getChartRecommendation(widget: AbstractControl, chartType: string): CustomDashboardChartRecommendation {
    const recommendations = this.chartRecommendations[widget.get('id').value];
    return recommendations && recommendations.results ? recommendations.results.find(r => r.chart_type === chartType) : null;
  }

  // Asks chart-recommendations again only for widgets whose metrics changed. A late answer for
  // metrics the widget no longer has is ignored. When the check fails (e.g. metrics the server does
  // not support yet) every chart type stays available.
  private loadChartRecommendations(): void {
    const byKey: { [key: string]: CustomDashboardMetric } = {};
    this.selectedMetrics.forEach(m => byKey[m.key] = m.metric);
    this.widgets.controls.forEach(w => {
      const id: string = w.get('id').value;
      const metrics: CustomDashboardMetric[] = (w.get('metric_keys').value || []).map(k => byKey[k]).filter(m => m);
      const signature = JSON.stringify(metrics);
      if (this.recommendationSignatures[id] === signature) {
        return;
      }
      this.recommendationSignatures[id] = signature;
      delete this.chartRecommendations[id];
      if (!metrics.length) {
        return;
      }
      this.svc.getChartRecommendations(metrics).pipe(takeUntil(this.ngUnsubscribe))
        .subscribe((res: CustomDashboardChartRecommendations) => {
          if (this.recommendationSignatures[id] === signature) {
            this.chartRecommendations[id] = res;
          }
        }, () => {
          if (this.recommendationSignatures[id] === signature) {
            delete this.chartRecommendations[id];
          }
        });
    });
  }

  // Table columns follow the selected metrics (one column each). A metric whose
  // aggregation changed gets a new key; its column and widget slots move to that key.
  // Widgets also pick up a metric for newly selected devices when they already show that
  // metric for other devices. The first selection creates a default widget.
  private syncColumnsAndWidgets(previous: CustomDashboardMetricOption[]): void {
    const keys = this.selectedMetrics.map(m => m.key);
    const previousKeys = previous.map(m => m.key);
    const added = this.selectedMetrics.filter(m => !previousKeys.includes(m.key));
    const remap = (key: string): string => {
      if (keys.includes(key)) {
        return key;
      }
      const old = previous.find(m => m.key === key);
      const match = old ? added.find(m => this.svc.getMetricIdentity(m.metric) === this.svc.getMetricIdentity(old.metric)) : null;
      return match ? match.key : key;
    };

    this.tableColumns.controls.forEach(c => {
      const key: string = c.get('metric_key').value;
      if (remap(key) !== key) {
        c.get('metric_key').setValue(remap(key));
      }
    });
    for (let i = this.tableColumns.length - 1; i >= 0; i--) {
      if (!keys.includes(this.tableColumns.at(i).get('metric_key').value)) {
        this.tableColumns.removeAt(i);
      }
    }
    const columnKeys: string[] = this.tableColumns.controls.map(c => c.get('metric_key').value);
    this.selectedMetrics.filter(m => !columnKeys.includes(m.key)).forEach(m =>
      this.tableColumns.push(this.svc.buildColumnForm(this.svc.generateId('col'), m.key, this.svc.getDefaultColumnSettings(m))));
    this.refreshColumnLists();

    this.widgets.controls.forEach(w => {
      const current: string[] = w.get('metric_keys').value || [];
      const widgetKeys = current.map(k => remap(k)).filter(k => keys.includes(k));
      const groups = widgetKeys.map(k => this.selectedMetrics.find(m => m.key === k)).filter(m => m && m.groupKey).map(m => m.groupKey);
      added.filter(m => m.groupKey && groups.includes(m.groupKey) && !widgetKeys.includes(m.key)).forEach(m => widgetKeys.push(m.key));
      if (widgetKeys.join() !== current.join()) {
        w.get('metric_keys').setValue(widgetKeys);
      }
    });
    if (!this.widgets.length && this.selectedMetrics.length) {
      const first = this.selectedMetrics[0];
      const widgetKeys = first.groupKey ? this.selectedMetrics.filter(m => m.groupKey === first.groupKey).map(m => m.key) : [first.key];
      this.widgets.push(this.svc.buildWidgetForm(this.svc.generateId('w'), widgetKeys));
    }
  }

  private refreshColumnLists(): void {
    const columns = this.tableColumns.controls as FormGroup[];
    this.visibleColumns = columns.filter(c => !c.get('hidden').value);
    this.removedColumns = columns.filter(c => c.get('hidden').value);
  }

  private updateMetricSelectOptions(): void {
    this.metricSelectOptions = this.selectedMetrics.map(m => ({ key: m.key, label: this.getMetricLabel(m) }));
  }

  private refreshPreview(): void {
    this.previewPanel = this.svc.toPanelConfiguration(this.panelForm.getRawValue(), this.selectedMetrics);
  }

  // A panel needs data, and something to show it with for each view it uses.
  private validatePanelRules(): boolean {
    const viewMode: string = this.panelForm.get('view_mode').value;
    this.panelErrors = { metrics: '', columns: '', widgets: '' };
    this.panelErrors.metrics = this.dataScope
      ? this.dataScope.getValidationError()
      : (this.selectedMetrics.length ? '' : 'Select at least one metric for this panel.');
    if (viewMode !== 'chart' && !this.tableColumns.controls.some(c => !c.get('hidden').value)) {
      this.panelErrors.columns = 'Table View needs at least one column. Use Add Column to bring one back.';
    }
    if (viewMode !== 'table' && !this.widgets.length) {
      this.panelErrors.widgets = 'Chart View needs at least one widget.';
    }
    // A chart type the server says does not fit the widget's metrics would be rejected on save.
    if (viewMode !== 'table' && !this.panelErrors.widgets) {
      const index = this.widgets.controls.findIndex(w => {
        const type = this.getWidgetChartType(w);
        return type && this.getChartTypeBlock(w, type);
      });
      if (index >= 0) {
        const widget = this.widgets.at(index);
        this.panelErrors.widgets = `Widget ${index + 1}: ${this.getChartTypeBlock(widget, this.getWidgetChartType(widget))}`;
      }
    }
    return !this.panelErrors.metrics && !this.panelErrors.columns && !this.panelErrors.widgets;
  }

  private openFirstTabWithError(): void {
    const tabs: ('datascope' | 'table' | 'chart')[] = ['datascope', 'table', 'chart'];
    const tab = tabs.find(t => this.hasTabError(t));
    if (tab) {
      this.activeTab = tab;
    }
  }

  private bindRevalidationOnChanges(): void {
    if (this.revalidateBound) {
      return;
    }
    this.revalidateBound = true;
    this.panelForm.valueChanges.pipe(takeUntil(this.ngUnsubscribe)).subscribe(() => {
      this.panelFormErrors = this.utilSvc.validateForm(this.panelForm, this.panelFormValidationMessages, this.panelFormErrors);
      this.validatePanelRules();
    });
  }
}
