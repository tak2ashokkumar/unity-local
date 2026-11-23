/**
 * Section definitions for the SD-WAN dashboard: table columns, KPI strip and charts
 * for each of the 11 monitoring sections (mockup SECTIONS). Pure functions of the rows,
 * so they work the same for live API rows and demo rows.
 */
import {
  barChart, donutChart, gaugeChart, ganttChart, heatmapChart, lineChart, lollipopChart, radarChart, scatterChart,
  STATUS_FMT, STATUS_PIECES
} from './sdwan-dashboard-charts';
import {
  SDWAN_AVAIL_OK, SDWAN_AVAIL_WARN, SDWAN_COLORS as C, SDWAN_LATENCY_TIP, SDWAN_LOSS_TIP, SDWAN_PILL_TONES,
  SDWAN_SERIES_COLORS, SDWAN_UTIL_CRIT, SDWAN_UTIL_TIP, SDWAN_UTIL_WARN
} from './sdwan-dashboard.const';
import {
  SdwanAlertRow, SdwanCapacityRow, SdwanCell, SdwanCertRow, SdwanChart, SdwanControlRow, SdwanHealthRow,
  SdwanInventoryRow, SdwanReachRow, SdwanResourceRow, SdwanRoutingRow, SdwanSectionDef, SdwanTunnelRow, SdwanWanIfRow
} from './sdwan-dashboard.type';

/* =========================================================================
 * Helpers
 * ========================================================================= */

type Pred<V> = V | ((value: V) => boolean);

export function cnt<T, K extends keyof T>(rows: T[], key: K, match: Pred<T[K]>): number {
  return rows.filter(r => typeof match === 'function' ? (match as (v: T[K]) => boolean)(r[key]) : r[key] === match).length;
}

function nums<T>(rows: T[], key: keyof T): number[] {
  return rows.map(r => r[key] as unknown as number).filter(v => typeof v === 'number' && !isNaN(v));
}

/** Mean of the non-null values, one decimal; null when nothing was measured. */
export function avg<T>(rows: T[], key: keyof T): number | null {
  const v = nums(rows, key);
  return v.length ? Math.round(v.reduce((s, x) => s + x, 0) / v.length * 10) / 10 : null;
}

export function sum<T>(rows: T[], key: keyof T): number {
  return nums(rows, key).reduce((s, x) => s + x, 0);
}

const pctOrNa = (v: number | null) => v == null ? 'N/A' : v + '%';
const distinct = <T>(values: T[]) => [...new Set(values)];
export const pctTone = (p: number) => p < SDWAN_UTIL_WARN ? 'ok' : (p < SDWAN_UTIL_CRIT ? 'warn' : 'crit');
const heat = (v: number) => v >= SDWAN_UTIL_CRIT ? C.red : v >= SDWAN_UTIL_WARN ? C.orange : C.green;
const healthColor = (h: string) => h === 'Healthy' ? C.green : h === 'Warning' ? C.orange : h === 'Critical' ? C.red : C.grey;
const scoreColor = (s: number) => s >= 80 ? C.green : s >= 60 ? C.orange : C.red;
const lossTone = (l: number) => l >= 1 ? 'crit' : l > 0.1 ? 'warn' : 'ok';
const latTone = (ms: number) => ms > 60 ? 'crit' : ms > 30 ? 'warn' : 'ok';
const jitTone = (ms: number) => ms > 20 ? 'crit' : ms > 10 ? 'warn' : 'ok';
const certDaysOf = (s: string) => { const m = /(\d+)\s*Days/.exec(s); return m ? +m[1] : 0; };
const mbps = (s: string) => { const n = parseFloat(s); return /Gbps/.test(s) ? n * 1000 : n; };
const uptimeText = (days: number | null) => days == null ? '—' : `${days} Days`;
const gb = (v: number, digits: number) => `${v.toFixed(digits)} GB`;
const gbInt = (v: number) => `${Math.round(v * 100) / 100} GB`;

export const shortName = (n: string) => n.replace(/-vEdge-01$/, '').replace(/-cEdge-01$/, '')
  .replace(/^MX(\d+)-/, 'MX$1 ').replace(/Branch/, 'Br');
const shortIntf = (i: string) => i.replace('TenGigabitEthernet', 'TenGi').replace('GigabitEthernet', 'Gi');

/** Status value to a 0-100 score for the status matrices (mockup scoreOf). */
const SCORE: { [status: string]: number | null } = {
  'Up': 100, 'Online': 100, 'Connected': 100, 'Dashboard Connected': 100, 'Reachable': 100,
  'Success': 100, 'Valid': 100, 'Optimal': 100, 'Healthy': 100, 'Cloud Managed': 85, 'No': 100,
  'Warning': 50, 'Partial': 50, 'Degraded': 50, 'High Latency': 50, 'Expiring Soon': 50,
  'Down': 0, 'Offline': 0, 'Unreachable': 0, 'Request Timed Out': 0, 'Expired': 0, 'Invalid': 0,
  'Critical': 0, 'Yes': 0, 'N/A': null
};
const scoreOf = (v: string): number | null => SCORE[v] === undefined ? null : SCORE[v];

/** Keeps heatmap cells that have a value. */
const cells = (list: [number, number, number | null][]) =>
  list.filter(c => c[2] != null) as [number, number, number][];

/** Distinct category labels: repeated labels get the device appended. */
function uniqueLabels(labels: string[], suffixes: string[]): string[] {
  const seen: { [label: string]: number } = {};
  labels.forEach(l => seen[l] = (seen[l] || 0) + 1);
  return labels.map((l, i) => seen[l] > 1 ? `${l} · ${suffixes[i]}` : l);
}

/* ---------------- cells ---------------- */

export const txt = (text: string | number, tone?: string, title?: string): SdwanCell =>
  ({ kind: 'text', text: text == null ? '' : String(text), tone, title });
export const na = (): SdwanCell => txt('N/A', 'mute');
export const pill = (t: string): SdwanCell => ({ kind: 'pill', text: t, tone: SDWAN_PILL_TONES[t] || 'mute' });
export const dot = (t: string): SdwanCell =>
  ({ kind: 'dot', text: t, tone: t === 'Up' ? 'up' : t === 'Down' ? 'down' : t === 'Degraded' ? 'warn' : 'na' });
const stateDot = (t: string): SdwanCell => ({
  kind: 'dot', text: t,
  tone: ({ Up: 'up', Online: 'up', Warning: 'warn', Offline: 'down', Down: 'down' } as any)[t] || 'na'
});
const sev = (s: string): SdwanCell =>
  ({ kind: 'sev', text: s, tone: s === 'Critical' ? 'critical' : s === 'Warning' ? 'warning' : 'info' });

/** Utilization meter (lower is better). */
export function bar(p: number | null, suffix = '%'): SdwanCell {
  if (p == null || isNaN(p)) {
    return na();
  }
  return { kind: 'bar', text: `${p}${suffix}`, tone: pctTone(p), width: Math.max(5, Math.min(100, p)), title: `${p}${suffix}` };
}

/** Availability meter (higher is better; scale 95-100%). */
function barUp(p: number | null): SdwanCell {
  if (p == null || isNaN(p)) {
    return na();
  }
  const tone = p >= SDWAN_AVAIL_OK ? 'ok' : p >= SDWAN_AVAIL_WARN ? 'warn' : 'crit';
  const width = Math.round(Math.max(8, Math.min(100, (p - 95) / 5 * 100)) * 10) / 10;
  return { kind: 'bar', text: `${p.toFixed(2)}%`, tone, width, title: `${p.toFixed(2)}% available` };
}

function meter2(pct: number, caption: string, detail: string): SdwanCell {
  return { kind: 'meter2', text: `${pct}%`, tone: pctTone(pct), width: Math.max(5, Math.min(100, pct)), caption, title: detail };
}

export function formatAge(seconds: number | null): string {
  if (seconds == null) {
    return 'N/A';
  }
  if (seconds < 5) {
    return 'Just Now';
  }
  if (seconds < 60) {
    return `${Math.round(seconds)} sec ago`;
  }
  if (seconds < 3600) {
    return `${Math.floor(seconds / 60)} min ago`;
  }
  if (seconds < 86400) {
    const h = Math.floor(seconds / 3600);
    return `${h} hour${h > 1 ? 's' : ''} ago`;
  }
  const d = Math.floor(seconds / 86400);
  return `${d} day${d > 1 ? 's' : ''} ago`;
}

export function formatDate(ms: number): string {
  return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
}

export function formatDateTime(ms: number): string {
  const d = new Date(ms);
  return `${formatDate(ms)} ${d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}`;
}

const chart = (options: SdwanChart['options']): SdwanChart => ({ options });
const unavailable = (reason: string): SdwanChart => ({ options: null, unavailable: reason });

/* =========================================================================
 * 1. Alerts & Threshold Violations
 * ========================================================================= */

const ALERT_BUCKETS: [string, number, number][] = [['< 30 min', 0, 30], ['30-60 min', 30, 60], ['1-2 hr', 60, 120], ['2 hr+', 120, Infinity]];

export const ALERTS_SECTION: SdwanSectionDef<SdwanAlertRow> = {
  id: 'alerts', title: 'Alerts & Threshold Violations', searchPlaceholder: 'Search alerts & threshold violations...',
  deviceOf: r => r.device,
  columns: [
    {
      key: 'sev', label: 'Severity', sortable: false, cell: r => sev(r.sev),
      tip: 'Red = Critical (needs immediate attention) · Orange = Warning · Blue = Informational.'
    },
    { key: 'device', label: 'Device', cell: r => txt(r.device) },
    { key: 'site', label: 'Site', cell: r => txt(r.site) },
    { key: 'alert', label: 'Alert Type', cell: r => txt(r.alert) },
    { key: 'cur', label: 'Current Value', cell: r => txt(r.cur, r.sev === 'Critical' ? 'crit' : r.sev === 'Warning' ? 'warn' : undefined) },
    { key: 'thr', label: 'Threshold', cell: r => r.thr === 'N/A' ? na() : txt(r.thr) },
    { key: 'gen', label: 'Generated Time', cell: r => txt(formatDateTime(r.gen)) },
    {
      key: 'status', label: 'Status', cell: r => pill(r.status),
      tip: 'Active = unresolved · Acknowledged = seen by an operator · Cleared/Closed = resolved.'
    }
  ],
  stats: rows => [
    { label: 'Total Alerts', value: rows.length, tone: 'text-plain', tip: 'All alerts and threshold violations currently on record.' },
    { label: 'Critical', value: cnt(rows, 'sev', 'Critical'), tone: 'text-danger', tip: 'Alerts requiring immediate attention.' },
    { label: 'Warning', value: cnt(rows, 'sev', 'Warning'), tone: 'text-warn', tip: 'Alerts worth reviewing but not yet service-impacting.' },
    { label: 'Informational', value: cnt(rows, 'sev', 'Informational'), tip: 'Alerts logged for awareness only; no action required.' },
    { label: 'Active', value: cnt(rows, 'status', 'Active'), tone: 'text-danger', tip: 'Alerts still open and unresolved.' },
    { label: 'Acknowledged', value: cnt(rows, 'status', 'Acknowledged'), tone: 'text-warn', tip: 'Alerts an operator has seen and is working, but not yet cleared.' },
    {
      label: 'Cleared / Closed', value: cnt(rows, 'status', 'Cleared') + cnt(rows, 'status', 'Closed'), tone: 'text-green',
      tip: 'Alerts that have been resolved, either automatically (Cleared) or manually (Closed).'
    },
    { label: 'Devices Affected', value: distinct(rows.map(r => r.device)).length, tone: 'text-plain', tip: 'Distinct devices that have raised at least one alert.' }
  ],
  charts: [
    {
      title: 'Alerts by Severity', tip: 'Share of alerts at each severity level.',
      build: rows => chart(donutChart([
        { name: 'Critical', value: cnt(rows, 'sev', 'Critical'), color: C.red },
        { name: 'Warning', value: cnt(rows, 'sev', 'Warning'), color: C.orange },
        { name: 'Informational', value: cnt(rows, 'sev', 'Informational'), color: C.blue }
      ], { center: rows.length + '\nAlerts' }))
    },
    {
      title: 'Alerts by Status', tip: 'Where each alert sits in the response lifecycle: Active, Acknowledged, Cleared or Closed.',
      build: rows => chart(donutChart([
        { name: 'Active', value: cnt(rows, 'status', 'Active'), color: C.red },
        { name: 'Acknowledged', value: cnt(rows, 'status', 'Acknowledged'), color: C.orange },
        { name: 'Cleared', value: cnt(rows, 'status', 'Cleared'), color: C.blue },
        { name: 'Closed', value: cnt(rows, 'status', 'Closed'), color: C.grey }
      ], { center: 'Status' }))
    },
    {
      title: 'Alerts Over Time', tip: 'Alert volume bucketed by how recently each was generated.',
      build: rows => {
        const now = Date.now();
        const minsAgo = (r: SdwanAlertRow) => (now - r.gen) / 60000;
        return chart(barChart(ALERT_BUCKETS.map(b => b[0]), [{
          name: 'Alerts', color: C.orange,
          data: ALERT_BUCKETS.map(b => rows.filter(r => { const m = minsAgo(r); return m >= b[1] && m < b[2]; }).length)
        }], { label: true }));
      }
    },
    {
      title: 'Alerts by Device', tip: 'Which devices are generating the most alerts.',
      build: rows => {
        const keys = distinct(rows.map(r => r.device));
        return chart(barChart(keys.map(shortName), [{ name: 'Alerts', data: keys.map(k => cnt(rows, 'device', k)), color: C.navy }],
          { horizontal: true, label: true }));
      }
    },
    {
      title: 'Alerts by Site', tip: 'Which sites are generating the most alerts.',
      build: rows => {
        const keys = distinct(rows.map(r => r.site));
        return chart(barChart(keys, [{ name: 'Alerts', data: keys.map(k => cnt(rows, 'site', k)), color: C.purple }],
          { horizontal: true, label: true }));
      }
    }
  ]
};

/* =========================================================================
 * 2. Device Reachability
 * ========================================================================= */

export const REACH_SECTION: SdwanSectionDef<SdwanReachRow> = {
  id: 'reach', title: 'Device Reachability', searchPlaceholder: 'Search device reachability...',
  deviceOf: r => r.name,
  columns: [
    { key: 'name', label: 'Device', sortable: false, cell: r => txt(r.name) },
    { key: 'site', label: 'Site', cell: r => txt(r.site) },
    { key: 'last', label: 'Last Seen', cell: r => txt(r.last) },
    {
      key: 'reach', label: 'Reachability', cell: r => pill(r.reach),
      tip: 'Green = responding to management-plane polling right now. Red = not responding.'
    },
    { key: 'resp', label: 'Response Status', cell: r => pill(r.resp) },
    { key: 'state', label: 'Device State', cell: r => stateDot(r.state) },
    { key: 'uptime', label: 'Uptime', cell: r => txt(uptimeText(r.uptime)) },
    {
      key: 'avail', label: 'Availability', meter: true, cell: r => barUp(r.avail),
      tip: 'Rolling availability percentage. Green ≥ 99.5% · Orange 98-99.5% · Red below 98%.'
    }
  ],
  stats: rows => {
    const av = nums(rows, 'avail');
    return [
      { label: 'Devices Polled', value: rows.length, tone: 'text-plain', tip: 'Devices actively checked for management-plane reachability.' },
      { label: 'Reachable', value: cnt(rows, 'reach', 'Reachable'), tone: 'text-green', tip: 'Devices currently responding to reachability polling.' },
      { label: 'Unreachable', value: cnt(rows, 'reach', 'Unreachable'), tone: 'text-danger', tip: 'Devices not responding to polling.' },
      {
        label: 'Availability (Avg)', value: (av.length ? (av.reduce((s, v) => s + v, 0) / av.length).toFixed(2) : 0) + '%',
        tone: 'text-green', tip: 'Fleet-wide average rolling availability.'
      },
      {
        label: 'Lowest Availability', value: (av.length ? Math.min(...av).toFixed(2) : 0) + '%', tone: 'text-danger',
        tip: 'The single worst-performing device by availability.'
      },
      {
        label: 'Response Issues', value: cnt(rows, 'resp', v => v !== 'Success'), tone: 'text-warn',
        tip: 'Devices returning high latency or request timeouts on the last check.'
      }
    ];
  },
  charts: [
    {
      title: 'Device Availability Overview', tip: 'Fleet-wide average availability against a 95-100% scale.',
      build: rows => {
        const av = nums(rows, 'avail');
        const a = av.length ? av.reduce((s, v) => s + v, 0) / av.length : 0;
        return chart(gaugeChart(+a.toFixed(2), {
          min: 95, max: 100, splitNumber: 5, name: 'Fleet Availability (Avg)',
          bands: [[0.6, C.red], [0.8, C.orange], [1, C.green]],
          valueColor: a >= SDWAN_AVAIL_OK ? C.green : a >= SDWAN_AVAIL_WARN ? C.orange : C.red
        }));
      }
    },
    {
      title: 'Response Health Matrix', tip: 'Reachability, response and device-state status per device in one grid.',
      build: rows => chart(heatmapChart(['Reachability', 'Response', 'Device State'], rows.map(r => shortName(r.name)),
        cells(rows.flatMap((r, y) => [[0, y, scoreOf(r.reach)], [1, y, scoreOf(r.resp)], [2, y, scoreOf(r.state)]] as [number, number, number | null][])),
        { pieces: STATUS_PIECES, cellFmt: STATUS_FMT, fmt: STATUS_FMT }))
    },
    {
      title: 'Availability vs Uptime', tip: 'Each dot is a device: X is days of uptime, Y is availability %.',
      build: rows => chart(scatterChart(rows.map(r => ({
        x: r.uptime || 0, y: r.avail, size: 1, label: r.name,
        group: r.reach, color: r.reach === 'Reachable' ? C.green : C.red
      })), { xName: 'Uptime (days)', yName: 'Availability %', yUnit: '%', yMin: 95, yMax: 100.2, sizeScale: () => 13 }))
    },
    {
      title: 'Reachability Status', tip: 'Share of devices currently reachable vs unreachable.',
      build: rows => chart(donutChart([
        { name: 'Reachable', value: cnt(rows, 'reach', 'Reachable'), color: C.green },
        { name: 'Unreachable', value: cnt(rows, 'reach', 'Unreachable'), color: C.red }
      ], { center: rows.length + '\nDevices' }))
    },
    {
      title: 'Uptime by Device', tip: 'Days since last reboot per device.',
      build: rows => chart(lollipopChart(rows.map(r => shortName(r.name)), rows.map(r => r.uptime || 0),
        { unit: 'days', suffix: 'd', colorFn: v => v === 0 ? C.red : v < 120 ? C.orange : C.green }))
    },
    {
      title: 'Device Response Status', tip: 'Outcome counts (Success / High Latency / Timed Out) grouped by device state.',
      build: rows => {
        const resp = ['Success', 'High Latency', 'Request Timed Out'];
        const states: [string, string][] = [['Up', C.green], ['Online', C.blue], ['Warning', C.orange], ['Offline', C.red]];
        return chart(barChart(['Success', 'High Latency', 'Timed Out'], states.map(([s, c]) => ({
          name: s, stack: 'r', color: c,
          data: resp.map(x => rows.filter(r => r.resp === x && r.state === s).length)
        })), { legend: true, rotate: 0, label: true }));
      }
    }
  ]
};

/* =========================================================================
 * 3. SD-WAN Device Health
 * ========================================================================= */

const HEALTH_STATES = ['Healthy', 'Warning', 'Critical'];

export const HEALTH_SECTION: SdwanSectionDef<SdwanHealthRow> = {
  id: 'health', title: 'SD-WAN Device Health', searchPlaceholder: 'Search sd-wan device health...',
  deviceOf: r => r.name,
  columns: [
    { key: 'name', label: 'Device Name', sortable: false, cell: r => txt(r.name) },
    { key: 'vendor', label: 'Vendor', cell: r => txt(r.vendor) },
    { key: 'type', label: 'Device Type', cell: r => r.type ? txt(r.type) : na() },
    { key: 'model', label: 'Model', cell: r => r.model ? txt(r.model) : na() },
    { key: 'site', label: 'Site', cell: r => r.site ? txt(r.site) : na() },
    { key: 'ip', label: 'Management IP', cell: r => r.ip ? txt(r.ip) : na() },
    { key: 'dstatus', label: 'Device Status', cell: r => dot(r.dstatus) },
    { key: 'reach', label: 'Reachability', cell: r => pill(r.reach) },
    { key: 'uptime', label: 'Uptime', cell: r => txt(uptimeText(r.uptime)) },
    { key: 'cert', label: 'Certificate', cell: r => pill(r.cert) },
    { key: 'ctrl', label: 'Control Connections', cell: r => r.ctrl === 'N/A' ? na() : txt(r.ctrl) },
    { key: 'cpu', label: 'CPU %', meter: true, cell: r => bar(r.cpu), tip: SDWAN_UTIL_TIP },
    { key: 'mem', label: 'Memory %', meter: true, cell: r => bar(r.mem), tip: SDWAN_UTIL_TIP },
    { key: 'disk', label: 'Disk %', meter: true, cell: r => bar(r.disk), tip: SDWAN_UTIL_TIP },
    {
      key: 'health', label: 'Health', cell: r => pill(r.health),
      tip: 'Rolled-up status combining CPU, Memory and Disk into Healthy / Warning / Critical.'
    }
  ],
  stats: rows => [
    { label: 'Total Devices', value: rows.length, tone: 'text-plain', tip: 'Total SD-WAN devices with a health status being tracked.' },
    { label: 'Healthy', value: cnt(rows, 'health', 'Healthy'), tone: 'text-green', tip: 'Devices with CPU, memory and disk all within normal operating range.' },
    { label: 'Warning', value: cnt(rows, 'health', 'Warning'), tone: 'text-warn', tip: 'Devices with at least one resource metric elevated.' },
    { label: 'Critical', value: cnt(rows, 'health', 'Critical'), tone: 'text-danger', tip: 'Devices with a resource metric at a critical level.' },
    { label: 'Reachable', value: cnt(rows, 'reach', 'Reachable') + ' / ' + rows.length, tip: 'Devices currently responding to reachability checks.' },
    { label: 'CPU Utilization (Avg)', value: pctOrNa(avg(rows, 'cpu')), tip: 'Fleet-wide average CPU utilization across all devices.' },
    { label: 'Memory Utilization (Avg)', value: pctOrNa(avg(rows, 'mem')), tip: 'Fleet-wide average memory utilization across all devices.' },
    { label: 'Disk Utilization (Avg)', value: pctOrNa(avg(rows, 'disk')), tip: 'Fleet-wide average disk utilization across all devices.' }
  ],
  charts: [
    {
      title: 'SD-WAN Device Health Matrix', tip: 'Each dot is one device: X is CPU %, Y is Memory %, dot size is Disk %.',
      build: rows => {
        const v = rows.filter(r => r.cpu != null && r.mem != null);
        if (!v.length) {
          return unavailable('CPU and memory readings are not collected for the devices in scope.');
        }
        return chart(scatterChart(v.map(r => ({
          x: r.cpu, y: r.mem, size: r.disk, label: r.name, group: r.health, color: healthColor(r.health)
        })), {
          xName: 'CPU %', yName: 'Memory %', xUnit: '%', yUnit: '%', sizeName: 'Disk %',
          xMax: 100, yMax: 100, sizeScale: d => 8 + (d == null ? 24 : d) / 6
        }));
      }
    },
    {
      title: 'Resource Utilization by Device', tip: 'CPU, Memory and Disk utilization side by side for every device.',
      build: rows => {
        const v = rows.filter(r => r.cpu != null || r.mem != null || r.disk != null);
        if (!v.length) {
          return unavailable('CPU, memory and disk readings are not collected for the devices in scope.');
        }
        return chart(lineChart(v.map(r => shortName(r.name)), [
          { name: 'CPU %', data: v.map(r => r.cpu), color: C.blue },
          { name: 'Memory %', data: v.map(r => r.mem), color: C.orange },
          { name: 'Disk %', data: v.map(r => r.disk), color: C.purple }
        ], { unit: '%', max: 100, area: true }));
      }
    },
    {
      title: 'Device Health Distribution', tip: 'Share of the fleet in each health state: Healthy, Warning, or Critical.',
      build: rows => {
        const slices = [
          { name: 'Healthy', value: cnt(rows, 'health', 'Healthy'), color: C.green },
          { name: 'Warning', value: cnt(rows, 'health', 'Warning'), color: C.orange },
          { name: 'Critical', value: cnt(rows, 'health', 'Critical'), color: C.red }
        ];
        const unknown = cnt(rows, 'health', v => !HEALTH_STATES.includes(v));
        if (unknown) {
          slices.push({ name: 'Unknown', value: unknown, color: C.grey });
        }
        return chart(donutChart(slices, { center: rows.length + '\nDevices' }));
      }
    },
    {
      title: 'SD-WAN Health Score', tip: 'A single 0-100 score weighting Healthy devices highest, Warning devices partially.',
      build: rows => {
        const known = rows.filter(r => HEALTH_STATES.includes(r.health));
        const score = known.length ? Math.round((cnt(known, 'health', 'Healthy') * 100 +
          cnt(known, 'health', 'Warning') * 55) / known.length) : 0;
        return chart(gaugeChart(score, { name: 'Fleet Health Score', valueColor: scoreColor(score) }));
      }
    },
    {
      title: 'Site-wise Device Health', tip: 'CPU, Memory and Disk utilization per device, grouped by site.',
      build: rows => {
        const v = rows.filter(r => r.cpu != null || r.mem != null || r.disk != null);
        if (!v.length) {
          return unavailable('CPU, memory and disk readings are not collected for the devices in scope.');
        }
        const labels = uniqueLabels(v.map(r => r.site || 'N/A'), v.map(r => shortName(r.name)));
        return chart(heatmapChart(['CPU %', 'Memory %', 'Disk %'], labels,
          cells(v.flatMap((r, y) => [[0, y, r.cpu], [1, y, r.mem], [2, y, r.disk]] as [number, number, number | null][])),
          { unit: '%', min: 0, max: 100 }));
      }
    },
    {
      title: 'Device Uptime Analysis', tip: 'Days since last reboot per device.',
      build: rows => {
        // A device that is down shows 0 days, as in the mockup; unknown uptime is left out.
        const v = rows.filter(r => r.uptime != null || r.dstatus === 'Down');
        if (!v.length) {
          return unavailable('Uptime is not collected for the devices in scope.');
        }
        return chart(lollipopChart(v.map(r => shortName(r.name)), v.map(r => r.uptime || 0),
          { unit: 'days', suffix: 'd', colorFn: x => x === 0 ? C.red : x < 120 ? C.orange : C.green }));
      }
    }
  ]
};

/* =========================================================================
 * 4. Control Plane Status
 * ========================================================================= */

const CONTROLLERS: ('vmanage' | 'vsmart' | 'vbond')[] = ['vmanage', 'vsmart', 'vbond'];
const bfdParts = (bfd: string) => {
  const [up, total] = bfd.split('/');
  return { up: parseInt(up, 10), total: parseInt(total, 10) };
};

export const CONTROL_SECTION: SdwanSectionDef<SdwanControlRow> = {
  id: 'control', title: 'Control Plane Status', searchPlaceholder: 'Search control plane status...',
  deviceOf: r => r.name,
  columns: [
    { key: 'name', label: 'Device', sortable: false, cell: r => txt(r.name) },
    { key: 'vendor', label: 'Vendor', cell: r => txt(r.vendor) },
    { key: 'conn', label: 'Controller Connection', cell: r => pill(r.conn) },
    { key: 'vmanage', label: 'vManage', cell: r => dot(r.vmanage), tip: 'Green dot = session Up, Red = Down, Grey = not applicable.' },
    { key: 'vsmart', label: 'vSmart', cell: r => dot(r.vsmart), tip: 'Green dot = session Up, Red = Down, Grey = not applicable.' },
    { key: 'vbond', label: 'vBond', cell: r => dot(r.vbond), tip: 'Green dot = session Up, Red = Down, Grey = not applicable.' },
    { key: 'autovpn', label: 'AutoVPN Status', cell: r => r.autovpn === 'N/A' ? na() : pill(r.autovpn) },
    { key: 'bfd', label: 'BFD Sessions', cell: r => r.bfd === 'N/A' ? na() : txt(r.bfd) },
    {
      key: 'certv', label: 'Certificate Validity',
      tip: 'Green = valid · Orange = expiring soon · Red = expired · Grey = cloud-managed.',
      cell: r => txt(r.certv, /Expired/.test(r.certv) ? 'crit' : /Expiring/.test(r.certv) ? 'warn' : /Cloud/.test(r.certv) ? 'mute' : 'ok')
    },
    {
      key: 'overall', label: 'Overall Status', cell: r => pill(r.overall),
      tip: 'Rolled-up read combining controller connectivity and certificate validity.'
    }
  ],
  stats: rows => [
    { label: 'Devices in Fabric', value: rows.length, tone: 'text-plain', tip: 'Devices participating in the SD-WAN control plane.' },
    {
      label: 'Fully Connected', value: cnt(rows, 'conn', 'Connected') + cnt(rows, 'conn', 'Dashboard Connected'), tone: 'text-green',
      tip: 'Devices with a complete, healthy connection to their controllers.'
    },
    { label: 'Partial Connection', value: cnt(rows, 'conn', 'Partial'), tone: 'text-warn', tip: 'Devices connected to some but not all of their expected controllers.' },
    { label: 'vManage Up', value: cnt(rows, 'vmanage', 'Up'), tip: 'Devices with an active session to the vManage orchestration controller.' },
    { label: 'vSmart Up', value: cnt(rows, 'vsmart', 'Up'), tip: 'Devices with an active session to a vSmart controller.' },
    { label: 'vBond Up', value: cnt(rows, 'vbond', 'Up'), tip: 'Devices with an active session to vBond orchestrator.' },
    { label: 'AutoVPN Degraded', value: cnt(rows, 'autovpn', 'Degraded'), tone: 'text-warn', tip: 'Meraki devices whose AutoVPN overlay is degraded.' }
  ],
  charts: [
    {
      title: 'SD-WAN Control Plane Health', tip: 'vManage, vSmart, vBond and AutoVPN status per device in one grid.',
      build: rows => chart(heatmapChart(['vManage', 'vSmart', 'vBond', 'AutoVPN'], rows.map(r => shortName(r.name)),
        cells(rows.flatMap((r, y) => [
          [0, y, scoreOf(r.vmanage)], [1, y, scoreOf(r.vsmart)], [2, y, scoreOf(r.vbond)], [3, y, scoreOf(r.autovpn)]
        ] as [number, number, number | null][])),
        { pieces: STATUS_PIECES, cellFmt: STATUS_FMT, fmt: STATUS_FMT }))
    },
    {
      title: 'SD-WAN Component Status', tip: 'Up / Down / N-A count for each controller type across the fabric.',
      build: rows => chart(barChart(['vManage', 'vSmart', 'vBond'], [
        { name: 'Up', stack: 's', color: C.green, data: CONTROLLERS.map(k => cnt(rows, k, 'Up')) },
        { name: 'Down', stack: 's', color: C.red, data: CONTROLLERS.map(k => cnt(rows, k, 'Down')) },
        { name: 'N/A', stack: 's', color: C.grey, data: CONTROLLERS.map(k => cnt(rows, k, 'N/A')) }
      ], { legend: true, rotate: 0, label: true }))
    },
    {
      title: 'Certificate Validity Risk', tip: 'Days remaining before each device certificate expires.',
      build: rows => {
        const v = rows.filter(r => !/Cloud/.test(r.certv));
        if (!v.length) {
          return unavailable('All certificates in scope are cloud-managed.');
        }
        return chart(lollipopChart(v.map(r => shortName(r.name)), v.map(r => certDaysOf(r.certv)),
          { unit: 'days left', suffix: 'd', colorFn: d => d === 0 ? C.red : d < 30 ? C.orange : C.green }));
      }
    },
    {
      title: 'BFD Session Health', tip: 'BFD sessions up vs not-up per device.',
      build: rows => {
        const v = rows.filter(r => r.bfd !== 'N/A');
        if (!v.length) {
          return unavailable('No BFD sessions for the devices in scope (Meraki uses AutoVPN).');
        }
        return chart(barChart(v.map(r => shortName(r.name)), [
          { name: 'Sessions Up', stack: 'b', color: C.green, data: v.map(r => bfdParts(r.bfd).up) },
          { name: 'Not Up', stack: 'b', color: C.red, data: v.map(r => bfdParts(r.bfd).total - bfdParts(r.bfd).up) }
        ], { horizontal: true, legend: true }));
      }
    },
    {
      title: 'Control Plane Risk Analysis', tip: 'Each dot is a device: X is days until certificate expiry, Y is % of BFD sessions up.',
      build: rows => chart(scatterChart(rows.map(r => {
        const b = r.bfd === 'N/A' ? null : bfdParts(r.bfd);
        return {
          x: /Cloud/.test(r.certv) ? 365 : certDaysOf(r.certv),
          y: b && b.total ? Math.round(b.up / b.total * 100) : 100,
          size: 1, label: r.name, group: r.overall, color: healthColor(r.overall)
        };
      }), { xName: 'Cert Days Remaining', yName: 'BFD Sessions Up %', yUnit: '%', yMin: 0, yMax: 105, sizeScale: () => 13 }))
    },
    {
      title: 'SD-WAN Management Health Score', tip: 'Percentage of all controller sessions (fabric-wide) currently Up.',
      build: rows => {
        let ok = 0;
        let tot = 0;
        rows.forEach(r => CONTROLLERS.forEach(k => {
          if (r[k] !== 'N/A') {
            tot++;
            if (r[k] === 'Up') {
              ok++;
            }
          }
        }));
        const score = tot ? Math.round(ok / tot * 100) : 0;
        return chart(gaugeChart(score, { name: 'Controller Sessions Up', valueColor: scoreColor(score) }));
      }
    }
  ]
};

/* =========================================================================
 * 5. SD-WAN Tunnel Health
 * ========================================================================= */

const activeTunnels = (rows: SdwanTunnelRow[]) => rows.filter(r => r.state !== 'Down');

export const TUNNEL_SECTION: SdwanSectionDef<SdwanTunnelRow> = {
  id: 'tunnels', title: 'SD-WAN Tunnel Health', searchPlaceholder: 'Search sd-wan tunnel health...',
  deviceOf: r => r.src,
  columns: [
    { key: 'tunnel', label: 'Tunnel Name', sortable: false, cell: r => txt(r.tunnel) },
    { key: 'src', label: 'Source Device', cell: r => txt(r.src) },
    { key: 'dst', label: 'Destination Device', cell: r => txt(r.dst) },
    { key: 'color', label: 'Transport Color', cell: r => txt(r.color) },
    { key: 'encap', label: 'Encapsulation', cell: r => txt(r.encap) },
    { key: 'state', label: 'Tunnel State', cell: r => dot(r.state) },
    { key: 'lat', label: 'Latency', tip: SDWAN_LATENCY_TIP, cell: r => r.state === 'Down' ? txt('—', 'mute') : txt(`${r.lat} ms`, latTone(r.lat)) },
    {
      key: 'jit', label: 'Jitter', tip: 'Green: under 10ms · Orange: 10-20ms · Red: over 20ms.',
      cell: r => r.state === 'Down' ? txt('—', 'mute') : txt(`${r.jit} ms`, jitTone(r.jit))
    },
    { key: 'loss', label: 'Loss %', tip: SDWAN_LOSS_TIP, cell: r => txt(`${r.loss}%`, lossTone(r.loss)) },
    { key: 'tput', label: 'Throughput', sortValue: r => mbps(r.tput), cell: r => txt(r.tput) },
    { key: 'sla', label: 'SLA Class', tip: 'Business-Critical tunnels are held to tighter targets.', cell: r => txt(r.sla) },
    {
      key: 'health', label: 'Tunnel Health', cell: r => pill(r.health),
      tip: 'Rolled-up read combining tunnel state, latency, jitter and loss.'
    }
  ],
  stats: rows => {
    const active = activeTunnels(rows);
    return [
      { label: 'Total Tunnels', value: rows.length, tone: 'text-plain', tip: 'Overlay tunnels being monitored across the fabric.' },
      { label: 'Up', value: cnt(rows, 'state', 'Up'), tone: 'text-green', tip: 'Tunnels currently established and passing traffic.' },
      { label: 'Degraded', value: cnt(rows, 'state', 'Degraded'), tone: 'text-warn', tip: 'Tunnels up but with elevated latency, jitter or loss.' },
      { label: 'Down', value: cnt(rows, 'state', 'Down'), tone: 'text-danger', tip: 'Tunnels not currently established.' },
      { label: 'Latency (Avg)', value: (avg(active, 'lat') ?? 0) + ' ms', tip: 'Average latency across active tunnels.' },
      { label: 'Jitter (Avg)', value: (avg(active, 'jit') ?? 0) + ' ms', tip: 'Average jitter across active tunnels.' },
      { label: 'Business-Critical', value: cnt(rows, 'sla', 'Business-Critical'), tip: 'Tunnels carrying traffic held to the tightest SLA.' },
      { label: 'SLA Breaches', value: cnt(rows, 'health', v => v !== 'Healthy'), tone: 'text-danger', tip: 'Tunnels currently not meeting their health/SLA target.' }
    ];
  },
  charts: [
    {
      title: 'Latency by Tunnel (ms)', tip: 'Latency per tunnel; only tunnels currently up or degraded have a reading.',
      build: rows => {
        const v = activeTunnels(rows);
        if (!v.length) {
          return unavailable('No active tunnels for the selected filters.');
        }
        return chart(barChart(v.map(r => r.tunnel), [{
          name: 'Latency (ms)', data: v.map(r => r.lat), colorFn: x => x > 60 ? C.red : x > 30 ? C.orange : C.green
        }], { unit: 'ms' }));
      }
    },
    {
      title: 'Packet Loss by Tunnel (%)', tip: SDWAN_LOSS_TIP,
      build: rows => chart(barChart(rows.map(r => r.tunnel), [{
        name: 'Loss %', data: rows.map(r => r.loss), colorFn: x => x >= 1 ? C.red : x > 0.1 ? C.orange : C.green
      }], { unit: '%' }))
    },
    {
      title: 'Tunnel State', tip: 'Share of tunnels that are Up, Degraded, or Down.',
      build: rows => chart(donutChart([
        { name: 'Up', value: cnt(rows, 'state', 'Up'), color: C.green },
        { name: 'Degraded', value: cnt(rows, 'state', 'Degraded'), color: C.orange },
        { name: 'Down', value: cnt(rows, 'state', 'Down'), color: C.red }
      ], { center: rows.length + '\nTunnels' }))
    },
    {
      title: 'Tunnel Health by SLA Class', tip: 'Healthy / Warning / Critical tunnel counts split by SLA class.',
      build: rows => {
        const classes = distinct(rows.map(r => r.sla));
        const of = (cls: string, h: string) => rows.filter(r => r.sla === cls && r.health === h).length;
        return chart(barChart(classes, [
          { name: 'Healthy', stack: 'h', color: C.green, data: classes.map(c => of(c, 'Healthy')) },
          { name: 'Warning', stack: 'h', color: C.orange, data: classes.map(c => of(c, 'Warning')) },
          { name: 'Critical', stack: 'h', color: C.red, data: classes.map(c => of(c, 'Critical')) }
        ], { legend: true, rotate: 0, label: true }));
      }
    },
    {
      title: 'Tunnels by Transport Color', tip: 'How many tunnels ride each underlay transport.',
      build: rows => {
        const keys = distinct(rows.map(r => r.color));
        return chart(barChart(keys, [{ name: 'Tunnels', data: keys.map(k => cnt(rows, 'color', k)), color: C.cyan }],
          { horizontal: true, label: true }));
      }
    },
    {
      title: 'Latency & Jitter by Tunnel (ms)', full: true, tip: 'Latency and jitter side by side for every tunnel.',
      build: rows => chart(barChart(rows.map(r => r.tunnel), [
        { name: 'Latency', data: rows.map(r => r.lat), color: C.blue },
        { name: 'Jitter', data: rows.map(r => r.jit), color: C.orange }
      ], { legend: true, unit: 'ms', rotate: 22 }))
    }
  ]
};

/* =========================================================================
 * 6. Routing & Path Health
 * ========================================================================= */

const msText = (v: number | null) => v == null ? '—' : `${v} ms`;

export const ROUTING_SECTION: SdwanSectionDef<SdwanRoutingRow> = {
  id: 'routing', title: 'Routing & Path Health', searchPlaceholder: 'Search routing & path health...',
  deviceOf: r => r.name,
  columns: [
    { key: 'name', label: 'Device', sortable: false, cell: r => txt(r.name) },
    { key: 'color', label: 'Transport Color', cell: r => txt(r.color) },
    { key: 'omp', label: 'OMP Routes', cell: r => txt(r.omp) },
    { key: 'bfd', label: 'BFD Sessions Up', cell: r => txt(r.bfd) },
    { key: 'tunnel', label: 'Tunnel State', cell: r => dot(r.tunnel) },
    { key: 'lat', label: 'Latency', cell: r => txt(msText(r.lat)) },
    { key: 'jit', label: 'Jitter', cell: r => txt(msText(r.jit)) },
    { key: 'loss', label: 'Loss %', tip: SDWAN_LOSS_TIP, cell: r => txt(`${r.loss}%`, lossTone(r.loss)) },
    {
      key: 'status', label: 'Path Status', cell: r => pill(r.status),
      tip: 'Rolled-up read combining tunnel state, latency, jitter and loss.'
    }
  ],
  stats: rows => [
    { label: 'Paths Monitored', value: rows.length, tone: 'text-plain', tip: 'Overlay paths being tracked for routing and quality metrics.' },
    { label: 'Total OMP Routes', value: sum(rows, 'omp').toLocaleString(), tip: 'Combined OMP route count learned across all devices.' },
    { label: 'Optimal', value: cnt(rows, 'status', 'Optimal'), tone: 'text-green', tip: 'Paths performing within expected thresholds.' },
    { label: 'Warning', value: cnt(rows, 'status', 'Warning'), tone: 'text-warn', tip: 'Paths with an elevated quality metric.' },
    { label: 'Critical', value: cnt(rows, 'status', 'Critical'), tone: 'text-danger', tip: 'Paths breaching critical threshold.' },
    { label: 'Tunnels Up', value: cnt(rows, 'tunnel', 'Up') + ' / ' + rows.length, tip: 'Paths whose underlying tunnel is currently Up.' },
    {
      label: 'Peak Loss', value: (rows.length ? Math.max(...rows.map(r => r.loss)) : 0) + '%', tone: 'text-danger',
      tip: 'The single worst packet-loss reading across monitored paths.'
    }
  ],
  charts: [
    {
      title: 'OMP Routes by Device', tip: 'OMP routes learned per device.',
      build: rows => chart(barChart(rows.map(r => shortName(r.name)), [{ name: 'OMP Routes', data: rows.map(r => r.omp), color: C.navy }]))
    },
    {
      title: 'Latency by Device (ms)', tip: SDWAN_LATENCY_TIP,
      build: rows => {
        const v = rows.filter(r => r.lat != null);
        if (!v.length) {
          return unavailable('No latency readings for the selected filters.');
        }
        return chart(barChart(v.map(r => shortName(r.name)), [{
          name: 'Latency (ms)', data: v.map(r => r.lat), colorFn: x => x > 60 ? C.red : x > 30 ? C.orange : C.green
        }], { unit: 'ms' }));
      }
    },
    {
      title: 'Packet Loss by Device (%)', tip: SDWAN_LOSS_TIP,
      build: rows => chart(barChart(rows.map(r => shortName(r.name)), [{
        name: 'Loss %', data: rows.map(r => r.loss), colorFn: x => x >= 1 ? C.red : x > 0.1 ? C.orange : C.green
      }], { unit: '%' }))
    },
    {
      title: 'Path Status', tip: 'Share of paths in each status: Optimal, Warning, or Critical.',
      build: rows => chart(donutChart([
        { name: 'Optimal', value: cnt(rows, 'status', 'Optimal'), color: C.green },
        { name: 'Warning', value: cnt(rows, 'status', 'Warning'), color: C.orange },
        { name: 'Critical', value: cnt(rows, 'status', 'Critical'), color: C.red }
      ], { center: rows.length + '\nPaths' }))
    },
    {
      title: 'Path Health Score', tip: 'A single 0-100 score weighting Optimal paths highest, Warning paths partially.',
      build: rows => {
        const score = rows.length ? Math.round((cnt(rows, 'status', 'Optimal') * 100 +
          cnt(rows, 'status', 'Warning') * 55) / rows.length) : 0;
        return chart(gaugeChart(score, { name: 'Path Health Score', valueColor: scoreColor(score) }));
      }
    }
  ]
};

/* =========================================================================
 * 7. WAN Interface Performance
 * ========================================================================= */

const intfLabel = (r: SdwanWanIfRow) => shortName(r.name) + ' · ' + shortIntf(r.intf);

export const WANIF_SECTION: SdwanSectionDef<SdwanWanIfRow> = {
  id: 'wanif', title: 'WAN Interface Performance', searchPlaceholder: 'Search wan interface performance...',
  deviceOf: r => r.name,
  columns: [
    { key: 'name', label: 'Device', sortable: false, cell: r => txt(r.name) },
    { key: 'intf', label: 'Interface', cell: r => txt(r.intf) },
    { key: 'itype', label: 'Interface Type', cell: r => txt(r.itype) },
    { key: 'role', label: 'Role', cell: r => txt(r.role) },
    { key: 'ip', label: 'IP Address', cell: r => txt(r.ip) },
    { key: 'admin', label: 'Admin Status', cell: r => dot(r.admin) },
    { key: 'oper', label: 'Operational Status', cell: r => dot(r.oper) },
    { key: 'speed', label: 'Speed', sortValue: r => mbps(r.speed), cell: r => txt(r.speed) },
    { key: 'inT', label: 'Inbound Traffic', sortValue: r => mbps(r.inT), cell: r => txt(r.inT) },
    { key: 'outT', label: 'Outbound Traffic', sortValue: r => mbps(r.outT), cell: r => txt(r.outT) },
    { key: 'inP', label: 'Inbound Packets', sortValue: r => parseFloat(r.inP), cell: r => txt(r.inP) },
    { key: 'outP', label: 'Outbound Packets', sortValue: r => parseFloat(r.outP), cell: r => txt(r.outP) },
    { key: 'drops', label: 'Packet Drops', tip: 'Any non-zero value is highlighted orange.', cell: r => r.drops > 0 ? txt(r.drops, 'warn') : txt('0') },
    { key: 'errs', label: 'Errors', tip: 'Any non-zero value is highlighted red.', cell: r => r.errs > 0 ? txt(r.errs, 'crit') : txt('0') },
    { key: 'util', label: 'Utilization', meter: true, cell: r => bar(r.util), tip: SDWAN_UTIL_TIP }
  ],
  stats: rows => [
    { label: 'Interfaces', value: rows.length, tone: 'text-plain', tip: 'WAN-facing interfaces being monitored across the fleet.' },
    { label: 'Operational Up', value: cnt(rows, 'oper', 'Up'), tone: 'text-green', tip: 'Interfaces passing traffic normally.' },
    { label: 'Degraded', value: cnt(rows, 'oper', 'Degraded'), tone: 'text-warn', tip: 'Interfaces up but showing reduced performance.' },
    { label: 'Down', value: cnt(rows, 'oper', 'Down'), tone: 'text-danger', tip: 'Interfaces not passing traffic.' },
    { label: 'Utilization (Avg)', value: (avg(rows, 'util') ?? 0) + '%', tip: 'Average utilization across all WAN interfaces.' },
    {
      label: 'Peak Utilization', value: (rows.length ? Math.max(...rows.map(r => r.util)) : 0) + '%', tone: 'text-warn',
      tip: 'The single busiest interface right now.'
    },
    { label: 'Total Packet Drops', value: sum(rows, 'drops'), tone: 'text-warn', tip: 'Combined packet drops across all interfaces.' },
    { label: 'Total Errors', value: sum(rows, 'errs'), tone: 'text-danger', tip: 'Combined interface errors across the fleet.' }
  ],
  charts: [
    {
      title: 'Interface Utilization by Device', tip: 'Every interface ranked by utilization %.',
      build: rows => chart(barChart(rows.map(intfLabel), [{ name: 'Utilization %', data: rows.map(r => r.util), colorFn: heat }],
        { horizontal: true, label: true, unit: '%', max: 100 }))
    },
    {
      title: 'Inbound vs Outbound Traffic', tip: 'Inbound vs outbound throughput per device in Mbps.',
      build: rows => chart(barChart(rows.map(r => shortName(r.name)), [
        { name: 'Inbound', data: rows.map(r => mbps(r.inT)), color: C.blue },
        { name: 'Outbound', data: rows.map(r => mbps(r.outT)), color: C.green }
      ], { legend: true, unit: 'Mbps' }))
    },
    {
      title: 'Interface Traffic Utilization', tip: 'Inbound %, outbound % and overall utilization per interface.',
      build: rows => chart(heatmapChart(['Inbound %', 'Outbound %', 'Utilization %'], rows.map(intfLabel),
        rows.flatMap((r, y) => {
          const cap = mbps(r.speed) || 1;
          return [[0, y, Math.round(mbps(r.inT) / cap * 100)], [1, y, Math.round(mbps(r.outT) / cap * 100)], [2, y, r.util]] as [number, number, number][];
        }), { unit: '%', min: 0, max: 100, left: 126 }))
    },
    {
      title: 'WAN Capacity Utilization', tip: 'Average utilization across WAN/ISP-facing interfaces only.',
      build: rows => {
        const wan = rows.filter(r => /WAN|ISP/.test(r.role));
        const u = wan.length ? Math.round(wan.reduce((s, r) => s + r.util, 0) / wan.length) : 0;
        return chart(gaugeChart(u, {
          name: 'WAN Links Utilization (Avg)', bands: [[0.6, C.green], [0.8, C.orange], [1, C.red]],
          valueColor: u >= SDWAN_UTIL_CRIT ? C.red : u >= SDWAN_UTIL_WARN ? C.orange : C.green
        }));
      }
    },
    {
      title: 'Packet Drop Analysis', tip: 'Each dot is an interface: X is utilization %, Y is packet drops, dot size is errors.',
      build: rows => chart(scatterChart(rows.map(r => ({
        x: r.util, y: r.drops, size: r.errs, label: r.name + ' · ' + shortIntf(r.intf),
        group: r.oper, color: r.oper === 'Up' ? C.green : r.oper === 'Degraded' ? C.orange : C.red
      })), { xName: 'Utilization %', yName: 'Packet Drops', xUnit: '%', sizeName: 'Errors', xMax: 100, sizeScale: e => 9 + (e || 0) * 3 }))
    },
    {
      title: 'Interface Health Matrix', tip: 'Admin status, operational status, drops and errors per interface.',
      build: rows => chart(heatmapChart(['Admin', 'Operational', 'Drops', 'Errors'], rows.map(intfLabel),
        cells(rows.flatMap((r, y) => [
          [0, y, scoreOf(r.admin)], [1, y, scoreOf(r.oper)],
          [2, y, r.drops === 0 ? 100 : r.drops <= 5 ? 50 : 0],
          [3, y, r.errs === 0 ? 100 : r.errs <= 2 ? 50 : 0]
        ] as [number, number, number | null][])),
        { pieces: STATUS_PIECES, cellFmt: STATUS_FMT, fmt: STATUS_FMT, left: 126 }))
    }
  ]
};

/* =========================================================================
 * 8. Device Resource Utilization
 * ========================================================================= */

const load1 = (r: SdwanResourceRow) => parseFloat(r.load);

export const RESOURCE_SECTION: SdwanSectionDef<SdwanResourceRow> = {
  id: 'resource', title: 'Device Resource Utilization', searchPlaceholder: 'Search device resource utilization...',
  deviceOf: r => r.name,
  columns: [
    { key: 'name', label: 'Device', sortable: false, cell: r => txt(r.name) },
    { key: 'vendor', label: 'Vendor', cell: r => txt(r.vendor) },
    { key: 'cpu', label: 'CPU %', meter: true, cell: r => bar(r.cpu), tip: SDWAN_UTIL_TIP },
    { key: 'cores', label: 'CPU Cores', cell: r => txt(r.cores) },
    { key: 'load', label: 'Load Avg (1m / 5m / 15m)', sortValue: load1, cell: r => txt(r.load) },
    { key: 'memUsed', label: 'Memory Used', sortValue: r => parseFloat(r.memUsed), cell: r => txt(r.memUsed) },
    { key: 'mem', label: 'Memory %', meter: true, cell: r => bar(r.mem), tip: SDWAN_UTIL_TIP },
    { key: 'diskUsed', label: 'Disk Used', sortValue: r => parseFloat(r.diskUsed), cell: r => txt(r.diskUsed) },
    { key: 'disk', label: 'Disk %', meter: true, cell: r => bar(r.disk), tip: SDWAN_UTIL_TIP },
    { key: 'procs', label: 'Processes', cell: r => txt(r.procs) },
    {
      key: 'health', label: 'Health', cell: r => pill(r.health),
      tip: 'Rolled-up status combining CPU, Memory and Disk into Healthy / Warning / Critical.'
    }
  ],
  stats: rows => [
    { label: 'Devices Monitored', value: rows.length, tone: 'text-plain', tip: 'Devices with detailed resource telemetry collected.' },
    { label: 'CPU Utilization (Avg)', value: (avg(rows, 'cpu') ?? 0) + '%', tip: 'Fleet-wide average CPU utilization.' },
    { label: 'Memory Utilization (Avg)', value: (avg(rows, 'mem') ?? 0) + '%', tip: 'Fleet-wide average memory utilization.' },
    { label: 'Disk Utilization (Avg)', value: (avg(rows, 'disk') ?? 0) + '%', tip: 'Fleet-wide average disk utilization.' },
    { label: 'Total CPU Cores', value: sum(rows, 'cores'), tone: 'text-plain', tip: 'Combined CPU core count across monitored devices.' },
    { label: 'Total Processes', value: sum(rows, 'procs').toLocaleString(), tone: 'text-plain', tip: 'Combined running process count across monitored devices.' },
    { label: 'Above 80% Memory', value: cnt(rows, 'mem', v => v >= SDWAN_UTIL_CRIT), tone: 'text-danger', tip: 'Devices whose memory utilization is at or above 80%.' }
  ],
  charts: [
    {
      title: 'Resource Utilization Heatmap', tip: 'CPU, Memory and Disk utilization side by side for every device.',
      build: rows => chart(heatmapChart(['CPU %', 'Memory %', 'Disk %'], rows.map(r => shortName(r.name)),
        rows.flatMap((r, y) => [[0, y, r.cpu], [1, y, r.mem], [2, y, r.disk]] as [number, number, number][]),
        { unit: '%', min: 0, max: 100 }))
    },
    {
      title: 'CPU Load Analysis', tip: '1/5/15-minute load averages per device.',
      build: rows => {
        const part = (i: number) => rows.map(r => parseFloat(r.load.split('/')[i]));
        return chart(lineChart(rows.map(r => shortName(r.name)), [
          { name: '1 min', data: part(0), color: C.blue },
          { name: '5 min', data: part(1), color: C.cyan },
          { name: '15 min', data: part(2), color: C.grey }
        ], { unit: 'load' }));
      }
    },
    {
      title: 'System Resource Health', tip: 'Each dot is a device: X is Memory %, Y is Disk %, dot size is processes.',
      build: rows => chart(scatterChart(rows.map(r => ({
        x: r.mem, y: r.disk, size: r.procs, label: r.name, group: r.health, color: healthColor(r.health)
      })), {
        xName: 'Memory %', yName: 'Disk %', xUnit: '%', yUnit: '%', sizeName: 'Processes',
        xMax: 100, yMax: 100, sizeScale: p => 7 + (p || 0) / 90
      }))
    },
    {
      title: 'Device Health Distribution', tip: 'Share of monitored devices in each health state.',
      build: rows => chart(donutChart([
        { name: 'Healthy', value: cnt(rows, 'health', 'Healthy'), color: C.green },
        { name: 'Warning', value: cnt(rows, 'health', 'Warning'), color: C.orange },
        { name: 'Critical', value: cnt(rows, 'health', 'Critical'), color: C.red }
      ], { center: rows.length + '\nDevices' }))
    },
    {
      title: 'System Uptime by Device', tip: 'Days since last reboot cross-referenced from Capacity.',
      build: rows => chart(lollipopChart(rows.map(r => shortName(r.name)), rows.map(r => r.uptime || 0),
        { unit: 'days', suffix: 'd', colorFn: v => v < 100 ? C.orange : v < 200 ? C.blue : C.green }))
    },
    {
      title: 'Overall Device Health Score', tip: 'Compares fleet average against the most-loaded device across 5 dimensions.',
      build: rows => {
        const norm = (v: number, max: number) => Math.round(Math.min(100, v / max * 100));
        const worst = (k: 'cpu' | 'mem' | 'disk' | 'procs') => Math.max(...rows.map(r => r[k]));
        return chart(radarChart([
          { name: 'CPU', max: 100 }, { name: 'Memory', max: 100 }, { name: 'Disk', max: 100 },
          { name: 'Load (1m)', max: 100 }, { name: 'Processes', max: 100 }
        ], [
          {
            name: 'Fleet Average', color: C.blue, value: [
              avg(rows, 'cpu'), avg(rows, 'mem'), avg(rows, 'disk'),
              norm(rows.reduce((s, r) => s + load1(r), 0) / rows.length, 4), norm(avg(rows, 'procs'), 1000)]
          },
          {
            name: 'Highest Load', color: C.red, value: [
              worst('cpu'), worst('mem'), worst('disk'), norm(Math.max(...rows.map(load1)), 4), norm(worst('procs'), 1000)]
          }
        ]));
      }
    }
  ]
};

/* =========================================================================
 * 9. Certificate Management
 * ========================================================================= */

const certColor = (status: string) => status === 'Valid' ? C.green : status === 'Expiring Soon' ? C.orange
  : status === 'Cloud Managed' ? C.blue : C.red;
const certDateText = (ms: number | null, label: string) => ms == null ? (label || 'N/A') : formatDate(ms);

export const CERT_SECTION: SdwanSectionDef<SdwanCertRow> = {
  id: 'certs', title: 'Certificate Management', searchPlaceholder: 'Search certificate management...',
  deviceOf: r => r.name,
  columns: [
    { key: 'name', label: 'Device', sortable: false, cell: r => txt(r.name) },
    { key: 'vendor', label: 'Vendor', cell: r => txt(r.vendor) },
    { key: 'status', label: 'Certificate Status', cell: r => pill(r.status) },
    { key: 'issuer', label: 'Issued By', cell: r => r.issuer === 'N/A' ? na() : txt(r.issuer) },
    { key: 'from', label: 'Valid From', cell: r => r.from == null && !r.dateLabel ? na() : txt(certDateText(r.from, r.dateLabel)) },
    { key: 'expiry', label: 'Expiry Date', cell: r => r.expiry == null && !r.dateLabel ? na() : txt(certDateText(r.expiry, r.dateLabel)) },
    {
      key: 'days', label: 'Days Remaining', tip: 'Green ≥ 30 days · Orange under 30 days · Red expired.',
      cell: r => r.days == null ? na() : txt(r.days, r.days <= 0 ? 'crit' : r.days < 30 ? 'warn' : 'ok')
    },
    { key: 'renew', label: 'Renewal Required', cell: r => ({ kind: 'pill', text: r.renew, tone: r.renew === 'Yes' ? 'crit' : 'mute' }) }
  ],
  stats: rows => {
    const withDays = rows.filter(r => r.days != null);
    return [
      { label: 'Certificates Tracked', value: rows.length, tone: 'text-plain', tip: 'Device certificates being monitored for expiry.' },
      { label: 'Valid', value: cnt(rows, 'status', 'Valid'), tone: 'text-green', tip: 'Certificates currently valid with no near-term expiry.' },
      { label: 'Expiring Soon', value: cnt(rows, 'status', 'Expiring Soon'), tone: 'text-warn', tip: 'Certificates expiring within 30 days.' },
      { label: 'Expired', value: cnt(rows, 'status', v => v === 'Expired' || v === 'Invalid'), tone: 'text-danger', tip: 'Certificates already past their expiry date.' },
      { label: 'Cloud Managed', value: cnt(rows, 'status', 'Cloud Managed'), tip: 'Certificates handled automatically by the vendor cloud.' },
      { label: 'Renewal Required', value: cnt(rows, 'renew', 'Yes'), tone: 'text-danger', tip: 'Certificates flagged as needing manual renewal action.' },
      {
        label: 'Days To Nearest Expiry', value: withDays.length ? Math.max(0, Math.min(...withDays.map(r => r.days))) : 'N/A',
        tone: 'text-warn', tip: 'Days until the nearest certificate expires.'
      }
    ];
  },
  charts: [
    {
      title: 'Certificate Expiry Timeline', tip: 'Each bar spans a certificate\'s valid-from to expiry date.',
      build: rows => {
        const v = rows.filter(r => r.from != null && r.expiry != null);
        if (!v.length) {
          return unavailable('Certificate validity dates are not collected for the devices in scope.');
        }
        return chart(ganttChart(v.map(r => ({
          name: shortName(r.name), start: r.from, end: r.expiry, color: certColor(r.status),
          note: r.status + ' · ' + Math.max(0, r.days ?? 0) + ' days left'
        }))));
      }
    },
    {
      title: 'Days to Certificate Expiry', tip: 'Days remaining before each device certificate expires, ranked shortest first.',
      build: rows => {
        const v = rows.filter(r => r.days != null);
        if (!v.length) {
          return unavailable('Certificate expiry dates are not collected for the devices in scope.');
        }
        return chart(barChart(v.map(r => shortName(r.name)), [{
          name: 'Days Remaining', data: v.map(r => Math.max(0, r.days)), colorFn: d => d === 0 ? C.red : d < 30 ? C.orange : C.green
        }], { horizontal: true, label: true, unit: 'days' }));
      }
    },
    {
      title: 'Certificate Renewal Risk', tip: 'Cert status, expiry risk and renewal flag per device in one grid.',
      build: rows => chart(heatmapChart(['Cert Status', 'Expiry Risk', 'Renewal Needed'], rows.map(r => shortName(r.name)),
        cells(rows.flatMap((r, y) => [
          [0, y, scoreOf(r.status)],
          [1, y, r.days == null ? (r.status === 'Cloud Managed' ? 85 : null) : r.days <= 0 ? 0 : r.days < 30 ? 50 : 100],
          [2, y, scoreOf(r.renew)]
        ] as [number, number, number | null][])),
        { pieces: STATUS_PIECES, cellFmt: STATUS_FMT, fmt: STATUS_FMT }))
    },
    {
      title: 'Certificate Status Overview', tip: 'Share of certificates in each status: Valid, Expiring Soon, Expired, or Cloud Managed.',
      build: rows => chart(donutChart([
        { name: 'Valid', value: cnt(rows, 'status', 'Valid'), color: C.green },
        { name: 'Expiring Soon', value: cnt(rows, 'status', 'Expiring Soon'), color: C.orange },
        { name: 'Expired', value: cnt(rows, 'status', v => v === 'Expired' || v === 'Invalid'), color: C.red },
        { name: 'Cloud Managed', value: cnt(rows, 'status', 'Cloud Managed'), color: C.blue }
      ], { center: rows.length + '\nCerts' }))
    },
    {
      title: 'Certificate Expiry Risk Matrix', tip: 'Each dot is a certificate: X is days remaining, Y is risk score.',
      build: rows => chart(scatterChart(rows.map(r => ({
        x: r.days == null ? 365 : Math.max(0, r.days),
        y: r.days == null ? (r.status === 'Valid' || r.status === 'Cloud Managed' ? 5 : 100)
          : r.days <= 0 ? 100 : r.days < 30 ? 80 : Math.max(5, 100 - r.days / 3),
        size: 1, label: r.name, group: r.status, color: certColor(r.status)
      })), { xName: 'Days Remaining', yName: 'Risk Score', yMin: 0, yMax: 105, sizeScale: () => 13 }))
    },
    {
      title: 'Certificate Health Score', tip: 'A single 0-100 score weighting Valid and Cloud Managed certs highest.',
      build: rows => {
        const score = rows.length ? Math.round((cnt(rows, 'status', 'Valid') * 100 + cnt(rows, 'status', 'Cloud Managed') * 100 +
          cnt(rows, 'status', 'Expiring Soon') * 45) / rows.length) : 0;
        return chart(gaugeChart(score, { name: 'Certificate Compliance', valueColor: scoreColor(score) }));
      }
    }
  ]
};

/* =========================================================================
 * 10. System Capacity
 * ========================================================================= */

const nearCapacity = (r: SdwanCapacityRow) => r.memPct >= SDWAN_UTIL_CRIT || r.diskPct >= SDWAN_UTIL_CRIT;
const watchCapacity = (r: SdwanCapacityRow) => r.memPct >= SDWAN_UTIL_WARN || r.diskPct >= SDWAN_UTIL_WARN;

export const CAPACITY_SECTION: SdwanSectionDef<SdwanCapacityRow> = {
  id: 'capacity', title: 'System Capacity', searchPlaceholder: 'Search system capacity...',
  deviceOf: r => r.name,
  columns: [
    { key: 'name', label: 'Device', sortable: false, cell: r => txt(r.name) },
    {
      key: 'memPct', label: 'Memory Utilization', meter: true, tip: SDWAN_UTIL_TIP,
      cell: r => meter2(r.memPct, `${gb(r.usedMem, 2)} / ${gbInt(r.totMem)}`,
        `${gb(r.usedMem, 2)} used of ${gbInt(r.totMem)} · ${gb(r.totMem - r.usedMem, 2)} free`)
    },
    {
      key: 'diskPct', label: 'Disk Utilization', meter: true, tip: SDWAN_UTIL_TIP,
      cell: r => meter2(r.diskPct, `${gb(r.usedDisk, 1)} / ${gbInt(r.totDisk)}`,
        `${gb(r.usedDisk, 1)} used of ${gbInt(r.totDisk)} · ${gb(r.totDisk - r.usedDisk, 1)} free`)
    },
    { key: 'cores', label: 'CPU Cores', cell: r => txt(r.cores) },
    { key: 'procs', label: 'Processes', cell: r => txt(r.procs) },
    { key: 'uptime', label: 'System Uptime', cell: r => txt(uptimeText(r.uptime)) }
  ],
  stats: rows => [
    { label: 'Devices', value: rows.length, tone: 'text-plain', tip: 'Devices with detailed memory/disk capacity telemetry.' },
    { label: 'Total Memory', value: gbInt(sum(rows, 'totMem')), tip: 'Combined installed memory across all tracked devices.' },
    { label: 'Used Memory', value: gb(sum(rows, 'usedMem'), 1), tip: 'Combined memory currently in use across all tracked devices.' },
    { label: 'Total Disk', value: gbInt(sum(rows, 'totDisk')), tip: 'Combined installed disk capacity across all tracked devices.' },
    { label: 'Used Disk', value: gb(sum(rows, 'usedDisk'), 1), tip: 'Combined disk space currently in use across all tracked devices.' },
    { label: 'CPU Cores', value: sum(rows, 'cores'), tone: 'text-plain', tip: 'Combined CPU core count across all tracked devices.' },
    { label: 'Processes', value: sum(rows, 'procs').toLocaleString(), tone: 'text-plain', tip: 'Combined running process count across all tracked devices.' },
    { label: 'Near Capacity', value: rows.filter(nearCapacity).length, tone: 'text-danger', tip: 'Devices at or above 80% on memory or disk.' }
  ],
  charts: [
    {
      title: 'Memory Used vs Free (GB)', tip: 'How much memory is used vs still free on each device in GB.',
      build: rows => chart(barChart(rows.map(r => shortName(r.name)), [
        { name: 'Used', stack: 'm', color: C.blue, data: rows.map(r => r.usedMem) },
        { name: 'Free', stack: 'm', color: '#dfe6ee', data: rows.map(r => +(r.totMem - r.usedMem).toFixed(2)) }
      ], { legend: true, unit: 'GB' }))
    },
    {
      title: 'Disk Used vs Free (GB)', tip: 'How much disk is used vs still free on each device in GB.',
      build: rows => chart(barChart(rows.map(r => shortName(r.name)), [
        { name: 'Used', stack: 'd', color: C.purple, data: rows.map(r => r.usedDisk) },
        { name: 'Free', stack: 'd', color: '#dfe6ee', data: rows.map(r => +(r.totDisk - r.usedDisk).toFixed(1)) }
      ], { legend: true, unit: 'GB' }))
    },
    {
      title: 'Capacity Headroom Matrix', tip: 'Each dot is a device: X is Memory %, Y is Disk %, dot size is total disk.',
      build: rows => chart(scatterChart(rows.map(r => ({
        x: r.memPct, y: r.diskPct, size: r.totDisk, label: r.name,
        group: nearCapacity(r) ? 'Near Capacity' : watchCapacity(r) ? 'Watch' : 'Healthy',
        color: nearCapacity(r) ? C.red : watchCapacity(r) ? C.orange : C.green
      })), {
        xName: 'Memory %', yName: 'Disk %', xUnit: '%', yUnit: '%', sizeName: 'Total Disk (GB)',
        xMax: 100, yMax: 100, sizeScale: d => 8 + (d || 0) / 12
      }))
    },
    {
      title: 'Fleet Capacity Utilization', tip: 'Total memory used as a percentage of total memory installed, fleet-wide.',
      build: rows => {
        const tot = sum(rows, 'totMem');
        const u = tot ? Math.round(sum(rows, 'usedMem') / tot * 100) : 0;
        return chart(gaugeChart(u, {
          name: 'Fleet Memory Used', bands: [[0.6, C.green], [0.8, C.orange], [1, C.red]],
          valueColor: u >= SDWAN_UTIL_CRIT ? C.red : u >= SDWAN_UTIL_WARN ? C.orange : C.green
        }));
      }
    },
    {
      title: 'System Uptime by Device', tip: 'Days since last reboot per device.',
      build: rows => chart(lollipopChart(rows.map(r => shortName(r.name)), rows.map(r => r.uptime || 0),
        { unit: 'days', suffix: 'd', colorFn: v => v < 100 ? C.orange : v < 200 ? C.blue : C.green }))
    },
    {
      title: 'Processes by Device', tip: 'Running process count per device.',
      build: rows => chart(lollipopChart(rows.map(r => shortName(r.name)), rows.map(r => r.procs), { unit: 'processes', color: C.purple }))
    }
  ]
};

/* =========================================================================
 * 11. Device Inventory
 * ========================================================================= */

const SYNC_FRESH_SECONDS = 60;
const SYNC_STALE_SECONDS = 600;
const known = (v: string) => !!v && v !== 'N/A';

export const INVENTORY_SECTION: SdwanSectionDef<SdwanInventoryRow> = {
  id: 'inventory', title: 'Device Inventory', searchPlaceholder: 'Search device inventory...',
  deviceOf: r => r.name,
  columns: [
    { key: 'name', label: 'Device Name', sortable: false, cell: r => txt(r.name) },
    { key: 'vendor', label: 'Vendor', cell: r => txt(r.vendor) },
    { key: 'model', label: 'Model', cell: r => known(r.model) ? txt(r.model) : na() },
    { key: 'type', label: 'Device Type', cell: r => known(r.type) ? txt(r.type) : na() },
    { key: 'site', label: 'Site', cell: r => known(r.site) ? txt(r.site) : na() },
    { key: 'region', label: 'Region', cell: r => known(r.region) ? txt(r.region) : na() },
    { key: 'wan', label: 'WAN IP', cell: r => known(r.wan) ? txt(r.wan) : na() },
    { key: 'lan', label: 'LAN IP', cell: r => known(r.lan) ? txt(r.lan) : na() },
    { key: 'sw', label: 'Software Version', cell: r => known(r.sw) ? txt(r.sw) : na() },
    { key: 'serial', label: 'Serial Number', cell: r => known(r.serial) ? txt(r.serial) : na() },
    {
      key: 'syncAge', label: 'Last Sync', tip: 'Green: synced under a minute ago · Orange: 10+ minutes ago.',
      cell: r => r.syncAge == null ? na()
        : txt(formatAge(r.syncAge), r.syncAge < SYNC_FRESH_SECONDS ? 'ok' : r.syncAge >= SYNC_STALE_SECONDS ? 'warn' : undefined)
    }
  ],
  stats: rows => {
    const regions = distinct(rows.map(r => r.region).filter(known));
    return [
      { label: 'Total Devices', value: rows.length, tone: 'text-plain', tip: 'All SD-WAN devices in inventory.' },
      { label: 'Cisco Viptela', value: cnt(rows, 'vendor', 'Cisco Viptela'), tip: 'Devices on the Cisco Viptela platform.' },
      { label: 'Cisco Meraki', value: cnt(rows, 'vendor', 'Cisco Meraki'), tip: 'Devices on the Cisco Meraki platform.' },
      { label: 'Regions', value: regions.length || 'N/A', tone: 'text-plain', tip: 'Distinct geographic regions with at least one device.' },
      { label: 'Sites', value: distinct(rows.map(r => r.site).filter(known)).length, tone: 'text-plain', tip: 'Distinct physical sites with at least one device.' },
      { label: 'Distinct Models', value: distinct(rows.map(r => r.model).filter(known)).length, tone: 'text-plain', tip: 'Number of different hardware models deployed.' },
      { label: 'Software Versions', value: distinct(rows.map(r => r.sw).filter(known)).length, tone: 'text-plain', tip: 'Number of distinct software versions currently in the fleet.' },
      {
        label: 'Synced Under 1 Min', value: cnt(rows, 'syncAge', v => v != null && v < SYNC_FRESH_SECONDS), tone: 'text-green',
        tip: 'Devices whose configuration synced under a minute ago.'
      }
    ];
  },
  charts: [
    {
      title: 'Devices by Region', tip: 'How the fleet is distributed across geographic regions.',
      build: rows => {
        const keys = distinct(rows.map(r => r.region).filter(known));
        if (!keys.length) {
          return unavailable('Region is not collected for the devices in scope.');
        }
        return chart(donutChart(keys.map((k, i) => ({ name: k, value: cnt(rows, 'region', k), color: SDWAN_SERIES_COLORS[i % SDWAN_SERIES_COLORS.length] })),
          { center: rows.length + '\nDevices' }));
      }
    },
    {
      title: 'Devices by Vendor', tip: 'Split between Cisco Viptela and Cisco Meraki platforms.',
      build: rows => chart(donutChart([
        { name: 'Cisco Viptela', value: cnt(rows, 'vendor', 'Cisco Viptela'), color: C.blue },
        { name: 'Cisco Meraki', value: cnt(rows, 'vendor', 'Cisco Meraki'), color: C.green }
      ], { center: 'Vendor' }))
    },
    {
      title: 'Devices by Type', tip: 'Fleet composition by device role/type.',
      build: rows => {
        const keys = distinct(rows.map(r => known(r.type) ? r.type : 'N/A'));
        return chart(barChart(keys.map(k => k.replace(' & SD-WAN Appliance', '')),
          [{ name: 'Devices', data: keys.map(k => rows.filter(r => (known(r.type) ? r.type : 'N/A') === k).length), color: C.purple }],
          { horizontal: true, label: true }));
      }
    },
    {
      title: 'Devices by Software Version', tip: 'How many devices are running each software version.',
      build: rows => {
        const keys = distinct(rows.map(r => r.sw).filter(known)).sort();
        if (!keys.length) {
          return unavailable('Software version is not collected for the devices in scope.');
        }
        return chart(barChart(keys, [{ name: 'Devices', data: keys.map(k => cnt(rows, 'sw', k)), color: C.cyan }],
          { horizontal: true, label: true }));
      }
    }
  ]
};

/** Mockup section order. */
export const SDWAN_SECTIONS: SdwanSectionDef[] = [
  ALERTS_SECTION, REACH_SECTION, HEALTH_SECTION, CONTROL_SECTION, TUNNEL_SECTION, ROUTING_SECTION,
  WANIF_SECTION, RESOURCE_SECTION, CERT_SECTION, CAPACITY_SECTION, INVENTORY_SECTION
];
