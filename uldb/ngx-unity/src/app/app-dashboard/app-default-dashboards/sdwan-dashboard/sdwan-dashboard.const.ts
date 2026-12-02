import { SdwanOption, SdwanRangeOption } from './sdwan-dashboard.type';

/** UnityOne endpoints the dashboard reads (page_size=0 returns a plain list). */
export const SDWAN_ENDPOINTS = {
  viptelaDevices: '/customer/viptela/devices/',
  merakiDevices: '/customer/meraki/devices/',
  controlConnections: '/customer/viptela/device_connections/',
  bfdSessions: '/customer/viptela/bfd_sessions/',
  ompPeers: '/customer/viptela/omp_peers/',
  tunnels: '/customer/viptela/tunnels/',
  interfaces: '/customer/viptela/interfaces/',
  alerts: '/customer/aiops/alerts/',
  remediation: '/customer/viptela/sdwan_dashboard/auto_remediation/'
};

/** AIOps alert device types that belong to SD-WAN. */
export const SDWAN_ALERT_DEVICE_TYPES = ['viptela', 'viptela_device', 'meraki_device'];
/** Viptela transport VPN; its interfaces are the WAN-facing ones. */
export const SDWAN_TRANSPORT_VPN = '0';
/** VPN 0 interfaces that are not WAN links (system IP, controller-internal bridges, loopbacks). */
export const SDWAN_NON_WAN_INTERFACE = /^(system|docker\d*|cbr-.*|loopback.*)$/i;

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

/** Display order; 30 Days is the default. */
export const SDWAN_RANGE_OPTIONS: SdwanRangeOption[] = [
  { label: '30 Days', value: '30 Days', hours: 30 * 24 },
  { label: '24 Hours', value: '24 Hours', hours: 24 },
  { label: '7 Days', value: '7 Days', hours: 7 * 24 },
  { label: '90 Days', value: '90 Days', hours: 90 * 24 }
];
export const SDWAN_DEFAULT_RANGE = '30 Days';

export const SDWAN_PAGE_SIZES = [5, 10, 12, 25, 50];
export const SDWAN_DEFAULT_PAGE_SIZE = 12;

/** Charts per row before wrapping. */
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

/** Pill tone per status value (includes Invalid / Unknown seen in live data). */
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

/** Header note per section: which collected data it is built from. */
export const SDWAN_SOURCE_NOTES: { [section: string]: string } = {
  exec: 'Cisco Viptela and Meraki MX device inventory',
  alerts: 'AIOps alerts raised on Cisco Viptela and Meraki devices',
  reach: 'Device reachability and status from vManage and Meraki Dashboard',
  health: 'Device status, certificates, CPU and memory from vManage and Meraki Dashboard',
  control: 'vManage control connections and BFD sessions',
  tunnels: 'vManage tunnel statistics',
  routing: 'vManage OMP peers, BFD sessions and tunnel statistics',
  wanif: 'vManage transport (VPN 0) interfaces',
  resource: 'vManage CPU and memory readings',
  certs: 'Device certificates from vManage',
  capacity: 'vManage CPU core and memory readings',
  inventory: 'Cisco Viptela and Meraki MX device inventory',
  remediation: 'Auto-remediation runbook executions on SD-WAN devices'
};

/** Executive Summary KPI tooltips. */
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
