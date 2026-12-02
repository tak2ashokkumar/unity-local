import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { forkJoin, Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import {
  ALERTS_SECTION, CAPACITY_SECTION, CERT_SECTION, CONTROL_SECTION, formatAge, HEALTH_SECTION, INVENTORY_SECTION,
  REACH_SECTION, RESOURCE_SECTION, ROUTING_SECTION, SDWAN_SECTIONS, TUNNEL_SECTION, WANIF_SECTION
} from './sdwan-dashboard-sections';
import {
  SDWAN_ALERT_DEVICE_TYPES, SDWAN_ALL, SDWAN_ENDPOINTS, SDWAN_EXEC_TIPS, SDWAN_MERAKI_PRODUCT_TYPE, SDWAN_MODEL_MATCHERS,
  SDWAN_NON_WAN_INTERFACE, SDWAN_RANGE_OPTIONS, SDWAN_SERIES_COLORS, SDWAN_SOURCE_NOTES, SDWAN_TRANSPORT_VPN
} from './sdwan-dashboard.const';
import {
  MerakiDeviceApi, SdwanAlertApi, SdwanAlertRow, SdwanCapacityRow, SdwanCertRow, SdwanControlRow, SdwanDeviceRef,
  SdwanExecKpi, SdwanFilters, SdwanHealthRow, SdwanInventoryRow, SdwanLiveDevice, SdwanReachRow, SdwanRemediation,
  SdwanRemediationRunApi, SdwanResourceRow, SdwanRoutingRow, SdwanSectionDef, SdwanSectionView, SdwanTunnelRow,
  SdwanWanIfRow, ViptelaBfdSessionApi, ViptelaControlConnectionApi, ViptelaDeviceApi, ViptelaDeviceBrief,
  ViptelaInterfaceApi, ViptelaOmpPeerApi, ViptelaTunnelApi
} from './sdwan-dashboard.type';

const DAY_MS = 24 * 3600 * 1000;
/** Alerts and remediation runs are fetched once for the longest range and narrowed client-side. */
const MAX_RANGE_HOURS = Math.max(...SDWAN_RANGE_OPTIONS.map(o => o.hours));

/** One collected dataset; `ok` is false when its request failed. */
export interface SdwanSource<T> {
  ok: boolean;
  data: T[];
}

/** Everything the dashboard reads, as returned by the UnityOne APIs. */
export interface SdwanLiveResult {
  devices: SdwanLiveDevice[];
  /** Vendors whose device inventory failed to load. */
  failed: string[];
  control: SdwanSource<ViptelaControlConnectionApi>;
  bfd: SdwanSource<ViptelaBfdSessionApi>;
  omp: SdwanSource<ViptelaOmpPeerApi>;
  tunnels: SdwanSource<ViptelaTunnelApi>;
  interfaces: SdwanSource<ViptelaInterfaceApi>;
  alerts: SdwanSource<SdwanAlertApi>;
  remediation: SdwanSource<SdwanRemediationRunApi>;
}

export interface SdwanExecView {
  kpis: SdwanExecKpi[];
  sourceNote: string;
  loading: boolean;
  error: boolean;
}

export interface SdwanRemediationView {
  data: SdwanRemediation;
  sourceNote: string;
  loading: boolean;
  error: boolean;
}

export interface SdwanDashboardView {
  exec: SdwanExecView;
  sections: SdwanSectionView[];
  remediation: SdwanRemediationView;
}

/** Lookup of the customer's SD-WAN devices by UUID, name and system IP. */
class DeviceIndex {
  private byUuid = new Map<string, SdwanLiveDevice>();
  private byName = new Map<string, SdwanLiveDevice>();
  private byIp = new Map<string, SdwanLiveDevice>();

  constructor(devices: SdwanLiveDevice[]) {
    devices.forEach(d => {
      if (d.uuid) {
        this.byUuid.set(d.uuid, d);
      }
      this.byName.set(d.name, d);
      if (d.ip) {
        this.byIp.set(d.ip, d);
      }
    });
  }

  of(brief: ViptelaDeviceBrief | null | undefined): SdwanLiveDevice | undefined {
    if (!brief) {
      return undefined;
    }
    return (brief.uuid && this.byUuid.get(brief.uuid)) || (brief.name && this.byName.get(brief.name)) || undefined;
  }

  named(name: string | null | undefined): SdwanLiveDevice | undefined {
    return name ? this.byName.get(name) : undefined;
  }

  withIp(ip: string | null | undefined): SdwanLiveDevice | undefined {
    return ip ? this.byIp.get(ip) : undefined;
  }
}

@Injectable()
export class SdwanDashboardService {

  constructor(private http: HttpClient) { }

  /* =======================================================================
   * Data access
   * ======================================================================= */

  /**
   * Loads every dataset in parallel. Never errors: each failed request is reported through its
   * `ok` flag (or `failed` for the device inventories) so the rest of the dashboard still renders.
   */
  loadLiveDevices(now: number = Date.now()): Observable<SdwanLiveResult> {
    const all = new HttpParams().set('page_size', '0');
    const since = new Date(now - MAX_RANGE_HOURS * 3600 * 1000).toISOString();
    let alertParams = all.set('start_date', since);
    SDWAN_ALERT_DEVICE_TYPES.forEach(t => alertParams = alertParams.append('device_type', t));

    const viptela$ = this.fetch<ViptelaDeviceApi>(SDWAN_ENDPOINTS.viptelaDevices, all).pipe(
      map(s => ({ ok: s.ok, devices: s.data.map(d => this.mapViptela(d, now)) })));
    const meraki$ = this.fetch<MerakiDeviceApi>(SDWAN_ENDPOINTS.merakiDevices, all).pipe(
      map(s => ({
        ok: s.ok,
        devices: s.data.filter(d => d.device_product_type === SDWAN_MERAKI_PRODUCT_TYPE).map(d => this.mapMeraki(d, now))
      })));

    return forkJoin({
      viptela: viptela$,
      meraki: meraki$,
      control: this.fetch<ViptelaControlConnectionApi>(SDWAN_ENDPOINTS.controlConnections, all),
      bfd: this.fetch<ViptelaBfdSessionApi>(SDWAN_ENDPOINTS.bfdSessions, all),
      omp: this.fetch<ViptelaOmpPeerApi>(SDWAN_ENDPOINTS.ompPeers, all),
      tunnels: this.fetch<ViptelaTunnelApi>(SDWAN_ENDPOINTS.tunnels, all),
      interfaces: this.fetch<ViptelaInterfaceApi>(SDWAN_ENDPOINTS.interfaces, all.set('vpn_id', SDWAN_TRANSPORT_VPN)),
      alerts: this.fetch<SdwanAlertApi>(SDWAN_ENDPOINTS.alerts, alertParams),
      remediation: this.fetch<SdwanRemediationRunApi>(SDWAN_ENDPOINTS.remediation, new HttpParams().set('start_date', since))
    }).pipe(map(r => ({
      devices: [...r.viptela.devices, ...r.meraki.devices],
      failed: [...(r.viptela.ok ? [] : ['Cisco Viptela']), ...(r.meraki.ok ? [] : ['Cisco Meraki'])],
      control: r.control,
      bfd: r.bfd,
      omp: r.omp,
      tunnels: r.tunnels,
      interfaces: r.interfaces,
      alerts: r.alerts,
      remediation: r.remediation
    })));
  }

  /** GET a list endpoint; accepts a plain list or a paginated `{results}` body. */
  private fetch<T>(url: string, params: HttpParams): Observable<SdwanSource<T>> {
    return this.http.get<T[] | { results: T[] }>(url, { params }).pipe(
      map(body => ({ ok: true, data: Array.isArray(body) ? body : ((body && body.results) || []) })),
      catchError(() => of({ ok: false, data: [] as T[] }))
    );
  }

  /* =======================================================================
   * View building
   * ======================================================================= */

  /**
   * Builds every section for the current filters.
   * @param live null while the data is still loading.
   */
  buildView(filters: SdwanFilters, live: SdwanLiveResult | null, now: number): SdwanDashboardView {
    if (!live) {
      return {
        exec: { kpis: [], sourceNote: SDWAN_SOURCE_NOTES.exec, loading: true, error: false },
        sections: SDWAN_SECTIONS.map(def => this.sectionView(def, [], true, false, '')),
        remediation: { data: emptyRemediation(), sourceNote: SDWAN_SOURCE_NOTES.remediation, loading: true, error: false }
      };
    }

    const index = new DeviceIndex(live.devices);
    const inScope = (name: string | null | undefined) => this.matches(index.named(name), filters);
    const devices = live.devices.filter(d => this.matches(d, filters));
    const devicesFailed = live.devices.length === 0 && live.failed.length > 0;
    const failedNote = live.failed.length ? ` · ${live.failed.join(' and ')} devices could not be loaded` : '';
    const since = now - rangeHours(filters.range) * 3600 * 1000;

    const tunnels = live.tunnels.data.map(t => this.tunnelRow(t, index)).filter(r => inScope(r.src));
    const wanInterfaces = live.interfaces.data.filter(i => !SDWAN_NON_WAN_INTERFACE.test(i.name || ''));

    const rows: { [section: string]: any[] } = {
      [ALERTS_SECTION.id]: live.alerts.data
        .filter(a => (toMs(a.last_event_datetime) ?? toMs(a.alert_datetime) ?? 0) >= since)
        .map(a => this.alertRow(a, index))
        .filter(r => inScope(r.device)),
      [REACH_SECTION.id]: devices.map(d => this.reachRow(d)),
      [HEALTH_SECTION.id]: devices.map(d => this.healthRow(d)),
      [CONTROL_SECTION.id]: devices.map(d => this.controlRow(d, live, index)),
      [TUNNEL_SECTION.id]: tunnels,
      [ROUTING_SECTION.id]: devices.filter(d => d.vendor === 'Cisco Viptela')
        .map(d => this.routingRow(d, tunnels, live, index)).filter(r => !!r),
      [WANIF_SECTION.id]: wanInterfaces.map(i => this.wanIfRow(i, index)).filter(r => inScope(r.name)),
      [RESOURCE_SECTION.id]: devices.filter(d => d.cpu != null || d.mem != null).map(d => this.resourceRow(d)),
      [CERT_SECTION.id]: devices.filter(d => d.cert !== 'N/A').map(d => this.certRow(d)),
      [CAPACITY_SECTION.id]: devices.filter(d => d.mem != null || d.cores != null).map(d => this.capacityRow(d)),
      [INVENTORY_SECTION.id]: devices.map(d => this.inventoryRow(d, wanInterfaces, index))
    };

    // Which request each section depends on; a failed request shows an error instead of empty data.
    const failures: { [section: string]: string | null } = {
      [ALERTS_SECTION.id]: live.alerts.ok ? null : 'SD-WAN alerts',
      [CONTROL_SECTION.id]: devicesFailed ? 'Cisco Viptela and Meraki devices' : live.control.ok ? null : 'control connections',
      [TUNNEL_SECTION.id]: live.tunnels.ok ? null : 'tunnel statistics',
      [ROUTING_SECTION.id]: live.tunnels.ok || live.bfd.ok || live.omp.ok ? null : 'routing and path data',
      [WANIF_SECTION.id]: live.interfaces.ok ? null : 'WAN interfaces'
    };

    const sections = SDWAN_SECTIONS.map(def => {
      const failure = def.id in failures ? failures[def.id] : (devicesFailed ? 'Cisco Viptela and Meraki devices' : null);
      const usesDevices = !(def.id in failures) || def.id === CONTROL_SECTION.id;
      return {
        ...this.sectionView(def, failure ? [] : rows[def.id], false, !!failure, failure ? `Unable to load ${failure}.` : ''),
        sourceNote: SDWAN_SOURCE_NOTES[def.id] + (usesDevices ? failedNote : '')
      };
    });

    return {
      exec: this.execView(devices, devicesFailed, failedNote),
      sections,
      remediation: {
        data: live.remediation.ok ? this.remediation(live.remediation.data, since, filters, index) : emptyRemediation(),
        sourceNote: SDWAN_SOURCE_NOTES.remediation,
        loading: false,
        error: !live.remediation.ok
      }
    };
  }

  private sectionView(def: SdwanSectionDef, rows: any[], loading: boolean, error: boolean, errorText: string): SdwanSectionView {
    return { def, rows, stats: def.stats(rows), sourceNote: SDWAN_SOURCE_NOTES[def.id], loading, error, errorText };
  }

  /** Manufacturer / Type / Model filters; a record with no known device only passes when no filter is set. */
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

  private execView(devices: SdwanLiveDevice[], failed: boolean, failedNote: string): SdwanExecView {
    if (failed) {
      return { kpis: [], sourceNote: SDWAN_SOURCE_NOTES.exec, loading: false, error: true };
    }
    const viptela = devices.filter(d => d.vendor === 'Cisco Viptela');
    const ofType = (t: string) => viptela.filter(d => d.deviceType === t);
    const invalid = viptela.filter(d => d.cert === 'Expired' || d.cert === 'Invalid').length;
    const kpi = (label: string, list: SdwanLiveDevice[], tip: string): SdwanExecKpi => ({
      label, value: pad2(list.length), tip,
      status: !list.length ? 'N/A' : list.some(d => d.health === 'Critical') ? 'Warning' : 'Healthy'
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
      sourceNote: SDWAN_SOURCE_NOTES.exec + failedNote, loading: false, error: false
    };
  }

  private remediation(runs: SdwanRemediationRunApi[], since: number, filters: SdwanFilters, index: DeviceIndex): SdwanRemediation {
    const scoped = runs.filter(r => (toMs(r.start_time) ?? 0) >= since && this.matches(index.named(r.device), filters));
    const status = (s: string) => scoped.filter(r => (r.status || '').toLowerCase() === s).length;
    const durations = scoped.filter(r => (r.status || '').toLowerCase() === 'success' && typeof r.duration_minutes === 'number')
      .map(r => r.duration_minutes);
    const counts = new Map<string, number>();
    scoped.forEach(r => counts.set(r.name || 'Unnamed runbook', (counts.get(r.name || 'Unnamed runbook') || 0) + 1));
    const actions = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
      .map(([name, count], i) => ({ name, count, color: SDWAN_SERIES_COLORS[i % SDWAN_SERIES_COLORS.length] }));
    return {
      successful: status('success'),
      failed: status('failed'),
      running: status('running'),
      avgMinutes: durations.length ? durations.reduce((s, v) => s + v, 0) / durations.length : null,
      actions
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
    const ctrl = ratio(d.vsmart_control);
    const cpu = usage(d.cpu_load);
    const mem = usage(d.memory_utilization);
    return {
      uuid: d.uuid,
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
      bfd: ratio(d.bfd),
      cpu,
      mem,
      cores: typeof d.total_cpu_count === 'number' ? d.total_cpu_count : null,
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
      uuid: d.uuid,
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
      bfd: 'N/A',
      cpu: null,
      mem: null,
      cores: null,
      health: rollupHealth(status, reach, [], 'Cloud Managed', 'Dashboard'),
      sw: d.firmware || null,
      serial: d.device_serial || null,
      syncAge: secondsSince(d.configuration_updated_at, now)
    };
  }

  private alertRow(a: SdwanAlertApi, index: DeviceIndex): SdwanAlertRow {
    const device = index.named(a.device_name);
    const severity = (a.severity || '').toLowerCase();
    const resolved = (a.status || '').toLowerCase() === 'resolved';
    return {
      sev: severity === 'critical' ? 'Critical' : severity === 'warning' ? 'Warning' : 'Informational',
      device: a.device_name || 'N/A',
      site: device?.site || 'N/A',
      alert: a.event_metric || a.description || 'N/A',
      detail: a.description || '',
      cur: 'N/A',
      thr: 'N/A',
      gen: toMs(a.alert_datetime) ?? toMs(a.last_event_datetime) ?? 0,
      status: resolved ? 'Cleared' : a.is_acknowledged ? 'Acknowledged' : 'Active'
    };
  }

  private reachRow(d: SdwanLiveDevice): SdwanReachRow {
    const meraki = d.vendor === 'Cisco Meraki';
    return {
      name: d.name,
      site: d.site || 'N/A',
      last: formatAge(d.syncAge),
      reach: d.reach,
      resp: d.reach === 'Reachable' ? 'Success' : d.reach === 'Unreachable' ? 'Request Timed Out' : 'N/A',
      state: meraki
        ? (d.status === 'Up' ? 'Online' : d.status === 'Degraded' ? 'Warning' : d.status === 'Down' ? 'Offline' : 'N/A')
        : d.status,
      uptime: d.uptimeDays,
      avail: null
    };
  }

  private healthRow(d: SdwanLiveDevice): SdwanHealthRow {
    return {
      name: d.name, vendor: d.vendor, type: d.type || '', model: d.model || '', site: d.site || '', ip: d.ip || '',
      dstatus: d.status, reach: d.reach, uptime: d.uptimeDays, cert: d.cert, ctrl: d.ctrl,
      cpu: d.cpu, mem: d.mem, disk: null, health: d.health
    };
  }

  private controlRow(d: SdwanLiveDevice, live: SdwanLiveResult, index: DeviceIndex): SdwanControlRow {
    const certv = certText(d);
    if (d.vendor === 'Cisco Meraki') {
      const conn = d.status === 'Up' || d.status === 'Degraded' ? 'Dashboard Connected' : d.status === 'Down' ? 'Disconnected' : 'N/A';
      return {
        name: d.name, vendor: d.vendor, conn, vmanage: 'N/A', vsmart: 'N/A', vbond: 'N/A', autovpn: 'N/A', bfd: 'N/A', certv,
        overall: overallControl(conn, d.cert, d.health)
      };
    }
    // Sessions are recorded from either end; take both so edges and controllers both see their peers.
    const peers: { type: string; up: boolean }[] = [];
    live.control.data.forEach(c => {
      const up = (c.state || '').toLowerCase() === 'up';
      if (index.of(c.device) === d && c.connected_device?.device_type) {
        peers.push({ type: c.connected_device.device_type.toLowerCase(), up });
      } else if (index.of(c.connected_device) === d && c.device?.device_type) {
        peers.push({ type: c.device.device_type.toLowerCase(), up });
      }
    });
    const session = (type: string) => {
      const list = peers.filter(p => p.type === type);
      return d.deviceType === type || !list.length ? 'N/A' : list.some(p => p.up) ? 'Up' : 'Down';
    };
    const vmanage = session('vmanage');
    const vsmart = session('vsmart');
    const vbond = session('vbond');
    const known = [vmanage, vsmart, vbond].filter(s => s !== 'N/A');
    let conn: string;
    if (known.length) {
      conn = known.every(s => s === 'Up') ? 'Connected' : known.some(s => s === 'Up') ? 'Partial' : 'Disconnected';
    } else {
      const [up, expected] = d.ctrl.split('/').map(n => parseInt(n, 10));
      conn = isNaN(up) || isNaN(expected) || !expected ? 'N/A' : up >= expected ? 'Connected' : up > 0 ? 'Partial' : 'Disconnected';
    }
    const sessions = live.bfd.data.filter(b => index.of(b.device) === d);
    const bfd = sessions.length
      ? `${sessions.filter(b => (b.state || '').toLowerCase() === 'up').length}/${sessions.length}`
      : d.bfd;
    return {
      name: d.name, vendor: d.vendor, conn, vmanage, vsmart, vbond, autovpn: 'N/A', bfd, certv,
      overall: overallControl(conn, d.cert, d.health)
    };
  }

  private tunnelRow(t: ViptelaTunnelApi, index: DeviceIndex): SdwanTunnelRow {
    const src = index.of(t.device)?.name || t.device?.name || 'N/A';
    const key = TUNNEL_KEY.exec(t.device_data_key || '');
    const dstIp = key ? key[3] : null;
    const dst = index.withIp(dstIp)?.name || dstIp || 'N/A';
    const color = t.tunnel_type || (key ? key[2] : '') || 'N/A';
    const encapRaw = ((key ? key[5] : '') || t.protocol || '').toLowerCase();
    const lat = num(t.latency);
    const jit = num(t.jitter);
    const loss = num(t.loss_percentage);
    const raw = (t.state || '').toLowerCase();
    const health = raw === 'down' ? 'Critical' : raw === 'up' ? pathHealth(lat, jit, loss, 'Healthy') : 'Unknown';
    return {
      tunnel: `${src} → ${dst}${color !== 'N/A' ? ` (${color})` : ''}`,
      src,
      dst,
      color,
      encap: encapRaw === 'ipsec' ? 'IPsec' : encapRaw === 'gre' ? 'GRE' : encapRaw ? encapRaw.toUpperCase() : 'N/A',
      state: raw === 'down' ? 'Down' : raw === 'up' ? (health === 'Healthy' ? 'Up' : 'Degraded') : 'N/A',
      lat, jit, loss,
      bytes: t.tx_octets == null && t.rx_octets == null ? null : (t.tx_octets || 0) + (t.rx_octets || 0),
      sla: 'N/A',
      health
    };
  }

  /** One row per Viptela device that has tunnels, BFD sessions or OMP peers; null when it has none. */
  private routingRow(d: SdwanLiveDevice, tunnels: SdwanTunnelRow[], live: SdwanLiveResult, index: DeviceIndex): SdwanRoutingRow | null {
    const own = tunnels.filter(t => t.src === d.name);
    const bfd = live.bfd.data.filter(b => index.of(b.device) === d);
    const omp = live.omp.data.filter(o => index.of(o.device) === d);
    if (!own.length && !bfd.length && !omp.length) {
      return null;
    }
    const isUp = (s: string) => (s || '').toLowerCase() === 'up';
    const measured = own.filter(t => t.state !== 'Down');
    const lat = mean(measured.map(t => t.lat));
    const jit = mean(measured.map(t => t.jit));
    const loss = mean(measured.map(t => t.loss));
    const tunnel = own.some(t => t.state === 'Up' || t.state === 'Degraded') ? 'Up'
      : own.length && own.every(t => t.state === 'Down') ? 'Down' : 'N/A';
    const ompDown = omp.length > 0 && !omp.some(o => isUp(o.state));
    const anyUp = tunnel === 'Up' || omp.some(o => isUp(o.state)) || bfd.some(b => isUp(b.state));
    return {
      name: d.name,
      color: [...new Set(own.map(t => t.color).filter(c => c !== 'N/A'))].join(', ') || 'N/A',
      omp: null,
      bfd: bfd.length ? `${bfd.filter(b => isUp(b.state)).length}/${bfd.length}` : d.bfd,
      tunnel,
      lat, jit, loss,
      status: tunnel === 'Down' || ompDown ? 'Critical' : anyUp ? pathHealth(lat, jit, loss, 'Optimal') : 'N/A'
    };
  }

  private wanIfRow(i: ViptelaInterfaceApi, index: DeviceIndex): SdwanWanIfRow {
    const oper = (i.operational_status || '').toLowerCase();
    return {
      name: index.of(i.device)?.name || i.device?.name || 'N/A',
      intf: i.name || 'N/A',
      itype: i.interface_type || 'N/A',
      role: `Transport (VPN ${i.vpn_id})`,
      ip: i.ip_address || 'N/A',
      admin: 'N/A',
      oper: oper === 'up' ? 'Up' : oper === 'down' ? 'Down' : 'N/A',
      speed: speedText(num(i.speed)),
      inT: 'N/A', outT: 'N/A', inP: 'N/A', outP: 'N/A',
      drops: addKnown(i.rx_discards, i.tx_discards),
      errs: addKnown(i.rx_errors, i.tx_errors),
      util: null
    };
  }

  private resourceRow(d: SdwanLiveDevice): SdwanResourceRow {
    return {
      name: d.name, vendor: d.vendor, cpu: d.cpu, cores: d.cores, load: 'N/A', memUsed: 'N/A', mem: d.mem,
      diskUsed: 'N/A', disk: null, procs: null, health: d.health, uptime: d.uptimeDays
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

  private capacityRow(d: SdwanLiveDevice): SdwanCapacityRow {
    return {
      name: d.name, totMem: null, usedMem: null, totDisk: null, usedDisk: null, cores: d.cores, procs: null,
      uptime: d.uptimeDays, memPct: d.mem, diskPct: null
    };
  }

  private inventoryRow(d: SdwanLiveDevice, wanInterfaces: ViptelaInterfaceApi[], index: DeviceIndex): SdwanInventoryRow {
    const wan = wanInterfaces.find(i => i.ip_address && index.of(i.device) === d);
    return {
      name: d.name, vendor: d.vendor, model: d.model || 'N/A', type: d.typeLabel, site: d.site || 'N/A',
      region: 'N/A', wan: wan ? wan.ip_address : 'N/A', lan: d.lanIp || 'N/A', sw: d.sw || 'N/A', serial: d.serial || 'N/A',
      syncAge: d.syncAge
    };
  }
}

/* ---------------------------------------------------------------------------
 * Mapping helpers
 * ------------------------------------------------------------------------- */

const VIPTELA_TYPE_LABELS: { [type: string]: string } = {
  vedge: 'Edge Router', vsmart: 'vSmart Controller', vbond: 'vBond Orchestrator', vmanage: 'vManage'
};

/** vManage tunnel key: <src system IP>-<src color>-<dst system IP>-<dst color>-<encapsulation>. */
const TUNNEL_KEY = /^(\d{1,3}(?:\.\d{1,3}){3})-(.+)-(\d{1,3}(?:\.\d{1,3}){3})-(.+)-([a-z]+)$/i;

const pad2 = (n: number) => String(n).padStart(2, '0');

function emptyRemediation(): SdwanRemediation {
  return { successful: 0, failed: 0, running: 0, avgMinutes: null, actions: [] };
}

function rangeHours(range: string): number {
  return (SDWAN_RANGE_OPTIONS.find(o => o.value === range) || SDWAN_RANGE_OPTIONS[0]).hours;
}

function toMs(value: string | null | undefined): number | null {
  const ms = value ? Date.parse(value) : NaN;
  return isNaN(ms) ? null : ms;
}

function num(value: string | number | null | undefined): number | null {
  if (value == null || value === '') {
    return null;
  }
  const n = typeof value === 'number' ? value : parseFloat(value);
  return isNaN(n) ? null : n;
}

/** Sum of the reported values; null when neither was reported. */
function addKnown(a: number | null, b: number | null): number | null {
  return a == null && b == null ? null : (a || 0) + (b || 0);
}

function mean(values: (number | null)[]): number | null {
  const v = values.filter(x => x != null);
  return v.length ? Math.round(v.reduce((s, x) => s + x, 0) / v.length * 100) / 100 : null;
}

function daysSince(value: string, now: number): number | null {
  const ms = toMs(value);
  return ms == null ? null : Math.max(0, Math.floor((now - ms) / DAY_MS));
}

function secondsSince(value: string, now: number): number | null {
  const ms = toMs(value);
  return ms == null ? null : Math.max(0, Math.round((now - ms) / 1000));
}

function speedText(mbps: number | null): string {
  if (mbps == null) {
    return 'N/A';
  }
  return mbps >= 1000 ? `${Math.round(mbps / 100) / 10} Gbps` : `${Math.round(mbps)} Mbps`;
}

function usage(u: { consumed?: number } | null): number | null {
  return u && typeof u.consumed === 'number' ? Math.round(u.consumed) : null;
}

function reachOf(value: string): string {
  const v = (value || '').toLowerCase();
  return v === 'reachable' ? 'Reachable' : v === 'unreachable' ? 'Unreachable' : 'N/A';
}

/** "up/total" counters from vManage; "-" means none. */
function ratio(value: string): string {
  if (!value) {
    return 'N/A';
  }
  const [up, total] = value.split('/');
  if (total === undefined || total === '-' || total === '') {
    return 'N/A';
  }
  return `${up === '-' ? '0' : up}/${total}`;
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

/** Certificate validity text for the control plane table ("Valid · 212 Days"). */
function certText(d: SdwanLiveDevice): string {
  if (d.cert === 'Cloud Managed' || d.cert === 'N/A') {
    return d.cert;
  }
  return d.certDays == null ? d.cert : `${d.cert} · ${Math.max(0, d.certDays)} Days`;
}

function overallControl(conn: string, cert: string, health: string): string {
  if (conn === 'Disconnected' || cert === 'Expired' || cert === 'Invalid') {
    return 'Critical';
  }
  if (conn === 'Partial' || cert === 'Expiring Soon') {
    return 'Warning';
  }
  if (conn === 'Connected' || conn === 'Dashboard Connected') {
    return 'Healthy';
  }
  return health === 'Critical' ? 'Critical' : 'Unknown';
}

/** Path quality against the latency / jitter / loss thresholds; `ok` when nothing is breached. */
function pathHealth(lat: number | null, jit: number | null, loss: number | null, ok: string): string {
  if ((loss != null && loss >= 1) || (lat != null && lat > 60) || (jit != null && jit > 20)) {
    return 'Critical';
  }
  if ((loss != null && loss > 0.1) || (lat != null && lat > 30) || (jit != null && jit > 10)) {
    return 'Warning';
  }
  return ok;
}

/**
 * Health roll-up: Critical when the device is down or unreachable; Warning when CPU / memory is at
 * 60% or above, the certificate needs attention, or controller connections are partial; Healthy when
 * up and reachable; Unknown when nothing was reported.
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
