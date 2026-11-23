import { SdwanOption, SdwanRangeOption } from './sdwan-dashboard.type';

/** Existing UnityOne endpoints the dashboard reads (page_size=0 returns a plain list). */
export const SDWAN_ENDPOINTS = {
  viptelaDevices: '/customer/viptela/devices/',
  merakiDevices: '/customer/meraki/devices/'
};

/** Meraki product type that carries SD-WAN (MX security & SD-WAN appliances). */
export const SDWAN_MERAKI_PRODUCT_TYPE = 'appliance';

export const SDWAN_ALL = 'All';

export const SDWAN_MANUFACTURER_OPTIONS: SdwanOption[] = [
  { label: 'All Selected', value: SDWAN_ALL },
  { label: 'Cisco Viptela', value: 'Cisco Viptela' },
  { label: 'Cisco Meraki', value: 'Cisco Meraki' }
];

export const SDWAN_TYPE_OPTIONS: SdwanOption[] = [
  { label: 'All Selected', value: SDWAN_ALL },
  { label: 'Edge', value: 'Edge' },
  { label: 'Controller', value: 'Controller' }
];

export const SDWAN_MODEL_OPTIONS: SdwanOption[] = [
  { label: 'All Selected', value: SDWAN_ALL },
  { label: 'vEdge Cloud', value: 'vEdge Cloud' },
  { label: 'cEdge ISR', value: 'cEdge ISR' },
  { label: 'MX250', value: 'MX250' },
  { label: 'MX95', value: 'MX95' },
  { label: 'MX85', value: 'MX85' },
  { label: 'MX68', value: 'MX68' }
];

/** Device models that belong to each Model filter option (Meraki models carry suffixes such as MX68CW-NA). */
export const SDWAN_MODEL_MATCHERS: { [option: string]: RegExp } = {
  'vEdge Cloud': /^vEdge\s*Cloud$/i,
  'cEdge ISR': /\b(cEdge\s*)?ISR/i,
  'MX250': /^MX250\b/i,
  'MX95': /^MX95\b/i,
  'MX85': /^MX85\b/i,
  'MX68': /^MX68/i
};

/** Mockup order; 30 Days is the default. */
export const SDWAN_RANGE_OPTIONS: SdwanRangeOption[] = [
  { label: '30 Days', value: '30 Days', hours: 30 * 24 },
  { label: '24 Hours', value: '24 Hours', hours: 24 },
  { label: '7 Days', value: '7 Days', hours: 7 * 24 },
  { label: '90 Days', value: '90 Days', hours: 90 * 24 }
];
export const SDWAN_DEFAULT_RANGE = '30 Days';

export const SDWAN_PAGE_SIZES = [5, 10, 12, 25, 50];
export const SDWAN_DEFAULT_PAGE_SIZE = 12;

/** Charts per row before wrapping (mockup chart grid). */
export const SDWAN_CHARTS_PER_ROW = 4;
/** Category axes longer than this get a scroll window instead of squeezed labels. */
export const SDWAN_CHART_WINDOW = 12;

export const SDWAN_COLORS = {
  blue: '#378AD8', green: '#00b050', orange: '#f79009', yellow: '#ffc107',
  red: '#dc3545', purple: '#8b5cf6', cyan: '#17c3d6', grey: '#94a3b8', navy: '#2f3a8f'
};
export const SDWAN_SERIES_COLORS = [
  SDWAN_COLORS.blue, SDWAN_COLORS.green, SDWAN_COLORS.orange, SDWAN_COLORS.purple,
  SDWAN_COLORS.cyan, SDWAN_COLORS.red, SDWAN_COLORS.navy, SDWAN_COLORS.grey
];

/** Chart-view legend shown above every section's charts. */
export const SDWAN_LEGEND = [
  { label: 'Healthy / OK', color: '#16a34a' },
  { label: 'Informational', color: '#378AD8' },
  { label: 'Warning', color: '#f59e0b' },
  { label: 'Critical / Down', color: '#dc2626' }
];
export const SDWAN_LEGEND_NOTE = 'Utilization thresholds: below 60% healthy · 60–79% warning · 80% and above critical';

/** Standard utilization thresholds (percent). */
export const SDWAN_UTIL_WARN = 60;
export const SDWAN_UTIL_CRIT = 80;
/** Availability thresholds (percent, higher is better). */
export const SDWAN_AVAIL_OK = 99.5;
export const SDWAN_AVAIL_WARN = 98;

/** Pill tone per status value (mockup ST map, plus Invalid / Unknown seen in live data). */
export const SDWAN_PILL_TONES: { [status: string]: string } = {
  'Healthy': 'ok', 'Warning': 'warn', 'Critical': 'crit',
  'Up': 'ok', 'Online': 'ok', 'Down': 'crit', 'Offline': 'crit',
  'Reachable': 'ok', 'Unreachable': 'crit',
  'Valid': 'ok', 'Expiring Soon': 'warn', 'Expired': 'crit', 'Invalid': 'crit', 'Cloud Managed': 'info',
  'Connected': 'ok', 'Partial': 'warn', 'Dashboard Connected': 'ok', 'Degraded': 'warn',
  'Success': 'ok', 'High Latency': 'warn', 'Request Timed Out': 'crit',
  'Optimal': 'ok', 'Informational': 'info',
  'Active': 'crit', 'Acknowledged': 'warn', 'Cleared': 'info', 'Closed': 'mute',
  'Unknown': 'mute', 'N/A': 'mute'
};

export const SDWAN_TABLE_EMPTY = 'No records match your filters or search. Clear search or reset filters to view all rows.';

export const SDWAN_DEMO_NOTE = 'Demo data';

/** Why each section that has no UnityOne API shows demo data. */
export const SDWAN_DEMO_REASONS: { [section: string]: string } = {
  exec: 'no Cisco Viptela or Meraki MX devices are discovered for this account',
  alerts: 'SD-WAN threshold alerts are not collected yet',
  reach: 'availability polling is not collected yet',
  health: 'no Cisco Viptela or Meraki MX devices are discovered for this account',
  control: 'per-controller session status is not collected yet',
  tunnels: 'tunnel performance is not collected yet',
  routing: 'OMP route and path metrics are not collected yet',
  wanif: 'WAN interface traffic is not collected yet',
  resource: 'load, disk and process metrics are not collected yet',
  certs: 'no Cisco Viptela or Meraki MX devices are discovered for this account',
  capacity: 'memory and disk capacity is not collected yet',
  inventory: 'no Cisco Viptela or Meraki MX devices are discovered for this account',
  remediation: 'SD-WAN auto-remediation runs are not collected yet'
};

export const SDWAN_LIVE_NOTE = 'Live: Cisco Viptela and Meraki device inventory';

/** Executive Summary KPI tooltips (mockup text). */
export const SDWAN_EXEC_TIPS = {
  total: 'Total SD-WAN devices discovered across Cisco Viptela and Cisco Meraki environments.',
  vedge: 'Total Cisco Viptela vEdge routers deployed across branches and remote sites.',
  vmanage: 'Number of Cisco vManage controllers managing the SD-WAN fabric.',
  vsmart: 'Number of Cisco vSmart controllers providing control plane services.',
  vbond: 'Number of Cisco vBond orchestrators available for device onboarding and authentication.',
  invalidCerts: 'Number of devices with expired or invalid SD-WAN certificates requiring attention.'
};

/** Utilization column tooltip shared by CPU / Memory / Disk / Utilization columns. */
export const SDWAN_UTIL_TIP = 'Green: below 60% · Orange: 60-79% · Red: 80% and above.';
export const SDWAN_LOSS_TIP = 'Green: below 0.1% · Orange: 0.1-1% · Red: 1% and above.';
export const SDWAN_LATENCY_TIP = 'Green: under 30ms · Orange: 30-60ms · Red: over 60ms.';
