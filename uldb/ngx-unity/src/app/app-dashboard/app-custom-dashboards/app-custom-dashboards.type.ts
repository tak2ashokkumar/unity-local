// Shapes follow the server contract for /customer/persona/analytics-dashboards/.
// Responses on review/publish also carry a `superset` object; the UI does not use it.

import { UnityUserApplicableModulePermission } from 'src/app/shared/SharedEntityTypes/loggedin-user.type';

export interface CustomDashboard {
  uuid: string;
  name: string;
  description: string;
  categories: string[];
  roles: number[];
  specific_users: number[];
  refresh: boolean;
  refresh_interval_in_sec: number;
  timeframe: string;
  status: string;
  version: number;
  created_at: string;
  updated_at: string;
  definition: CustomDashboardDefinition;
  // Per-dashboard permissions, as other UnityOne dashboard lists send them. Not sent by the
  // server yet; missing / empty = the user's own Dashboard permissions apply.
  applicable_module_permissions?: UnityUserApplicableModulePermission[];
}

export interface CustomDashboardDefinition {
  panels?: CustomDashboardPanel[];
  global_filters?: CustomDashboardGlobalFilter[];
}

// Body for POST (create). PATCH sends the same fields plus expected_version.
export interface CustomDashboardBasics {
  name: string;
  description: string;
  categories: string[];
  roles: number[];
  specific_users: number[];
  refresh: boolean;
  refresh_interval_in_sec?: number;
  timeframe?: string;
}

export interface CustomDashboardBasicsUpdate extends CustomDashboardBasics {
  expected_version: number;
}

// One entry of the 400 body returned by POST {uuid}/publish/ ({ errors: [...] }).
export interface CustomDashboardPublishError {
  field: string;
  panel_id?: string;
  widget_id?: string;
  message: string;
}

// ---------- Smart Panels ----------

export interface CustomDashboardPanel extends CustomDashboardPanelConfiguration {
  id: string;
}

export interface CustomDashboardPanelConfiguration {
  title: string;
  width?: number;
  view_mode?: string;
  data_scope?: CustomDashboardDataScope;
  widgets?: CustomDashboardWidget[];
  table_columns?: CustomDashboardTableColumn[];
  filter_overrides?: { [key: string]: CustomDashboardFilterOverride };
}

export interface CustomDashboardDataScope {
  sources: CustomDashboardDataSource[];
}

export interface CustomDashboardDataSource {
  kind: string;
  device_type: string;
  scope_ids: string[];
  device_ids: string[];
  status: string;
}

// A chart widget of a panel. The settings are the server's widget fields (panels.py WIDGET_FIELDS).
export interface CustomDashboardWidget {
  id: string;
  title?: string;
  tooltip?: string;
  badge?: string;
  // 25 | 50 | 75 | 100 (% of the panel).
  width?: number;
  chart_type?: string;
  variant?: string;
  metrics?: CustomDashboardMetric[];
  // Top N = 'desc', Bottom N = 'asc', with limit = N; not set = all devices.
  sort_dir?: string;
  limit?: number;
  thresholds?: CustomDashboardThreshold[];
  // filter_overrides.timerange = the widget's own Time Range.
  filter_overrides?: { [key: string]: CustomDashboardFilterOverride };
}

// Color threshold rule. metric_index = position in the widget's metrics; not set = every metric.
// color = a CUSTOM_DASHBOARD_THRESHOLD_COLORS value or '#rrggbb'.
export interface CustomDashboardThreshold {
  metric_index?: number;
  operator: string;
  value: number;
  color: string;
}

// A Table View column. Order in table_columns = column order. A removed column is kept with
// hidden: true, so its metric stays in the panel's Data Scope (the story: removing a column does
// not remove its source metric). format / display_style values: CUSTOM_DASHBOARD_COLUMN_FORMATS /
// CUSTOM_DASHBOARD_COLUMN_STYLES.
export interface CustomDashboardTableColumn {
  id: string;
  header: string;
  sortable: boolean;
  hidden?: boolean;
  format?: string;
  display_style?: string;
  searchable?: boolean;
  exportable?: boolean;
  metric: CustomDashboardMetric;
}

// Editable settings of one Table View column.
export interface CustomDashboardColumnSettings {
  header: string;
  format: string;
  display_style: string;
  searchable: boolean;
  sortable: boolean;
  exportable: boolean;
  hidden: boolean;
}

export interface CustomDashboardMetric {
  device_type: string;
  device_id: string;
  item_id: number;
  aggregation: string;
  monitoring: CustomDashboardMetricMonitoring;
}

export interface CustomDashboardMetricMonitoring {
  instance_id: string;
  host_id: number;
}

export interface CustomDashboardFilterOverride {
  mode: string;
  value?: string[];
}

export interface CustomDashboardPanelOperation {
  expected_version: number;
  operation: string;
  configuration: CustomDashboardPanelConfiguration | { panel_ids: string[] } | {};
  panel_id?: string;
}

// ---------- Global Filters ----------

export interface CustomDashboardGlobalFilter {
  key: string;
  enabled: boolean;
  multi: boolean;
  scope_mode: string;
  targets?: string[];
  default_values: string[];
}

export interface CustomDashboardFilterOption {
  id: string;
  name: string;
}

export interface CustomDashboardFilterOptionGroup {
  key: string;
  available: boolean;
  reason: string;
  options: CustomDashboardFilterOption[];
}

export interface CustomDashboardFilterOptionsResponse {
  results: CustomDashboardFilterOptionGroup[];
}

// One application of GET /apm/monitoring/parent_app_list/ (Application filter values).
export interface CustomDashboardApmApplication {
  id: number;
  name: string;
  customer: number;
  throughput: string;
  latency: string;
  status_code: string;
}

// One service of GET /apm/monitoring/applist/?app_id= (Service filter values).
export interface CustomDashboardApmService {
  id: number;
  name: string;
  uuid: string;
  hostname: string;
  latency: string;
  throughput: string;
  device_id: number;
  content_type: number;
  parent_app: number;
  customer: number;
  type_of_app: string;
  parent_app_availability: string;
  parent_app_status_code: string;
}

// The APM applications with the services of each. services is null when no services call
// succeeded.
export interface CustomDashboardApmOptions {
  applications: CustomDashboardApmApplication[];
  services: CustomDashboardApmService[];
}

// ---------- Dashboard view ----------

// One filter dropdown of the dashboard view: at the top (Whole dashboard) or on a panel
// (Specific panels, overriding the top one).
export interface CustomDashboardViewFilter {
  key: string;
  label: string;
  multi: boolean;
  options: CustomDashboardFilterOption[];
  defaultValues: string[];
}

export interface CustomDashboardFilterScopeSummary {
  primaryLabel: string;
  remainingLabels: string[];
}

// ---------- Metadata: Data Scope ----------

export interface CustomDashboardScopeRef {
  kind: string;
  id: string;
  name: string;
}

export interface CustomDashboardScope extends CustomDashboardScopeRef {
  parent: CustomDashboardScopeRef;
  provider: { id: string, name: string, source: string };
  available: boolean;
  device_catalog_available: boolean;
  device_catalog_reason: string;
}

export interface CustomDashboardScopesResponse {
  count: number;
  next: string;
  previous: string;
  results: CustomDashboardScope[];
  unsupported_integrations: string[];
}

export interface CustomDashboardDeviceType {
  device_type: string;
  inventory_device_type: string;
  category: string;
  available: boolean;
  reason: string;
  status: { available: boolean, source: string, values: string[], health_checked: boolean };
  // UI only: display name of a Public Cloud resource type (not in the metadata API).
  label?: string;
}

export interface CustomDashboardDeviceTypesResponse {
  results: CustomDashboardDeviceType[];
  unsupported_integrations: string[];
  other_categories_available: boolean;
}

export interface CustomDashboardDevice {
  device_type: string;
  device_id: string;
  name: string;
  category: string;
  status: string;
  status_source: string;
  monitoring_health: string;
  inventory_state: string;
  scope: CustomDashboardScopeRef;
  selected?: boolean;
}

export interface CustomDashboardItem {
  device_type: string;
  device_id: string;
  item_id: number;
  name: string;
  key: string;
  unit: string;
  value_type: number;
  enabled: boolean;
  supported: boolean;
  selectable: boolean;
  aggregations: string[];
  data_available: boolean;
  monitoring: CustomDashboardMetricMonitoring;
  // The latest value Zabbix holds for the item and when it arrived (unix seconds); null when there
  // is none. Public Cloud items do not carry them.
  last_value?: number | string;
  last_clock?: number;
  // Metric details the server does not send yet (DCIM-1886): polling interval (Zabbix item
  // `delay`, e.g. "1m"), description and metric category. Shown as soon as they are sent.
  delay?: string;
  description?: string;
  category?: string;
}

// Sample Value of a Data Scope metric: the newest last value among its devices.
export interface CustomDashboardMetricSample {
  value: string;
  deviceId: string;
  time: string;
}

// Selected metric plus the labels the builder shows for it (labels are not saved).
// groupKey links the metric to the Data Scope metric it was expanded from.
export interface CustomDashboardMetricOption {
  key: string;
  metric: CustomDashboardMetric;
  deviceName: string;
  itemName: string;
  unit: string;
  aggregations: string[];
  groupKey?: string;
}

export interface CustomDashboardListResponse<T> {
  count: number;
  next: string;
  previous: string;
  results: T[];
  // metadata/items only: devices dropped from the multi-device lookup.
  skipped_devices?: CustomDashboardSkippedDevice[];
}

// A selected device the items API could not serve. `reason` is
// 'not_monitored' (no Zabbix mapping) or 'monitoring_unavailable'
// (e.g. a stale host id; the device is skipped, not a request failure).
export interface CustomDashboardSkippedDevice {
  device_type: string;
  device_id: string;
  reason: string;
}

// ---------- Existing Public Cloud APIs (/customer/managed/<provider>/...) ----------

// accounts/?page_size=0 (fields used by the Data Scope only).
export interface CustomDashboardPublicCloudAccount {
  uuid: string;
  name: string;
}

// accounts/resource_count_by_type/ (Oracle sends display_name, the others displayname).
export interface CustomDashboardPublicCloudResourceType {
  id: number;
  name: string;
  service?: string;
  displayname?: string;
  display_name?: string;
  resource_count: number;
}

// resources/?resource_type=<id>&account_uuid=<uuid> (fields used by the Data Scope only).
export interface CustomDashboardPublicCloudResource {
  uuid: string;
  name: string;
  region?: string;
  resource_type: string;
  account_uuid: string;
  account_name?: string;
  monitoring?: { configured: boolean, enabled: boolean };
}

// resources/<uuid>/monitoring/items/ (Zabbix items of the resource); value_type is
// 'float' | 'int' | 'str' (checked on Alpha).
export interface CustomDashboardPublicCloudItem {
  item_id: number | string;
  name: string;
  key: string;
  value_type: string;
}

// Every page of a paginated metadata list, read up to a page limit.
export interface CustomDashboardPagedResults<T> {
  results: T[];
  count: number;
  truncated: boolean;
  // Union of `skipped_devices` across the pages read (items API only).
  skippedDevices?: CustomDashboardSkippedDevice[];
}

// ---------- Data Scope builder view models (never sent to the server) ----------

// One provider group of the Data Source tree (Private Cloud: VMware, Nutanix, ...;
// Public Cloud: AWS, Azure, GCP, Oracle Cloud). Data Center scopes sit in a single group
// without a label.
export interface CustomDashboardScopeGroup {
  label: string;
  scopes: CustomDashboardScope[];
}

// One top-level node of the Data Source tree (Data Center / Private Cloud / Public Cloud).
export interface CustomDashboardSourceNode {
  kind: string;
  label: string;
  expanded: boolean;
  loading: boolean;
  groups: CustomDashboardScopeGroup[];
}

// A device type offered by at least one selected scope of a source kind.
export interface CustomDashboardDeviceTypeOption {
  key: string;
  kind: string;
  device_type: string;
  label: string;
  category: string;
  available: boolean;
  reason: string;
}

export interface CustomDashboardSelectedDeviceType {
  kind: string;
  device_type: string;
}

export interface CustomDashboardSelectedDevice {
  kind: string;
  device_type: string;
  device_id: string;
}

// The same monitoring item (device type + item key) across the selected devices.
// Moving it to Selected adds it for every selected device that reports it.
export interface CustomDashboardMetricGroup {
  key: string;
  device_type: string;
  itemKey: string;
  name: string;
  unit: string;
  value_type: number;
  aggregations: string[];
  dataAvailable: boolean;
  items: CustomDashboardItem[];
}

export interface CustomDashboardSelectedMetricGroup {
  key: string;
  device_type: string;
  name: string;
  unit: string;
  aggregation: string;
  aggregations: string[];
}

export interface CustomDashboardMetricCategory {
  device_type: string;
  label: string;
  count: number;
}

// Emitted by the Data Scope tab whenever its sources or resolved metrics change.
export interface CustomDashboardDataScopeChange {
  sources: CustomDashboardDataSource[];
  metrics: CustomDashboardMetricOption[];
  selectedCount: number;
  userChange: boolean;
}

// ---------- Metadata: Table / Chart data ----------

export interface CustomDashboardAppliedFilters {
  applied: { [key: string]: string[] };
  // Descriptive-only filters the server accepted but did not filter on
  // (environment, businessunit, costcenter, application, service).
  informational?: { [key: string]: string[] };
  removed: number;
  timeframe: string;
}

export interface CustomDashboardChartPoint {
  clock: number;
  value: number;
}

// The monitoring item a chart series / value belongs to (`item` in chart-data).
export interface CustomDashboardChartItem {
  item_id: number;
  name: string;
  key: string;
  unit: string;
  value_type: number;
  aggregation: string;
  device_type: string;
  device_id: string;
  monitoring: CustomDashboardMetricMonitoring;
}

// Shapes as the server sends them (checked on Alpha): the item details are nested in `item`;
// line / area / bar values are in `points` (empty for items with no numeric data).
export interface CustomDashboardChartSeries {
  name: string;
  item: CustomDashboardChartItem;
  points: CustomDashboardChartPoint[];
}

export interface CustomDashboardChartValue {
  name: string;
  unit: string;
  aggregation: string;
  value: number;
  item: CustomDashboardChartItem;
}

// metadata/chart-recommendations: whether each chart_type fits the given metrics; `reason` says
// why not, or is a note when it fits (e.g. some metrics are non-numeric).
export interface CustomDashboardChartRecommendation {
  chart_type: string;
  data_mode: string;
  variants: string[];
  compatible: boolean;
  reason: string;
}

export interface CustomDashboardChartRecommendations {
  results: CustomDashboardChartRecommendation[];
  numeric_metrics: number;
  total_metrics: number;
}

// line / area / bar return `series`; pie / treemap / single return `data`.
export interface CustomDashboardChartData {
  chart_type: string;
  variant: string;
  timeframe: string;
  points: number;
  bucket_seconds?: number;
  series?: CustomDashboardChartSeries[];
  data?: CustomDashboardChartValue[];
  filters?: CustomDashboardAppliedFilters;
  // 'no_matching_metrics' when filters removed every metric before querying.
  empty_reason?: string;
}

// table-data echoes format / display_style / searchable / exportable with their defaults (it does
// not accept them in the request yet); the UI takes them from the saved panel instead.
export interface CustomDashboardTableDataColumn {
  id: string;
  header: string;
  sortable: boolean;
  hidden: boolean;
  format?: string;
  display_style?: string;
  searchable?: boolean;
  exportable?: boolean;
  item_name: string;
  item_key: string;
  unit: string;
  aggregation: string;
  device_type: string;
  device_id: string;
  numeric: boolean;
}

// Each row is [clock, value of column 1, value of column 2, ...].
export interface CustomDashboardTableData {
  timeframe: string;
  points: number;
  bucket_seconds: number;
  columns: CustomDashboardTableDataColumn[];
  rows: number[][];
  filters?: CustomDashboardAppliedFilters;
  // 'no_matching_metrics' when filters removed every metric before querying.
  empty_reason?: string;
}
