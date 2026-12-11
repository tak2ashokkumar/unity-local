import { UnityUserApplicableModulePermission } from 'src/app/shared/SharedEntityTypes/loggedin-user.type';
import { UnityModules } from 'src/app/shared/unity-rbac-permissions/unity-modules';
import { CustomDashboardMetric } from './app-custom-dashboards.type';

// Panel width (%) -> Bootstrap column; used by the Review step and the dashboard view.
export function getCustomDashboardPanelColumnClass(width: number): string {
  switch (width) {
    case 75: return 'col-lg-9';
    case 50: return 'col-lg-6';
    case 25: return 'col-lg-3';
    default: return 'col-12';
  }
}

// A widget's share of the dashboard width is Panel Width x Widget Width (the Widget Width is a
// share of its panel). At or below this share (%) the widget is drawn compact on the View page and
// the Review & Publish step: e.g. 100% x 25%, 75% x 50%, 50% x 50%, 25% x 100% and narrower.
export const CUSTOM_DASHBOARD_COMPACT_WIDGET_WIDTH = 37.5;

// Dashboard view: up to this many global filters sit in the title bar (as in the default
// dashboards); more get their own filter bar under it.
export const CUSTOM_DASHBOARD_VIEW_INLINE_FILTERS = 3;

// Auto Refresh intervals, from the My Dashboards design (INTERVALS in MyDashboards.html); they are
// also the values the server accepts. Same shape as the app's shared refreshIntervals, which
// other dashboards keep using (5 - 30 minutes).
export const CUSTOM_DASHBOARD_REFRESH_INTERVALS: Array<{ value: string, label: string, valueInSecs: number }> = [
  { value: '1m', label: '1 minute', valueInSecs: 60 },
  { value: '5m', label: '5 minutes', valueInSecs: 300 },
  { value: '10m', label: '10 minutes', valueInSecs: 600 },
  { value: '15m', label: '15 minutes', valueInSecs: 900 },
  { value: '30m', label: '30 minutes', valueInSecs: 1800 },
  { value: '60m', label: '60 minutes', valueInSecs: 3600 },
];

// Auto refresh label; used by the dashboards list and the dashboard view.
export function getCustomDashboardRefreshLabel(refresh: boolean, seconds: number): string {
  if (!refresh || !seconds) {
    return 'Disabled';
  }
  const interval = CUSTOM_DASHBOARD_REFRESH_INTERVALS.find(r => r.valueInSecs === seconds);
  return interval ? interval.label : `${seconds} seconds`;
}

// Stable identity of a metric selection; used by the panel editor and the panel preview.
export function getCustomDashboardMetricKey(metric: CustomDashboardMetric): string {
  return `${metric.device_type}|${metric.device_id}|${metric.item_id}|${metric.aggregation}`;
}

// Dashboard permissions that apply to one dashboard, by the same rule as the accessControl
// directive: the dashboard's own applicable_module_permissions when it sends any (its Dashboard
// entry; no entry = no permission), else the user's Dashboard permissions. Used by the list and
// the dashboard view, so a click is refused exactly when the directive disables the control.
export function getCustomDashboardPermissionNames(modulePermissions: UnityUserApplicableModulePermission[], userPermissions: string[]): string[] {
  if (!modulePermissions || !modulePermissions.length) {
    return userPermissions || [];
  }
  const entry = modulePermissions.find(p => p.module_name === UnityModules.DASHBOARD);
  return entry && entry.permission_names ? entry.permission_names : [];
}

// First readable message of a server error body, '' when there is none. The analytics API
// answers in several shapes: a plain list (["Only drafts may be configured."]), { detail },
// { non_field_errors: [...] }, field lists ({ panels: [...] }), nested field lists
// ({ definition: { panels: [...] } }) and publish entries ({ errors: [{ message }] }).
// An HTML page (e.g. a gateway error) is ignored. Used by the list, the wizard steps and the
// panel editor. `any` is the HttpErrorResponse.error boundary.
export function getCustomDashboardErrorMessage(error: any): string {
  if (!error) {
    return '';
  }
  if (typeof error === 'string') {
    return error.trim().startsWith('<') ? '' : error.trim();
  }
  if (Array.isArray(error)) {
    for (const entry of error) {
      const message = getCustomDashboardErrorMessage(entry);
      if (message) {
        return message;
      }
    }
    return '';
  }
  if (typeof error === 'object') {
    const preferred = ['detail', 'message', 'non_field_errors'];
    const keys = [...preferred.filter(k => k in error), ...Object.keys(error).filter(k => !preferred.includes(k))];
    for (const key of keys) {
      const message = getCustomDashboardErrorMessage(error[key]);
      if (message) {
        return message;
      }
    }
  }
  return '';
}

export interface CustomDashboardCategoryOption {
  label: string;
  value: string;
}

export interface CustomDashboardOption {
  label: string;
  value: string;
}

// One style of a chart type: the design's label and thumbnail (SVG content for a 100 x 70 view
// box), and the server chart_type + variant name it is saved as.
export interface CustomDashboardChartStyleOption {
  label: string;
  value: string;
  chartType: string;
  svg: string;
}

// A chart type of the design's picker with its "About" guidance and styles. Several picker types
// save the same server chart_type (Top / Bottom and Funnel are bar charts, Gauge and KPI are single
// values), so a saved widget's picker type is found from its style.
export interface CustomDashboardChartTypeOption {
  label: string;
  value: string;
  bestFor: string;
  whenToUse: string;
  examples: string;
  note?: string;
  // Top / Bottom ranks the highest values first (design sortDir 'desc').
  sortDir?: string;
  // A divider goes before this type (the design's separator before KPI / Metric).
  separatorBefore?: boolean;
  styles: CustomDashboardChartStyleOption[];
}

export interface CustomDashboardGlobalFilterDef {
  key: string;
  label: string;
  description: string;
}

export interface CustomDashboardColumnFormatGroup {
  label: string;
  options: CustomDashboardOption[];
}

export interface CustomDashboardColumnStyleOption {
  label: string;
  value: string;
  icon: string;
}

// Table View "Value Format" options, grouped as in the design's format dropdown
// (curate-dashboard.js). The values are the ones the server validates (COLUMN_FORMATS).
export const CUSTOM_DASHBOARD_COLUMN_FORMATS: CustomDashboardColumnFormatGroup[] = [
  {
    label: 'General / Text', options: [
      { label: 'Text / String (Raw)', value: 'text' },
      { label: 'Status Badge / Pill', value: 'badge' },
    ]
  },
  {
    label: 'Number', options: [
      { label: 'Number \u2014 Auto', value: 'num_auto' },
      { label: 'Number \u2014 Integer (0 Decimals)', value: 'num_0' },
      { label: 'Number \u2014 1 Decimal (0.0)', value: 'num_1' },
      { label: 'Number \u2014 2 Decimals (0.00)', value: 'num_2' },
    ]
  },
  {
    label: 'Percentage (%)', options: [
      { label: 'Percentage \u2014 Auto (%)', value: 'pct_auto' },
      { label: 'Percentage \u2014 Integer (0%)', value: 'pct_0' },
      { label: 'Percentage \u2014 1 Decimal (0.0%)', value: 'pct_1' },
      { label: 'Percentage \u2014 2 Decimals (0.00%)', value: 'pct_2' },
    ]
  },
  {
    label: 'Data Size / Storage', options: [
      { label: 'Data Size \u2014 Auto (GB/MB)', value: 'data_auto' },
      { label: 'Data Size \u2014 0 Decimals', value: 'data_0' },
      { label: 'Data Size \u2014 2 Decimals', value: 'data_2' },
    ]
  },
  {
    label: 'Power & Environment', options: [
      { label: 'Power \u2014 Watts / kW (Auto)', value: 'power_auto' },
      { label: 'Temperature \u2014 \u00b0C / \u00b0F', value: 'temp_c' },
    ]
  },
];

// Table View "Display Style" options (the design's DISPLAY_STYLES_CATALOG); the values are the
// ones the server validates (COLUMN_STYLES).
export const CUSTOM_DASHBOARD_COLUMN_STYLES: CustomDashboardColumnStyleOption[] = [
  { label: 'Plain Text / Styled Text', value: 'text', icon: 'fas fa-align-left' },
  { label: 'Status Badge / Pill', value: 'status_badge', icon: 'fas fa-tags' },
  { label: 'Status Toggle Switch', value: 'toggle', icon: 'fas fa-toggle-on' },
  { label: 'Brand / Provider Logo', value: 'brand_logo', icon: 'fas fa-cloud' },
  { label: 'Badge with Count', value: 'badge_count', icon: 'fas fa-boxes' },
  { label: 'Progress & Capacity Bar', value: 'progress', icon: 'fas fa-chart-bar' },
];

export interface CustomDashboardThresholdColorOption {
  label: string;
  value: string;
  hex: string;
}

// Widget "Target Devices Data" (design Chart View): all devices, or Top / Bottom N by value.
// Saved as the widget's sort_dir ('desc' = Top N, 'asc' = Bottom N) plus limit (N).
export const CUSTOM_DASHBOARD_WIDGET_RANKINGS: CustomDashboardOption[] = [
  { label: 'All Monitored Devices', value: '' },
  { label: 'Top N Devices (Highest Values)', value: 'desc' },
  { label: 'Bottom N Devices (Lowest Values)', value: 'asc' },
];
export const CUSTOM_DASHBOARD_WIDGET_LIMIT_DEFAULT = 5;
// Server MAX_WIDGET_LIMIT.
export const CUSTOM_DASHBOARD_WIDGET_LIMIT_MAX = 50;

// Color thresholds: server THRESHOLD_OPERATORS / MAX_THRESHOLDS; colour names from DCIM-1890
// (Blue, Green, Amber, Red, Purple) on the server's named palette, shades from the design.
export const CUSTOM_DASHBOARD_THRESHOLD_OPERATORS: string[] = ['>', '>=', '<', '<='];
export const CUSTOM_DASHBOARD_MAX_THRESHOLDS = 10;
export const CUSTOM_DASHBOARD_THRESHOLD_COLORS: CustomDashboardThresholdColorOption[] = [
  { label: 'Blue', value: 'blue', hex: '#2f80d8' },
  { label: 'Green', value: 'green', hex: '#00b050' },
  { label: 'Amber', value: 'orange', hex: '#fd7e14' },
  { label: 'Red', value: 'red', hex: '#dc3545' },
  { label: 'Purple', value: 'purple', hex: '#8b5cf6' },
];

// Time Range options: the widget Time Range, the Global Filters Time Range default and the View
// page Time Range dropdown. The server's TIME_FRAME_CHOICES plus "Last 90 days" from the story
// (DCIM-1892: 24 Hours, 7 Days, 30 Days, 90 Days); the server does not accept last_90_days yet.
export const CUSTOM_DASHBOARD_TIMEFRAMES: CustomDashboardOption[] = [
  { label: 'Last 1 hour', value: 'last_1_hour' },
  { label: 'Last 6 hours', value: 'last_6_hours' },
  { label: 'Last 24 hours', value: 'last_24_hours' },
  { label: 'Last 7 days', value: 'last_7_days' },
  { label: 'Last 30 days', value: 'last_30_days' },
  { label: 'Last 90 days', value: 'last_90_days' },
];

// Defaults of a column that has no settings yet (the server uses the same defaults).
export const CUSTOM_DASHBOARD_DEFAULT_COLUMN_FORMAT = 'num_auto';
export const CUSTOM_DASHBOARD_DEFAULT_COLUMN_STYLE = 'text';

// Best-fit Display Style for a Value Format, as the design switches it when the format changes.
export function getCustomDashboardColumnStyleForFormat(format: string): string {
  if (format === 'badge') {
    return 'status_badge';
  }
  if (format && (format.startsWith('pct_') || format.startsWith('data_'))) {
    return 'progress';
  }
  return CUSTOM_DASHBOARD_DEFAULT_COLUMN_STYLE;
}

// PLACEHOLDER: the server contract has no lookup for categories yet. Values follow the
// contract example ("infrastructure", "monitoring") and the My Dashboards design categories.
// Replace with the server list once it is available.
export const CUSTOM_DASHBOARD_CATEGORIES: CustomDashboardCategoryOption[] = [
  { label: 'Infrastructure', value: 'infrastructure' },
  { label: 'Monitoring', value: 'monitoring' },
  { label: 'Cloud', value: 'cloud' },
  { label: 'Cost', value: 'cost' },
  { label: 'Alerts', value: 'alerts' },
  { label: 'Sustainability', value: 'sustainability' },
];

export const CUSTOM_DASHBOARD_STEPS: string[] = ['Dashboard Basics', 'Smart Panel', 'Global Filters', 'Review & Publish'];

export const CUSTOM_DASHBOARD_PANEL_WIDTHS: number[] = [100, 75, 50, 25];

export const CUSTOM_DASHBOARD_VIEW_MODES: CustomDashboardOption[] = [
  { label: 'Table View', value: 'table' },
  { label: 'Chart View', value: 'chart' },
  { label: 'Both', value: 'both' },
];

// Data Scope sources. Data Center / Private Cloud come from the analytics metadata API
// (kind=datacenter|private_cloud); Public Cloud comes from the existing Public Cloud APIs.
export const CUSTOM_DASHBOARD_SOURCE_KINDS: CustomDashboardOption[] = [
  { label: 'Data Center', value: 'datacenter' },
  { label: 'Private Cloud', value: 'private_cloud' },
  { label: 'Public Cloud', value: 'public_cloud' },
];

export const CUSTOM_DASHBOARD_DEVICE_STATUS: CustomDashboardOption[] = [
  { label: 'All Status', value: 'all' },
  { label: 'Monitored', value: 'monitored' },
  { label: 'Not Monitored', value: 'not' },
];

// Public Cloud providers, in the order the Data Source tree shows them. `id` is the
// provider segment of the /customer/managed/<id>/ APIs.
export const CUSTOM_DASHBOARD_PUBLIC_CLOUD_PROVIDERS: CustomDashboardOption[] = [
  { label: 'AWS', value: 'aws' },
  { label: 'Azure', value: 'azure' },
  { label: 'GCP', value: 'gcp' },
  { label: 'Oracle Cloud', value: 'oci' },
];

// Public Cloud monitoring items (Zabbix) carry no aggregation list. Numeric items get these and
// other items get 'latest' only - the rule the metadata items API applies to Data Center /
// Private Cloud items.
export const CUSTOM_DASHBOARD_PUBLIC_CLOUD_AGGREGATIONS: string[] = ['latest', 'avg', 'min', 'max'];
export const CUSTOM_DASHBOARD_NUMERIC_VALUE_TYPES: number[] = [0, 3];

// Public Cloud items send value_type as a word ('float' | 'int' | 'str'); this maps it to the
// Zabbix value_type number the metric details show ('str' = Character).
export const CUSTOM_DASHBOARD_PUBLIC_CLOUD_VALUE_TYPES: { [valueType: string]: number } = {
  'float': 0,
  'str': 1,
  'int': 3,
};

// Public Cloud device types are "<provider>:<resource type id>" (e.g. "aws:818" = EC2 Instance),
// so one value identifies the provider API and the resource type filter.
export function getCustomDashboardPublicCloudDeviceType(provider: string, resourceTypeId: number | string): string {
  return `${provider}:${resourceTypeId}`;
}

export function parseCustomDashboardPublicCloudDeviceType(deviceType: string): { provider: string, resourceTypeId: string } {
  const parts = (deviceType || '').split(':');
  return parts.length === 2 && parts[0] && parts[1] ? { provider: parts[0], resourceTypeId: parts[1] } : null;
}

// Devices table "selection" filter (client side, over the loaded devices).
export const CUSTOM_DASHBOARD_DEVICE_SELECTION: CustomDashboardOption[] = [
  { label: 'All Devices', value: 'all' },
  { label: 'Selected', value: 'selected' },
  { label: 'Unselected', value: 'unselected' },
];

// Zabbix item value_type -> label shown in the metric details.
export const CUSTOM_DASHBOARD_ITEM_VALUE_TYPES: { [valueType: number]: string } = {
  0: 'Numeric (float)',
  1: 'Character',
  2: 'Log',
  3: 'Numeric (unsigned)',
  4: 'Text',
};

// Chart picker of the design (curate-dashboard.js CHART_TYPES, SP_WIDGET_GUIDANCE and
// SP_WIDGET_VARIANTS; wording and thumbnails kept from the design). Each style is saved as the
// server's chart_type (line | area | bar | pie | treemap | single) and variant name; the 32 styles
// are the server's chart-types catalog. Bar Chart, Trend Chart and Sankey Chart are style groups of
// the design that its picker does not list; they are offered so every server style can be picked.
// Executive Summary is not offered: the server has no chart type for it yet.
export const CUSTOM_DASHBOARD_CHART_TYPES: CustomDashboardChartTypeOption[] = [
  {
    label: 'Top / Bottom', value: 'topbottom', sortDir: 'desc',
    bestFor: 'Filtering and highlighting the highest (Top N) or lowest (Bottom N) entities across metrics.',
    whenToUse: 'Use when monitoring top resource consumers, worst performing assets, or highest alert producers (e.g. Top 5 CPU utilization, Bottom 10 disk space).',
    examples: 'Top 5 CPU utilization, Bottom 10 free storage space, Top 10 memory usage, Top 5 active alerts.',
    styles: [
      {
        label: 'Horizontal Ranking Bar', value: 'Horizontal Ranking Bar', chartType: 'bar',
        svg: '<line x1="10" y1="62" x2="90" y2="62" stroke="#d7dae0" stroke-width="1"/><rect x="10" y="12" width="70" height="10" rx="2" fill="#2f80d8"/><rect x="10" y="25" width="54" height="10" rx="2" fill="#2f80d8"/><rect x="10" y="38" width="38" height="10" rx="2" fill="#2f80d8"/><rect x="10" y="51" width="22" height="10" rx="2" fill="#2f80d8"/>'
      },
      {
        label: 'Vertical Ranking Bar', value: 'Vertical Ranking Bar', chartType: 'bar',
        svg: '<line x1="8" y1="62" x2="92" y2="62" stroke="#d7dae0" stroke-width="1"/><rect x="14" y="12" width="12" height="50" rx="2" fill="#2f80d8"/><rect x="34" y="24" width="12" height="38" rx="2" fill="#2f80d8"/><rect x="54" y="36" width="12" height="26" rx="2" fill="#2f80d8"/><rect x="74" y="46" width="12" height="16" rx="2" fill="#2f80d8"/>'
      },
      {
        label: 'Bullet Horizontal Chart', value: 'Bullet Horizontal Chart', chartType: 'bar',
        svg: '<line x1="10" y1="62" x2="90" y2="62" stroke="#d7dae0" stroke-width="1"/><rect x="10" y="14" width="74" height="14" rx="2" fill="#e2e8f0"/><rect x="10" y="18" width="52" height="6" rx="1" fill="#2f80d8"/><line x1="68" y1="10" x2="68" y2="32" stroke="#dc3545" stroke-width="2.5"/><rect x="10" y="38" width="74" height="14" rx="2" fill="#e2e8f0"/><rect x="10" y="42" width="38" height="6" rx="1" fill="#2f80d8"/><line x1="58" y1="34" x2="58" y2="56" stroke="#dc3545" stroke-width="2.5"/>'
      },
    ]
  },
  {
    label: 'Bar Chart', value: 'bar',
    bestFor: 'Comparing values across discrete categories.',
    whenToUse: 'Use when users need to compare different resources, services, locations, teams, or categories.',
    examples: 'CPU utilization by server, incidents by priority, VM count by cluster, cost by business unit, alerts by source.',
    styles: [
      {
        label: 'Basic Bar', value: 'Basic Bar', chartType: 'bar',
        svg: '<line x1="6" y1="62" x2="94" y2="62" stroke="#d7dae0" stroke-width="1"/><rect x="12" y="30" width="14" height="32" fill="#2f80d8"/><rect x="36" y="16" width="14" height="46" fill="#2f80d8"/><rect x="60" y="40" width="14" height="22" fill="#2f80d8"/><rect x="84" y="24" width="10" height="38" fill="#2f80d8"/>'
      },
      {
        label: 'Bar with Background', value: 'Bar with Background', chartType: 'bar',
        svg: '<line x1="6" y1="62" x2="94" y2="62" stroke="#d7dae0" stroke-width="1"/><rect x="12" y="8" width="14" height="54" fill="#e9edf2"/><rect x="36" y="8" width="14" height="54" fill="#e9edf2"/><rect x="60" y="8" width="14" height="54" fill="#e9edf2"/><rect x="12" y="30" width="14" height="32" fill="#2f80d8"/><rect x="36" y="16" width="14" height="46" fill="#2f80d8"/><rect x="60" y="40" width="14" height="22" fill="#2f80d8"/>'
      },
      {
        label: 'Waterfall Chart', value: 'Waterfall Chart', chartType: 'bar',
        svg: '<line x1="6" y1="62" x2="94" y2="62" stroke="#d7dae0" stroke-width="1"/><rect x="10" y="22" width="14" height="40" fill="#2f80d8"/><rect x="30" y="10" width="14" height="14" fill="#00b050"/><line x1="24" y1="22" x2="30" y2="22" stroke="#b9bfc7" stroke-dasharray="2 2"/><rect x="50" y="22" width="14" height="16" fill="#dc3545"/><line x1="44" y1="10" x2="50" y2="10" stroke="#b9bfc7" stroke-dasharray="2 2"/><rect x="70" y="14" width="14" height="8" fill="#00b050"/><line x1="64" y1="22" x2="70" y2="22" stroke="#b9bfc7" stroke-dasharray="2 2"/>'
      },
      {
        label: 'Bar Chart with Negative Value', value: 'Bar Chart with Negative Value', chartType: 'bar',
        svg: '<line x1="6" y1="36" x2="94" y2="36" stroke="#b9bfc7" stroke-width="1.5"/><rect x="12" y="16" width="14" height="20" fill="#2f80d8"/><rect x="36" y="36" width="14" height="18" fill="#dc3545"/><rect x="60" y="8" width="14" height="28" fill="#2f80d8"/><rect x="84" y="36" width="10" height="12" fill="#dc3545"/>'
      },
    ]
  },
  {
    label: 'Line Chart', value: 'line',
    bestFor: 'Showing trends and changes over time.',
    whenToUse: 'Use for time-series metrics where understanding increases, decreases, spikes, or patterns is important.',
    examples: 'CPU utilization over time, storage growth, incident volume, network traffic, monthly cloud cost.',
    styles: [
      {
        label: 'Basic Line', value: 'Basic Line', chartType: 'line',
        svg: '<line x1="6" y1="62" x2="94" y2="62" stroke="#d7dae0" stroke-width="1"/><polyline points="10,50 30,32 50,42 70,16 90,26" fill="none" stroke="#2f80d8" stroke-width="3"/><circle cx="10" cy="50" r="3" fill="#2f80d8"/><circle cx="30" cy="32" r="3" fill="#2f80d8"/><circle cx="50" cy="42" r="3" fill="#2f80d8"/><circle cx="70" cy="16" r="3" fill="#2f80d8"/><circle cx="90" cy="26" r="3" fill="#2f80d8"/>'
      },
      {
        label: 'Smoothed Line', value: 'Smoothed Line', chartType: 'line',
        svg: '<line x1="6" y1="62" x2="94" y2="62" stroke="#d7dae0" stroke-width="1"/><path d="M8,50 C22,18 34,18 48,36 C62,54 70,16 92,20" fill="none" stroke="#2f80d8" stroke-width="3"/>'
      },
      {
        label: 'Step Line', value: 'Step Line', chartType: 'line',
        svg: '<line x1="6" y1="62" x2="94" y2="62" stroke="#d7dae0" stroke-width="1"/><polyline points="8,50 30,50 30,30 52,30 52,44 74,44 74,15 92,15" fill="none" stroke="#2f80d8" stroke-width="3"/>'
      },
      {
        label: 'Stacked Line', value: 'Stacked Line', chartType: 'line',
        svg: '<line x1="6" y1="62" x2="94" y2="62" stroke="#d7dae0" stroke-width="1"/><polyline points="8,44 28,38 48,42 68,30 90,34" fill="none" stroke="#00b050" stroke-width="2.5"/><polyline points="8,26 28,18 48,24 68,10 90,14" fill="none" stroke="#2f80d8" stroke-width="2.5"/>'
      },
    ]
  },
  {
    label: 'Trend Chart', value: 'trend',
    bestFor: 'Showing the direction and historical movement of a KPI or metric.',
    whenToUse: 'Use when users need to understand whether a metric is improving, deteriorating, or remaining stable.',
    examples: 'Incident trend, cost trend, capacity growth, alert trend, availability trend.',
    styles: [
      {
        label: 'Line with Confidence Band', value: 'Line Chart + Confidence Band', chartType: 'line',
        svg: '<line x1="6" y1="62" x2="94" y2="62" stroke="#d7dae0" stroke-width="1"/><path d="M8,45 L28,33 L48,37 L68,20 L92,25 L92,15 L68,10 L48,27 L28,23 L8,35 Z" fill="#2f80d8" opacity="0.18"/><polyline points="8,40 28,28 48,32 68,15 92,20" fill="none" stroke="#2f80d8" stroke-width="2.5"/>'
      },
      {
        label: 'Line with Markline (Forecast)', value: 'Line Chart + Markline', chartType: 'line',
        svg: '<line x1="6" y1="62" x2="94" y2="62" stroke="#d7dae0" stroke-width="1"/><polyline points="8,50 28,38 48,42 62,30" fill="none" stroke="#2f80d8" stroke-width="2.5"/><polyline points="62,30 76,24 92,20" fill="none" stroke="#2f80d8" stroke-width="2.5" stroke-dasharray="4 3"/><line x1="62" y1="8" x2="62" y2="58" stroke="#8892a2" stroke-width="1" stroke-dasharray="2 2"/>'
      },
    ]
  },
  {
    label: 'Area Chart', value: 'area',
    bestFor: 'Showing trends over time while emphasizing volume or cumulative magnitude.',
    whenToUse: 'Use when the scale or volume of a metric is important, particularly when comparing multiple time-series categories.',
    examples: 'Storage consumption, network traffic, cloud spend, workload utilization, event volume.',
    styles: [
      {
        label: 'Basic Area Chart', value: 'Basic Area Chart', chartType: 'area',
        svg: '<line x1="6" y1="62" x2="94" y2="62" stroke="#d7dae0" stroke-width="1"/><path d="M8,50 L28,30 L48,40 L68,18 L92,25 L92,62 L8,62 Z" fill="#2f80d8" opacity="0.35"/><polyline points="8,50 28,30 48,40 68,18 92,25" fill="none" stroke="#2f80d8" stroke-width="2.5"/>'
      },
      {
        label: 'Stacked Area Chart', value: 'Stacked Area Chart', chartType: 'area',
        svg: '<line x1="6" y1="62" x2="94" y2="62" stroke="#d7dae0" stroke-width="1"/><path d="M8,50 L28,44 L48,48 L68,38 L92,40 L92,62 L8,62 Z" fill="#00b050" opacity="0.45"/><path d="M8,30 L28,20 L48,26 L68,10 L92,14 L92,40 L68,38 L48,48 L28,44 L8,50 Z" fill="#2f80d8" opacity="0.45"/>'
      },
      {
        label: 'Gradient Area Chart', value: 'Gradient Area Chart', chartType: 'area',
        svg: '<line x1="6" y1="62" x2="94" y2="62" stroke="#d7dae0" stroke-width="1"/><path d="M8,48 L28,28 L48,38 L68,16 L92,22 L92,62 L8,62 Z" fill="#2f80d8" opacity="0.15"/><path d="M8,48 L28,28 L48,38 L68,16 L92,22 L92,62 L8,62 Z" fill="#2f80d8" opacity="0.15" transform="translate(0,6) scale(1,0.75)"/><polyline points="8,48 28,28 48,38 68,16 92,22" fill="none" stroke="#2f80d8" stroke-width="2.5"/>'
      },
    ]
  },
  {
    label: 'Pie / Donut Chart', value: 'donut',
    bestFor: 'Showing proportional distribution across categories.',
    whenToUse: 'Use when you want to understand how a total is divided among a small number of categories.',
    examples: 'Incidents by severity, resources by cloud provider, VMs by operating system, spend by service.',
    note: 'Best used with a limited number of categories.',
    styles: [
      {
        label: 'Basic Pie', value: 'Basic Pie', chartType: 'pie',
        svg: '<path d="M50,35 L50,7 A28,28 0 0,1 74,49 Z" fill="#2f80d8"/><path d="M50,35 L74,49 A28,28 0 0,1 26,49 Z" fill="#00b050"/><path d="M50,35 L26,49 A28,28 0 0,1 50,7 Z" fill="#f5a623"/>'
      },
      {
        label: 'Doughnut Chart', value: 'Doughnut Chart', chartType: 'pie',
        svg: '<circle cx="50" cy="35" r="24" fill="none" stroke="#e9edf2" stroke-width="14"/><circle cx="50" cy="35" r="24" fill="none" stroke="#2f80d8" stroke-width="14" stroke-dasharray="70 151" transform="rotate(-90 50 35)"/><circle cx="50" cy="35" r="24" fill="none" stroke="#00b050" stroke-width="14" stroke-dasharray="40 151" stroke-dashoffset="-70" transform="rotate(-90 50 35)"/>'
      },
      {
        label: 'Rose (Nightingale) Chart', value: 'Rose Chart', chartType: 'pie',
        svg: '<path d="M50,35 L50,15 A20,20 0 0,1 68,42 Z" fill="#2f80d8"/><path d="M50,35 L68,42 A28,28 0 0,1 38,60 Z" fill="#00b050"/><path d="M50,35 L38,60 A12,12 0 0,1 50,15 Z" fill="#f5a623"/>'
      },
      {
        label: 'Half Doughnut', value: 'Half Doughnut', chartType: 'pie',
        svg: '<path d="M14,42 A36,36 0 0,1 86,42" fill="none" stroke="#e9edf2" stroke-width="14"/><path d="M14,42 A36,36 0 0,1 60,7" fill="none" stroke="#2f80d8" stroke-width="14"/>'
      },
    ]
  },
  {
    label: 'Funnel Chart', value: 'funnel',
    bestFor: 'Visualizing progressive reduction, conversion rates, or stage-by-stage pipeline drop-offs.',
    whenToUse: 'Use when monitoring sequential processes where items move through multi-stage pipelines.',
    examples: 'Incident triage funnel (Events \u2192 Conditions \u2192 Alerts \u2192 Incidents \u2192 Resolved), request fulfillment flow, lead conversion pipeline.',
    styles: [
      {
        label: 'Basic Funnel', value: 'Basic Funnel', chartType: 'bar',
        svg: '<polygon points="10,10 90,10 74,26 26,26" fill="#2f80d8"/><polygon points="28,28 72,28 60,44 40,44" fill="#00b050"/><polygon points="42,46 58,46 52,60 48,60" fill="#f5a623"/>'
      },
      {
        label: 'Inverted Funnel', value: 'Inverted Funnel', chartType: 'bar',
        svg: '<polygon points="44,10 56,10 62,24 38,24" fill="#f5a623"/><polygon points="36,26 64,26 76,42 24,42" fill="#00b050"/><polygon points="22,44 78,44 90,60 10,60" fill="#2f80d8"/>'
      },
      {
        label: 'Left-Aligned Step Funnel', value: 'Left-Aligned Funnel', chartType: 'bar',
        svg: '<polygon points="10,10 90,10 74,26 10,26" fill="#2f80d8"/><polygon points="10,28 72,28 56,44 10,44" fill="#00b050"/><polygon points="10,46 54,46 38,60 10,60" fill="#f5a623"/>'
      },
      {
        label: 'Pyramid Chart', value: 'Pyramid Chart', chartType: 'bar',
        svg: '<polygon points="50,8 65,24 35,24" fill="#f5a623"/><polygon points="33,26 67,26 80,42 20,42" fill="#00b050"/><polygon points="18,44 82,44 94,60 6,60" fill="#2f80d8"/>'
      },
    ]
  },
  {
    label: 'Sankey Chart', value: 'sankey',
    bestFor: 'Showing relationships, movement, flow, or transformation between multiple stages or categories.',
    whenToUse: 'Use when data moves from one state/source/stage to another and the relationship between them is important.',
    examples: 'Events \u2192 Alerts \u2192 Correlation \u2192 Conditions \u2192 Incidents \u2192 Resolution; Service request \u2192 Approval \u2192 Provisioning \u2192 Validation; Traffic source \u2192 Network \u2192 Application \u2192 Service.',
    styles: [
      {
        label: 'Basic Sankey', value: 'Basic Sankey', chartType: 'treemap',
        svg: '<rect x="6" y="10" width="8" height="20" fill="#2f80d8"/><rect x="6" y="38" width="8" height="20" fill="#00b050"/><rect x="86" y="6" width="8" height="14" fill="#8892a2"/><rect x="86" y="28" width="8" height="14" fill="#8892a2"/><rect x="86" y="48" width="8" height="14" fill="#8892a2"/><path d="M14,15 C45,15 55,13 86,13" fill="none" stroke="#2f80d8" stroke-width="6" opacity="0.45"/><path d="M14,20 C45,25 55,33 86,35" fill="none" stroke="#2f80d8" stroke-width="4" opacity="0.35"/><path d="M14,45 C45,42 55,35 86,35" fill="none" stroke="#00b050" stroke-width="4" opacity="0.35"/><path d="M14,50 C45,53 55,53 86,55" fill="none" stroke="#00b050" stroke-width="6" opacity="0.45"/>'
      },
      {
        label: 'Sankey with Levels', value: 'Sankey with Levels', chartType: 'treemap',
        svg: '<rect x="4" y="12" width="7" height="18" fill="#2f80d8"/><rect x="4" y="38" width="7" height="18" fill="#00b050"/><rect x="47" y="6" width="7" height="14" fill="#8892a2"/><rect x="47" y="26" width="7" height="14" fill="#8892a2"/><rect x="47" y="46" width="7" height="14" fill="#8892a2"/><rect x="90" y="10" width="7" height="16" fill="#f5a623"/><rect x="90" y="36" width="7" height="16" fill="#f5a623"/><path d="M11,16 C28,16 30,10 47,10" fill="none" stroke="#2f80d8" stroke-width="4" opacity="0.4"/><path d="M11,25 C28,28 30,33 47,33" fill="none" stroke="#2f80d8" stroke-width="4" opacity="0.4"/><path d="M11,45 C28,45 30,50 47,53" fill="none" stroke="#00b050" stroke-width="4" opacity="0.4"/><path d="M54,12 C70,12 75,15 90,16" fill="none" stroke="#8892a2" stroke-width="4" opacity="0.4"/><path d="M54,32 C70,35 75,40 90,42" fill="none" stroke="#8892a2" stroke-width="4" opacity="0.4"/>'
      },
      {
        label: 'Vertical Sankey', value: 'Vertical Sankey', chartType: 'treemap',
        svg: '<rect x="8" y="6" width="18" height="7" fill="#2f80d8"/><rect x="34" y="6" width="18" height="7" fill="#00b050"/><rect x="60" y="6" width="18" height="7" fill="#8892a2"/><rect x="20" y="52" width="18" height="7" fill="#f5a623"/><rect x="56" y="52" width="18" height="7" fill="#f5a623"/><path d="M17,13 C17,30 29,28 29,52" fill="none" stroke="#2f80d8" stroke-width="5" opacity="0.4"/><path d="M43,13 C43,30 30,32 30,52" fill="none" stroke="#00b050" stroke-width="4" opacity="0.4"/><path d="M69,13 C69,30 65,32 65,52" fill="none" stroke="#8892a2" stroke-width="5" opacity="0.4"/>'
      },
    ]
  },
  {
    label: 'Gauge', value: 'gauge',
    bestFor: 'Showing the current value of a metric against a defined range, threshold, or target.',
    whenToUse: 'Use for a single real-time health, capacity, utilization, or performance indicator.',
    examples: 'CPU utilization, memory utilization, storage utilization, SLA compliance, availability percentage.',
    styles: [
      {
        label: 'Basic Gauge', value: 'Basic Gauge', chartType: 'single',
        svg: '<path d="M15 55 A35 35 0 0 1 85 55" fill="none" stroke="#e9edf2" stroke-width="10"/><path d="M15 55 A35 35 0 0 1 40 24" fill="none" stroke="#00b050" stroke-width="10"/><path d="M40 24 A35 35 0 0 1 65 24" fill="none" stroke="#f5a623" stroke-width="10"/><path d="M65 24 A35 35 0 0 1 85 55" fill="none" stroke="#dc3545" stroke-width="10"/><line x1="50" y1="55" x2="66" y2="32" stroke="#33393f" stroke-width="2.5"/><circle cx="50" cy="55" r="3.5" fill="#33393f"/>'
      },
      {
        label: 'Progress Gauge', value: 'Progress Gauge', chartType: 'single',
        svg: '<path d="M15 55 A35 35 0 0 1 85 55" fill="none" stroke="#e9edf2" stroke-width="10" stroke-linecap="round"/><path d="M15 55 A35 35 0 0 1 58 21" fill="none" stroke="#2f80d8" stroke-width="10" stroke-linecap="round"/>'
      },
      {
        label: 'Grade Gauge', value: 'Grade Gauge', chartType: 'single',
        svg: '<path d="M15 55 A35 35 0 0 1 34 29" fill="none" stroke="#00b050" stroke-width="10"/><path d="M39 23 A35 35 0 0 1 61 23" fill="none" stroke="#f5a623" stroke-width="10"/><path d="M66 29 A35 35 0 0 1 85 55" fill="none" stroke="#dc3545" stroke-width="10"/><line x1="50" y1="55" x2="62" y2="27" stroke="#33393f" stroke-width="2.5"/><circle cx="50" cy="55" r="3.5" fill="#33393f"/>'
      },
      {
        label: 'Ring Gauge', value: 'Ring Gauge', chartType: 'single',
        svg: '<circle cx="50" cy="35" r="26" fill="none" stroke="#e9edf2" stroke-width="11"/><circle cx="50" cy="35" r="26" fill="none" stroke="#2f80d8" stroke-width="11" stroke-linecap="round" stroke-dasharray="120 163" transform="rotate(-90 50 35)"/>'
      },
    ]
  },
  {
    label: 'KPI / Metric', value: 'kpi', separatorBefore: true,
    bestFor: 'Displaying a single important numerical value.',
    whenToUse: 'Use when the primary objective is to highlight a current value rather than show a trend or comparison.',
    examples: 'Total incidents, active alerts, total VMs, monthly cost, availability, MTTR, MTTA.',
    styles: [
      {
        label: 'Single Value Card', value: 'KPI Card', chartType: 'single',
        svg: '<rect x="12" y="14" width="76" height="44" rx="4" fill="#f8fafc" stroke="#2f80d8" stroke-width="1.5"/><text x="50" y="42" font-size="17" font-weight="bold" fill="#2f80d8" text-anchor="middle">98.4%</text>'
      },
    ]
  },
];

// Style of widgets saved before styles were offered (no variant): the look they had then.
const CUSTOM_DASHBOARD_DEFAULT_CHART_STYLES: { [chartType: string]: string } = {
  line: 'Smoothed Line',
  area: 'Basic Area Chart',
  bar: 'Basic Bar',
  pie: 'Doughnut Chart',
  treemap: 'Basic Sankey',
  single: 'KPI Card',
};

// Picker type and style of a widget's chart_type + variant. No (or an unknown) variant gives the
// chart_type's default style; null only for an unknown chart_type.
export function getCustomDashboardChartStyle(chartType: string, variant: string): { type: CustomDashboardChartTypeOption, style: CustomDashboardChartStyleOption } {
  const find = (value: string) => {
    for (const type of CUSTOM_DASHBOARD_CHART_TYPES) {
      const style = type.styles.find(s => s.value === value && s.chartType === chartType);
      if (style) {
        return { type, style };
      }
    }
    return null;
  };
  return find(variant) || find(CUSTOM_DASHBOARD_DEFAULT_CHART_STYLES[chartType]);
}

// Limits from the contract: grouped devices take <= 2 sources, items take <= 20 devices,
// chart-data / table-data take 1-20 metrics / columns.
export const CUSTOM_DASHBOARD_MAX_SOURCES = 2;
export const CUSTOM_DASHBOARD_MAX_DEVICES = 20;
export const CUSTOM_DASHBOARD_MAX_METRICS = 20;
export const CUSTOM_DASHBOARD_PREVIEW_POINTS = 120;
export const CUSTOM_DASHBOARD_METADATA_PAGE_SIZE = 100;
// Device and item lists are read page by page (100 per page) up to this many pages.
export const CUSTOM_DASHBOARD_METADATA_MAX_PAGES = 20;

export const CUSTOM_DASHBOARD_GLOBAL_FILTERS: CustomDashboardGlobalFilterDef[] = [
  { key: 'timerange', label: 'Time Range', description: 'The default reporting window for every widget with a time axis.' },
  { key: 'datacenter', label: 'Datacenter', description: 'Filters devices and metrics by physical datacenter location.' },
  { key: 'environment', label: 'Environment', description: 'Prod / Stage / Dev tagging, where available.' },
  { key: 'cloudtype', label: 'Cloud Type', description: 'Public, private, or hybrid cloud classification.' },
  { key: 'privatecloud', label: 'Private Cloud', description: 'Filters by on-prem hypervisor platform (VMware, Nutanix, etc.).' },
  { key: 'publiccloud', label: 'Public Cloud', description: 'Filters by public cloud provider (AWS, Azure, GCP, Oracle).' },
  { key: 'region', label: 'Region', description: 'Broad geographic grouping across datacenters and cloud regions.' },
  { key: 'account', label: 'Account / Subscription', description: 'The billing/account boundary for the selected cloud provider.' },
  { key: 'businessunit', label: 'Business Unit', description: 'Groups resources and spend by internal business unit.' },
  { key: 'costcenter', label: 'Cost Center', description: 'Groups resources and spend by finance cost center code.' },
  { key: 'application', label: 'Application', description: 'Filters by the owning application or service group.' },
  { key: 'service', label: 'Service', description: 'Filters by individual microservice or service name.' },
];
