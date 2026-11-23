import { EChartsOption } from 'echarts';

export type SdwanViewType = 'chart' | 'table';
export type SdwanVendor = 'Cisco Viptela' | 'Cisco Meraki';
export type SdwanDeviceKind = 'Edge' | 'Controller';
/** Where a section's rows come from: an existing UnityOne API, or the isolated demo dataset. */
export type SdwanDataSource = 'live' | 'demo';

export interface SdwanFilters {
  manufacturer: string;
  type: string;
  model: string;
  range: string;
}

export interface SdwanOption {
  label: string;
  value: string;
}

export interface SdwanRangeOption extends SdwanOption {
  hours: number;
}

/** Vendor / type / model of one device; every section row is filtered through it. */
export interface SdwanDeviceRef {
  name: string;
  vendor: SdwanVendor;
  type: SdwanDeviceKind | null;
  model: string | null;
}

/* ---------------------------------------------------------------------------
 * Table cells and columns
 * ------------------------------------------------------------------------- */

export type SdwanCellKind = 'text' | 'pill' | 'dot' | 'sev' | 'bar' | 'meter2';

export interface SdwanCell {
  kind: SdwanCellKind;
  text: string;
  /** CSS suffix: pill-<tone>, sd-<tone>, sev-<tone>, txt-<tone>, fill-/val-<tone>. */
  tone?: string;
  /** Bar fill width in percent. */
  width?: number;
  caption?: string;
  title?: string;
}

export interface SdwanColumn<T = any> {
  key: string;
  label: string;
  sortable?: boolean;
  tip?: string;
  meter?: boolean;
  /** Sort value; defaults to row[key]. */
  sortValue?: (row: T) => string | number | null;
  cell: (row: T) => SdwanCell;
}

/* ---------------------------------------------------------------------------
 * KPIs and charts
 * ------------------------------------------------------------------------- */

export type SdwanStatTone = 'text-plain' | 'text-green' | 'text-danger' | 'text-warn' | '';

export interface SdwanStat {
  label: string;
  value: string | number;
  tone?: SdwanStatTone;
  tip?: string;
}

export interface SdwanExecKpi extends SdwanStat {
  status: string;
}

export interface SdwanChart {
  options: EChartsOption | null;
  /** Reason the chart cannot be drawn (shown instead of an empty chart). */
  unavailable?: string;
}

export interface SdwanChartDef<T = any> {
  title: string;
  tip: string;
  /** Takes a full-width row of its own (rendered taller). */
  full?: boolean;
  build: (rows: T[]) => SdwanChart;
}

export interface SdwanSectionDef<T = any> {
  id: string;
  title: string;
  searchPlaceholder: string;
  columns: SdwanColumn<T>[];
  stats: (rows: T[]) => SdwanStat[];
  charts: SdwanChartDef<T>[];
  /** Device names a row belongs to; the global filters keep the row when its first device matches. */
  deviceOf: (row: T) => string;
}

/** A section with its filtered rows, ready for the section widget. */
export interface SdwanSectionView<T = any> {
  def: SdwanSectionDef<T>;
  rows: T[];
  stats: SdwanStat[];
  source: SdwanDataSource;
  sourceNote: string;
  loading: boolean;
  error: boolean;
}

export interface SdwanChartCell {
  def: SdwanChartDef;
  chart: SdwanChart;
}

export interface SdwanChartRow {
  cols: number;
  items: SdwanChartCell[];
}

/* ---------------------------------------------------------------------------
 * Row shapes (one per section)
 * ------------------------------------------------------------------------- */

export interface SdwanAlertRow {
  sev: 'Critical' | 'Warning' | 'Informational';
  device: string;
  site: string;
  alert: string;
  cur: string;
  thr: string;
  /** Generated time, epoch ms. */
  gen: number;
  status: 'Active' | 'Acknowledged' | 'Cleared' | 'Closed';
}

export interface SdwanReachRow {
  name: string;
  site: string;
  last: string;
  reach: string;
  resp: string;
  state: string;
  uptime: number | null;
  avail: number;
}

export interface SdwanHealthRow {
  name: string;
  vendor: SdwanVendor;
  type: string;
  model: string;
  site: string;
  ip: string;
  dstatus: string;
  reach: string;
  uptime: number | null;
  cert: string;
  ctrl: string;
  cpu: number | null;
  mem: number | null;
  disk: number | null;
  health: string;
}

export interface SdwanControlRow {
  name: string;
  vendor: SdwanVendor;
  conn: string;
  vmanage: string;
  vsmart: string;
  vbond: string;
  autovpn: string;
  bfd: string;
  certv: string;
  overall: string;
}

export interface SdwanTunnelRow {
  tunnel: string;
  src: string;
  dst: string;
  color: string;
  encap: string;
  state: string;
  lat: number;
  jit: number;
  loss: number;
  tput: string;
  sla: string;
  health: string;
}

export interface SdwanRoutingRow {
  name: string;
  color: string;
  omp: number;
  bfd: string;
  tunnel: string;
  lat: number | null;
  jit: number | null;
  loss: number;
  status: string;
}

export interface SdwanWanIfRow {
  name: string;
  intf: string;
  itype: string;
  role: string;
  ip: string;
  admin: string;
  oper: string;
  speed: string;
  inT: string;
  outT: string;
  inP: string;
  outP: string;
  drops: number;
  errs: number;
  util: number;
}

export interface SdwanResourceRow {
  name: string;
  vendor: SdwanVendor;
  cpu: number;
  cores: number;
  load: string;
  memUsed: string;
  mem: number;
  diskUsed: string;
  disk: number;
  procs: number;
  health: string;
  /** Days since last reboot (cross-referenced from System Capacity). */
  uptime: number | null;
}

export interface SdwanCertRow {
  name: string;
  vendor: SdwanVendor;
  status: string;
  issuer: string;
  /** Valid-from / expiry: epoch ms, or null with a text label (Auto Managed / N/A). */
  from: number | null;
  expiry: number | null;
  dateLabel: string;
  days: number | null;
  renew: 'Yes' | 'No';
}

export interface SdwanCapacityRow {
  name: string;
  totMem: number;
  usedMem: number;
  totDisk: number;
  usedDisk: number;
  cores: number;
  procs: number;
  uptime: number | null;
  memPct: number;
  diskPct: number;
}

export interface SdwanInventoryRow {
  name: string;
  vendor: SdwanVendor;
  model: string;
  type: string;
  site: string;
  region: string;
  wan: string;
  lan: string;
  sw: string;
  serial: string;
  /** Seconds since the last sync; null when unknown. */
  syncAge: number | null;
}

export interface SdwanRemediationAction {
  name: string;
  count: number;
  color: string;
}

export interface SdwanRemediation {
  successful: number;
  failed: number;
  avgMinutes: number;
  actions: SdwanRemediationAction[];
}

/** Every dataset the dashboard renders, after source selection. */
export interface SdwanDatasets {
  devices: SdwanDeviceRef[];
  alerts: SdwanAlertRow[];
  reach: SdwanReachRow[];
  health: SdwanHealthRow[];
  control: SdwanControlRow[];
  tunnels: SdwanTunnelRow[];
  routing: SdwanRoutingRow[];
  wanif: SdwanWanIfRow[];
  resource: SdwanResourceRow[];
  certs: SdwanCertRow[];
  capacity: SdwanCapacityRow[];
  inventory: SdwanInventoryRow[];
}

/* ---------------------------------------------------------------------------
 * Existing UnityOne API payloads (customer/viptela/devices, customer/meraki/devices)
 * ------------------------------------------------------------------------- */

export interface SdwanUsage {
  available?: number;
  consumed?: number;
  unit?: string;
}

export interface ViptelaDeviceApi {
  uuid: string;
  name: string;
  chassis_number: string;
  reachability: string;
  vsmart_control: string;
  bfd: string;
  health: string;
  site_id: string;
  system_ip: string;
  device_type: string;
  device_model: string;
  software_version: string;
  cpu_load: SdwanUsage | null;
  memory_utilization: SdwanUsage | null;
  board_serial_number: string;
  total_cpu_count: number;
  uptime: string;
  validity: string;
  certificate_expiration_date: string;
  certificate_expiration_status: string;
  certificate_validity: string;
  last_updated: string;
}

export interface MerakiDeviceApi {
  uuid: string;
  name: string;
  device_model: string;
  device_serial: string;
  device_status: string;
  device_ip: string;
  device_product_type: string;
  firmware: string;
  configuration_updated_at: string;
  meraki_network_name: string;
  meraki_organization_name: string;
}

/** Live device records mapped from the existing APIs. */
export interface SdwanLiveDevice extends SdwanDeviceRef {
  deviceType: string | null;
  typeLabel: string;
  site: string | null;
  ip: string | null;
  lanIp: string | null;
  status: string;
  reach: string;
  uptimeDays: number | null;
  cert: string;
  certExpiry: number | null;
  certDays: number | null;
  ctrl: string;
  cpu: number | null;
  mem: number | null;
  health: string;
  sw: string | null;
  serial: string | null;
  syncAge: number | null;
}
