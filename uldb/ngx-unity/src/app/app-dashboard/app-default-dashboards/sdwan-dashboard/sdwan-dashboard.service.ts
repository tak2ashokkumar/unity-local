import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { forkJoin, Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { CERT_SECTION, HEALTH_SECTION, INVENTORY_SECTION, SDWAN_SECTIONS } from './sdwan-dashboard-sections';
import {
  SDWAN_ALL, SDWAN_DEMO_NOTE, SDWAN_DEMO_REASONS, SDWAN_ENDPOINTS, SDWAN_EXEC_TIPS, SDWAN_LIVE_NOTE,
  SDWAN_MERAKI_PRODUCT_TYPE, SDWAN_MODEL_MATCHERS, SDWAN_RANGE_OPTIONS
} from './sdwan-dashboard.const';
import {
  SDWAN_DEMO_CAPACITY, SDWAN_DEMO_CERTS, SDWAN_DEMO_CONTROL, SDWAN_DEMO_DEVICES, SDWAN_DEMO_EXEC, SDWAN_DEMO_HEALTH,
  SDWAN_DEMO_INVENTORY, SDWAN_DEMO_REACH, SDWAN_DEMO_REMEDIATION, SDWAN_DEMO_RESOURCE, SDWAN_DEMO_ROUTING,
  SDWAN_DEMO_TUNNELS, SDWAN_DEMO_WANIF, sdwanDemoAlerts
} from './sdwan-dashboard.mock';
import {
  MerakiDeviceApi, SdwanCertRow, SdwanDataSource, SdwanDeviceRef, SdwanExecKpi, SdwanFilters, SdwanHealthRow,
  SdwanInventoryRow, SdwanLiveDevice, SdwanRemediation, SdwanSectionDef, SdwanSectionView, ViptelaDeviceApi
} from './sdwan-dashboard.type';

const DAY_MS = 24 * 3600 * 1000;
/** Live-capable sections: fed from the Viptela / Meraki device APIs when devices exist. */
const LIVE_SECTIONS = [HEALTH_SECTION.id, CERT_SECTION.id, INVENTORY_SECTION.id];

/** Result of loading the existing device inventories. */
export interface SdwanLiveResult {
  devices: SdwanLiveDevice[];
  /** Vendors whose API call failed. */
  failed: string[];
}

export interface SdwanExecView {
  kpis: SdwanExecKpi[];
  source: SdwanDataSource;
  sourceNote: string;
  loading: boolean;
  error: boolean;
}

export interface SdwanDashboardView {
  exec: SdwanExecView;
  sections: SdwanSectionView[];
  remediation: SdwanRemediation;
  remediationNote: string;
}

@Injectable()
export class SdwanDashboardService {

  constructor(private http: HttpClient) { }

  /* =======================================================================
   * Data access (existing UnityOne endpoints)
   * ======================================================================= */

  /**
   * Loads every Cisco Viptela device and every Meraki MX appliance for the customer.
   * Never errors: a failed vendor call is reported in `failed` so the other vendor still shows.
   */
  loadLiveDevices(now: number = Date.now()): Observable<SdwanLiveResult> {
    const params = new HttpParams().set('page_size', '0');
    const viptela$ = this.http.get<ViptelaDeviceApi[]>(SDWAN_ENDPOINTS.viptelaDevices, { params }).pipe(
      map(list => ({ ok: true, devices: (list || []).map(d => this.mapViptela(d, now)) })),
      catchError(() => of({ ok: false, devices: [] as SdwanLiveDevice[] }))
    );
    const meraki$ = this.http.get<MerakiDeviceApi[]>(SDWAN_ENDPOINTS.merakiDevices, { params }).pipe(
      map(list => ({
        ok: true,
        devices: (list || []).filter(d => d.device_product_type === SDWAN_MERAKI_PRODUCT_TYPE).map(d => this.mapMeraki(d, now))
      })),
      catchError(() => of({ ok: false, devices: [] as SdwanLiveDevice[] }))
    );
    return forkJoin([viptela$, meraki$]).pipe(map(([v, m]) => ({
      devices: [...v.devices, ...m.devices],
      failed: [...(v.ok ? [] : ['Cisco Viptela']), ...(m.ok ? [] : ['Cisco Meraki'])]
    })));
  }

  /* =======================================================================
   * View building
   * ======================================================================= */

  /**
   * Builds every section for the current filters.
   * @param live null while the device inventories are still loading.
   */
  buildView(filters: SdwanFilters, live: SdwanLiveResult | null, now: number): SdwanDashboardView {
    const loading = live === null;
    const hasLive = !!live && live.devices.length > 0;
    const liveFailed = !!live && !hasLive && live.failed.length > 0;
    const liveDevices = hasLive ? live.devices.filter(d => this.matches(d, filters)) : [];
    const failedNote = live && live.failed.length ? ` · ${live.failed.join(' and ')} devices could not be loaded` : '';

    const demoIndex = new Map<string, SdwanDeviceRef>(SDWAN_DEMO_DEVICES.map(d => [d.name, d]));
    const demoRows = this.demoRows(filters, now);
    const liveRows: { [section: string]: any[] } = {
      [HEALTH_SECTION.id]: liveDevices.map(d => this.healthRow(d)),
      [CERT_SECTION.id]: liveDevices.filter(d => d.cert !== 'N/A').map(d => this.certRow(d)),
      [INVENTORY_SECTION.id]: liveDevices.map(d => this.inventoryRow(d))
    };

    const sections = SDWAN_SECTIONS.map(def => {
      const liveCapable = LIVE_SECTIONS.includes(def.id);
      if (liveCapable && (loading || liveFailed)) {
        return this.sectionView(def, [], 'live', SDWAN_LIVE_NOTE, loading, liveFailed);
      }
      if (liveCapable && hasLive) {
        return this.sectionView(def, liveRows[def.id], 'live', SDWAN_LIVE_NOTE + failedNote, false, false);
      }
      const rows = (demoRows[def.id] || []).filter(r => this.matches(demoIndex.get(def.deviceOf(r)), filters));
      return this.sectionView(def, rows, 'demo', this.demoNote(def.id), false, false);
    });

    return {
      exec: this.execView(liveDevices, hasLive, loading, liveFailed, failedNote),
      sections,
      remediation: SDWAN_DEMO_REMEDIATION,
      remediationNote: this.demoNote('remediation')
    };
  }

  private sectionView(def: SdwanSectionDef, rows: any[], source: SdwanDataSource, sourceNote: string,
    loading: boolean, error: boolean): SdwanSectionView {
    return { def, rows, stats: def.stats(rows), source, sourceNote, loading, error };
  }

  private demoNote(section: string): string {
    return `${SDWAN_DEMO_NOTE} · ${SDWAN_DEMO_REASONS[section]}`;
  }

  /** Demo rows per section; alerts are limited to the selected time range. */
  private demoRows(filters: SdwanFilters, now: number): { [section: string]: any[] } {
    const hours = (SDWAN_RANGE_OPTIONS.find(o => o.value === filters.range) || SDWAN_RANGE_OPTIONS[0]).hours;
    const since = now - hours * 3600 * 1000;
    return {
      alerts: sdwanDemoAlerts(now).filter(a => a.gen >= since),
      reach: SDWAN_DEMO_REACH,
      health: SDWAN_DEMO_HEALTH,
      control: SDWAN_DEMO_CONTROL,
      tunnels: SDWAN_DEMO_TUNNELS,
      routing: SDWAN_DEMO_ROUTING,
      wanif: SDWAN_DEMO_WANIF,
      resource: SDWAN_DEMO_RESOURCE,
      certs: SDWAN_DEMO_CERTS,
      capacity: SDWAN_DEMO_CAPACITY,
      inventory: SDWAN_DEMO_INVENTORY
    };
  }

  /** Manufacturer / Type / Model filters; a row with no known device only passes when no filter is set. */
  matches(ref: SdwanDeviceRef | undefined, f: SdwanFilters): boolean {
    if (f.manufacturer !== SDWAN_ALL && ref?.vendor !== f.manufacturer) {
      return false;
    }
    if (f.type !== SDWAN_ALL && ref?.type !== f.type) {
      return false;
    }
    if (f.model !== SDWAN_ALL) {
      const matcher = SDWAN_MODEL_MATCHERS[f.model];
      if (!ref?.model || !matcher || !matcher.test(ref.model)) {
        return false;
      }
    }
    return true;
  }

  private execView(devices: SdwanLiveDevice[], hasLive: boolean, loading: boolean, failed: boolean,
    failedNote: string): SdwanExecView {
    if (loading || failed) {
      return { kpis: [], source: 'live', sourceNote: SDWAN_LIVE_NOTE, loading, error: failed };
    }
    if (!hasLive) {
      return {
        kpis: SDWAN_DEMO_EXEC, source: 'demo', loading: false, error: false,
        sourceNote: `${this.demoNote('exec')} · reference values, filters do not apply`
      };
    }
    const viptela = devices.filter(d => d.vendor === 'Cisco Viptela');
    const ofType = (t: string) => viptela.filter(d => d.deviceType === t);
    const invalid = viptela.filter(d => d.cert === 'Expired' || d.cert === 'Invalid').length;
    const kpi = (label: string, list: SdwanLiveDevice[], tip: string): SdwanExecKpi => ({
      label, value: pad2(list.length), tip,
      status: list.some(d => d.health === 'Critical') ? 'Warning' : 'Healthy'
    });
    return {
      kpis: [
        kpi('Total Devices', devices, SDWAN_EXEC_TIPS.total),
        kpi('vEdge Devices', ofType('vedge'), SDWAN_EXEC_TIPS.vedge),
        kpi('vManage Devices', ofType('vmanage'), SDWAN_EXEC_TIPS.vmanage),
        kpi('vSmart Devices', ofType('vsmart'), SDWAN_EXEC_TIPS.vsmart),
        kpi('vBond Devices', ofType('vbond'), SDWAN_EXEC_TIPS.vbond),
        { label: 'Invalid Certificates', value: pad2(invalid), tip: SDWAN_EXEC_TIPS.invalidCerts, status: invalid ? 'Critical' : 'Healthy' }
      ],
      source: 'live', sourceNote: SDWAN_LIVE_NOTE + failedNote, loading: false, error: false
    };
  }

  /* =======================================================================
   * API → dashboard mapping
   * ======================================================================= */

  private mapViptela(d: ViptelaDeviceApi, now: number): SdwanLiveDevice {
    const deviceType = (d.device_type || '').toLowerCase() || null;
    const status = d.health === 'Up' ? 'Up' : d.health === 'Down' ? 'Down' : 'N/A';
    const reach = reachOf(d.reachability);
    const certExpiry = toMs(d.certificate_expiration_date);
    const certDays = certExpiry == null ? null : Math.floor((certExpiry - now) / DAY_MS);
    const cert = viptelaCert(certDays, d.certificate_validity, d.certificate_expiration_status);
    const ctrl = controlConnections(d.vsmart_control);
    const cpu = usage(d.cpu_load);
    const mem = usage(d.memory_utilization);
    return {
      name: d.name || d.chassis_number || d.uuid,
      vendor: 'Cisco Viptela',
      type: deviceType === 'vedge' ? 'Edge' : ['vsmart', 'vbond', 'vmanage'].includes(deviceType) ? 'Controller' : null,
      model: d.device_model || null,
      deviceType,
      typeLabel: VIPTELA_TYPE_LABELS[deviceType] || 'N/A',
      site: d.site_id ? `Site ${d.site_id}` : null,
      ip: d.system_ip || null,
      lanIp: null,
      status,
      reach,
      uptimeDays: daysSince(d.uptime, now),
      cert,
      certExpiry,
      certDays,
      ctrl,
      cpu,
      mem,
      health: rollupHealth(status, reach, [cpu, mem], cert, ctrl),
      sw: d.software_version || null,
      serial: d.board_serial_number || d.chassis_number || null,
      syncAge: secondsSince(d.last_updated, now)
    };
  }

  private mapMeraki(d: MerakiDeviceApi, now: number): SdwanLiveDevice {
    const s = (d.device_status || '').toLowerCase();
    const status = s === 'online' ? 'Up' : s === 'alerting' ? 'Degraded' : (s === 'offline' || s === 'dormant') ? 'Down' : 'N/A';
    const reach = s === 'online' || s === 'alerting' ? 'Reachable' : (s === 'offline' || s === 'dormant') ? 'Unreachable' : 'N/A';
    return {
      name: d.name || d.device_serial || d.uuid,
      vendor: 'Cisco Meraki',
      type: 'Edge',
      model: d.device_model || null,
      deviceType: d.device_product_type,
      typeLabel: 'Security & SD-WAN Appliance',
      site: d.meraki_network_name || null,
      ip: d.device_ip || null,
      lanIp: d.device_ip || null,
      status,
      reach,
      uptimeDays: null,
      cert: 'Cloud Managed',
      certExpiry: null,
      certDays: null,
      ctrl: 'Dashboard',
      cpu: null,
      mem: null,
      health: rollupHealth(status, reach, [], 'Cloud Managed', 'Dashboard'),
      sw: d.firmware || null,
      serial: d.device_serial || null,
      syncAge: secondsSince(d.configuration_updated_at, now)
    };
  }

  private healthRow(d: SdwanLiveDevice): SdwanHealthRow {
    return {
      name: d.name, vendor: d.vendor, type: d.type || '', model: d.model || '', site: d.site || '', ip: d.ip || '',
      dstatus: d.status, reach: d.reach, uptime: d.uptimeDays, cert: d.cert, ctrl: d.ctrl,
      cpu: d.cpu, mem: d.mem, disk: null, health: d.health
    };
  }

  private certRow(d: SdwanLiveDevice): SdwanCertRow {
    const cloud = d.cert === 'Cloud Managed';
    return {
      name: d.name, vendor: d.vendor, status: d.cert,
      issuer: cloud ? 'Meraki Cloud' : 'N/A',
      from: null,
      expiry: d.certExpiry,
      dateLabel: cloud ? 'Auto Managed' : '',
      days: d.certDays,
      renew: ['Expired', 'Invalid', 'Expiring Soon'].includes(d.cert) ? 'Yes' : 'No'
    };
  }

  private inventoryRow(d: SdwanLiveDevice): SdwanInventoryRow {
    return {
      name: d.name, vendor: d.vendor, model: d.model || 'N/A', type: d.typeLabel, site: d.site || 'N/A',
      region: 'N/A', wan: 'N/A', lan: d.lanIp || 'N/A', sw: d.sw || 'N/A', serial: d.serial || 'N/A', syncAge: d.syncAge
    };
  }
}

/* ---------------------------------------------------------------------------
 * Mapping helpers
 * ------------------------------------------------------------------------- */

const VIPTELA_TYPE_LABELS: { [type: string]: string } = {
  vedge: 'Edge Router', vsmart: 'vSmart Controller', vbond: 'vBond Orchestrator', vmanage: 'vManage'
};

const pad2 = (n: number) => String(n).padStart(2, '0');

function toMs(value: string | null | undefined): number | null {
  const ms = value ? Date.parse(value) : NaN;
  return isNaN(ms) ? null : ms;
}

function daysSince(value: string, now: number): number | null {
  const ms = toMs(value);
  return ms == null ? null : Math.max(0, Math.floor((now - ms) / DAY_MS));
}

function secondsSince(value: string, now: number): number | null {
  const ms = toMs(value);
  return ms == null ? null : Math.max(0, Math.round((now - ms) / 1000));
}

function usage(u: { consumed?: number } | null): number | null {
  return u && typeof u.consumed === 'number' ? Math.round(u.consumed) : null;
}

function reachOf(value: string): string {
  const v = (value || '').toLowerCase();
  return v === 'reachable' ? 'Reachable' : v === 'unreachable' ? 'Unreachable' : 'N/A';
}

/** "connected/expected" vSmart control connections; "-" means none. */
function controlConnections(value: string): string {
  if (!value || value === '-/-') {
    return 'N/A';
  }
  return value.split('/').map(p => p === '-' ? '0' : p).join('/');
}

function viptelaCert(days: number | null, validity: string, expirationStatus: string): string {
  if (days != null) {
    return days <= 0 ? 'Expired' : days < 30 ? 'Expiring Soon' : 'Valid';
  }
  const status = (expirationStatus || '').toLowerCase();
  if (status === 'warning') {
    return 'Expiring Soon';
  }
  if (status === 'critical' || status === 'expired') {
    return 'Expired';
  }
  const v = (validity || '').toLowerCase();
  if (!v) {
    return 'N/A';
  }
  return v === 'valid' ? 'Valid' : v === 'expired' ? 'Expired' : 'Invalid';
}

/**
 * Health roll-up, following the mockup data: Critical when the device is down or unreachable;
 * Warning when CPU / memory is at 60% or above, the certificate needs attention, or controller
 * connections are partial; Healthy when up and reachable; Unknown when nothing was reported.
 */
function rollupHealth(status: string, reach: string, usages: (number | null)[], cert: string, ctrl: string): string {
  if (status === 'Down' || reach === 'Unreachable') {
    return 'Critical';
  }
  const [up, expected] = ctrl.split('/').map(n => parseInt(n, 10));
  const partial = !isNaN(up) && !isNaN(expected) && up < expected;
  const elevated = usages.some(u => u != null && u >= 60);
  if (elevated || partial || status === 'Degraded' || ['Expiring Soon', 'Expired', 'Invalid'].includes(cert)) {
    return 'Warning';
  }
  if (status === 'Up' || reach === 'Reachable') {
    return 'Healthy';
  }
  return 'Unknown';
}
