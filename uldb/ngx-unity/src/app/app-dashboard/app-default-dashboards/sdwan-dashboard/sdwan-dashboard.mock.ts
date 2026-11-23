/**
 * Demo dataset for the SD-WAN dashboard, taken from the approved HTML mockup.
 *
 * Used only for sections that have no UnityOne API yet (and for the live-capable
 * sections when no Cisco Viptela / Meraki device is discovered). Every section fed
 * from here is labelled "Demo data" in the UI. Replace a dataset by returning API
 * rows of the same shape from SdwanDashboardService; the sections need no change.
 */
import {
  SdwanAlertRow, SdwanCapacityRow, SdwanCertRow, SdwanControlRow, SdwanDeviceRef, SdwanExecKpi, SdwanHealthRow,
  SdwanInventoryRow, SdwanReachRow, SdwanRemediation, SdwanResourceRow, SdwanRoutingRow, SdwanTunnelRow, SdwanWanIfRow
} from './sdwan-dashboard.type';
import { SDWAN_EXEC_TIPS } from './sdwan-dashboard.const';

const MINUTE_MS = 60 * 1000;

/** Executive Summary reference values (mockup). */
export const SDWAN_DEMO_EXEC: SdwanExecKpi[] = [
  { label: 'Total Devices', value: '128', status: 'Healthy', tip: SDWAN_EXEC_TIPS.total },
  { label: 'vEdge Devices', value: '52', status: 'Healthy', tip: SDWAN_EXEC_TIPS.vedge },
  { label: 'vManage Devices', value: '02', status: 'Healthy', tip: SDWAN_EXEC_TIPS.vmanage },
  { label: 'vSmart Devices', value: '04', status: 'Healthy', tip: SDWAN_EXEC_TIPS.vsmart },
  { label: 'vBond Devices', value: '02', status: 'Healthy', tip: SDWAN_EXEC_TIPS.vbond },
  { label: 'Invalid Certificates', value: '03', status: 'Healthy', tip: SDWAN_EXEC_TIPS.invalidCerts }
];

/** 3. SD-WAN Device Health; also the vendor / type / model reference for every demo row. */
export const SDWAN_DEMO_HEALTH: SdwanHealthRow[] = [
  { name: 'BR1-vEdge-01', vendor: 'Cisco Viptela', type: 'Edge', model: 'vEdge Cloud', site: 'Branch 1', ip: '10.0.0.1', dstatus: 'Up', reach: 'Reachable', uptime: 218, cert: 'Valid', ctrl: '3/3', cpu: 5, mem: 37, disk: 20, health: 'Healthy' },
  { name: 'BR2-vEdge-01', vendor: 'Cisco Viptela', type: 'Edge', model: 'vEdge Cloud', site: 'Branch 2', ip: '10.1.0.1', dstatus: 'Up', reach: 'Reachable', uptime: 156, cert: 'Valid', ctrl: '3/3', cpu: 6, mem: 53, disk: 30, health: 'Healthy' },
  { name: 'DC1-cEdge-01', vendor: 'Cisco Viptela', type: 'Edge', model: 'cEdge ISR', site: 'Frankfurt DC', ip: '10.2.0.1', dstatus: 'Up', reach: 'Reachable', uptime: 342, cert: 'Valid', ctrl: '3/3', cpu: 7, mem: 60, disk: 33, health: 'Healthy' },
  { name: 'DC2-cEdge-01', vendor: 'Cisco Viptela', type: 'Edge', model: 'cEdge ISR', site: 'Dallas DC', ip: '10.3.0.1', dstatus: 'Up', reach: 'Reachable', uptime: 198, cert: 'Expiring Soon', ctrl: '2/3', cpu: 8, mem: 80, disk: 62, health: 'Warning' },
  { name: 'HQ-cEdge-01', vendor: 'Cisco Viptela', type: 'Edge', model: 'cEdge ISR', site: 'London HQ', ip: '10.4.0.1', dstatus: 'Up', reach: 'Reachable', uptime: 410, cert: 'Valid', ctrl: '3/3', cpu: 9, mem: 44, disk: 28, health: 'Healthy' },
  { name: 'MX250-HQ', vendor: 'Cisco Meraki', type: 'Edge', model: 'MX250', site: 'London HQ', ip: '10.6.0.1', dstatus: 'Up', reach: 'Reachable', uptime: 286, cert: 'Cloud Managed', ctrl: 'Dashboard', cpu: 11, mem: 36, disk: 24, health: 'Healthy' },
  { name: 'MX95-Branch12', vendor: 'Cisco Meraki', type: 'Edge', model: 'MX95', site: 'Branch 12', ip: '10.5.0.1', dstatus: 'Up', reach: 'Reachable', uptime: 132, cert: 'Cloud Managed', ctrl: 'Dashboard', cpu: 10, mem: 45, disk: 29, health: 'Healthy' },
  { name: 'MX85-Branch15', vendor: 'Cisco Meraki', type: 'Edge', model: 'MX85', site: 'Branch 15', ip: '10.7.0.1', dstatus: 'Up', reach: 'Reachable', uptime: 97, cert: 'Cloud Managed', ctrl: 'Dashboard', cpu: 12, mem: 61, disk: 41, health: 'Warning' },
  { name: 'MX68-Store21', vendor: 'Cisco Meraki', type: 'Edge', model: 'MX68', site: 'Store 21', ip: '10.8.0.1', dstatus: 'Down', reach: 'Unreachable', uptime: null, cert: 'Cloud Managed', ctrl: 'Dashboard', cpu: 13, mem: 41, disk: 32, health: 'Critical' },
  { name: 'DR-cEdge-01', vendor: 'Cisco Viptela', type: 'Edge', model: 'cEdge ISR', site: 'Amsterdam DR', ip: '10.9.0.1', dstatus: 'Up', reach: 'Reachable', uptime: 174, cert: 'Expired', ctrl: '3/3', cpu: 14, mem: 84, disk: 67, health: 'Warning' }
];

export const SDWAN_DEMO_DEVICES: SdwanDeviceRef[] = SDWAN_DEMO_HEALTH.map(d => ({
  name: d.name, vendor: d.vendor, type: d.type as SdwanDeviceRef['type'], model: d.model
}));

/** 1. Alerts & Threshold Violations. minutesAgo is relative to page load so the time range filter applies. */
const DEMO_ALERTS: (Omit<SdwanAlertRow, 'gen'> & { minutesAgo: number })[] = [
  { sev: 'Critical', device: 'BR2-vEdge-01', site: 'Branch 2', alert: 'Device Unreachable', cur: 'Unreachable', thr: 'Reachable', minutesAgo: 5, status: 'Active' },
  { sev: 'Critical', device: 'MX68-Store21', site: 'Retail Store 21', alert: 'WAN Interface Down', cur: 'Down', thr: 'Up', minutesAgo: 22, status: 'Active' },
  { sev: 'Critical', device: 'DC2-cEdge-01', site: 'Dallas DC', alert: 'BFD Session Failure', cur: '5/8 Sessions Up', thr: '8/8 Sessions Up', minutesAgo: 46, status: 'Active' },
  { sev: 'Warning', device: 'DR-cEdge-01', site: 'Amsterdam DR', alert: 'Certificate Expiring Soon', cur: '18 Days Remaining', thr: '30 Days', minutesAgo: 58, status: 'Active' },
  { sev: 'Warning', device: 'DC2-cEdge-01', site: 'Dallas DC', alert: 'High Memory Utilization', cur: '84%', thr: '80%', minutesAgo: 75, status: 'Acknowledged' },
  { sev: 'Warning', device: 'MX85-Branch15', site: 'Branch 15', alert: 'High WAN Latency', cur: '46 ms', thr: '30 ms', minutesAgo: 88, status: 'Active' },
  { sev: 'Warning', device: 'HQ-cEdge-01', site: 'London HQ', alert: 'Packet Loss Detected', cur: '1.20%', thr: '1.00%', minutesAgo: 102, status: 'Active' },
  { sev: 'Informational', device: 'MX250-HQ', site: 'London HQ', alert: 'AutoVPN Tunnel Restored', cur: 'Tunnel Up', thr: 'N/A', minutesAgo: 114, status: 'Cleared' },
  { sev: 'Informational', device: 'BR1-vEdge-01', site: 'Branch 1', alert: 'Configuration Synchronized', cur: 'Successful', thr: 'N/A', minutesAgo: 130, status: 'Closed' },
  { sev: 'Informational', device: 'DC1-cEdge-01', site: 'Frankfurt DC', alert: 'Software Upgrade Completed', cur: 'Version 20.13.1', thr: 'Scheduled Upgrade', minutesAgo: 165, status: 'Closed' }
];

export function sdwanDemoAlerts(now: number): SdwanAlertRow[] {
  return DEMO_ALERTS.map(({ minutesAgo, ...a }) => ({ ...a, gen: now - minutesAgo * MINUTE_MS }));
}

/** 2. Device Reachability */
export const SDWAN_DEMO_REACH: SdwanReachRow[] = [
  { name: 'BR1-vEdge-01', site: 'Branch 1', last: 'Just Now', reach: 'Reachable', resp: 'Success', state: 'Up', uptime: 218, avail: 99.98 },
  { name: 'BR2-vEdge-01', site: 'Branch 2', last: '2 min ago', reach: 'Reachable', resp: 'Success', state: 'Up', uptime: 156, avail: 99.95 },
  { name: 'DC1-cEdge-01', site: 'Frankfurt DC', last: 'Just Now', reach: 'Reachable', resp: 'Success', state: 'Up', uptime: 342, avail: 100.00 },
  { name: 'DC2-cEdge-01', site: 'Dallas DC', last: '1 min ago', reach: 'Reachable', resp: 'Success', state: 'Warning', uptime: 198, avail: 99.92 },
  { name: 'HQ-cEdge-01', site: 'London HQ', last: 'Just Now', reach: 'Reachable', resp: 'Success', state: 'Up', uptime: 410, avail: 99.99 },
  { name: 'MX250-HQ', site: 'London HQ', last: 'Just Now', reach: 'Reachable', resp: 'Success', state: 'Online', uptime: 286, avail: 99.97 },
  { name: 'MX95-Branch12', site: 'Branch 12', last: '3 min ago', reach: 'Reachable', resp: 'Success', state: 'Online', uptime: 132, avail: 99.94 },
  { name: 'MX85-Branch15', site: 'Branch 15', last: '12 min ago', reach: 'Reachable', resp: 'High Latency', state: 'Online', uptime: 97, avail: 98.85 },
  { name: 'MX68-Store21', site: 'Store 21', last: '1 hour ago', reach: 'Unreachable', resp: 'Request Timed Out', state: 'Offline', uptime: null, avail: 95.42 },
  { name: 'DR-cEdge-01', site: 'Amsterdam DR', last: '5 min ago', reach: 'Reachable', resp: 'Success', state: 'Up', uptime: 174, avail: 99.90 }
];

/** 4. Control Plane Status */
export const SDWAN_DEMO_CONTROL: SdwanControlRow[] = [
  { name: 'BR1-vEdge-01', vendor: 'Cisco Viptela', conn: 'Connected', vmanage: 'Up', vsmart: 'Up', vbond: 'Up', autovpn: 'N/A', bfd: '5/5 Up', certv: 'Valid (180 Days Left)', overall: 'Healthy' },
  { name: 'BR2-vEdge-01', vendor: 'Cisco Viptela', conn: 'Connected', vmanage: 'Up', vsmart: 'Up', vbond: 'Up', autovpn: 'N/A', bfd: '4/4 Up', certv: 'Valid (225 Days Left)', overall: 'Healthy' },
  { name: 'DC1-cEdge-01', vendor: 'Cisco Viptela', conn: 'Connected', vmanage: 'Up', vsmart: 'Up', vbond: 'Up', autovpn: 'N/A', bfd: '8/8 Up', certv: 'Valid (205 Days Left)', overall: 'Healthy' },
  { name: 'DC2-cEdge-01', vendor: 'Cisco Viptela', conn: 'Partial', vmanage: 'Up', vsmart: 'Up', vbond: 'Down', autovpn: 'N/A', bfd: '6/8 Up', certv: 'Expiring (22 Days Left)', overall: 'Warning' },
  { name: 'HQ-cEdge-01', vendor: 'Cisco Viptela', conn: 'Connected', vmanage: 'Up', vsmart: 'Up', vbond: 'Up', autovpn: 'N/A', bfd: '10/10 Up', certv: 'Valid (272 Days Left)', overall: 'Healthy' },
  { name: 'MX250-HQ', vendor: 'Cisco Meraki', conn: 'Dashboard Connected', vmanage: 'N/A', vsmart: 'N/A', vbond: 'N/A', autovpn: 'Connected', bfd: 'N/A', certv: 'Cloud Managed', overall: 'Healthy' },
  { name: 'MX95-Branch12', vendor: 'Cisco Meraki', conn: 'Dashboard Connected', vmanage: 'N/A', vsmart: 'N/A', vbond: 'N/A', autovpn: 'Connected', bfd: 'N/A', certv: 'Cloud Managed', overall: 'Healthy' },
  { name: 'MX85-Branch15', vendor: 'Cisco Meraki', conn: 'Dashboard Connected', vmanage: 'N/A', vsmart: 'N/A', vbond: 'N/A', autovpn: 'Degraded', bfd: 'N/A', certv: 'Cloud Managed', overall: 'Warning' },
  { name: 'MX68-Store21', vendor: 'Cisco Meraki', conn: 'Dashboard Connected', vmanage: 'N/A', vsmart: 'N/A', vbond: 'N/A', autovpn: 'Connected', bfd: 'N/A', certv: 'Cloud Managed', overall: 'Healthy' },
  { name: 'DR-cEdge-01', vendor: 'Cisco Viptela', conn: 'Connected', vmanage: 'Up', vsmart: 'Up', vbond: 'Up', autovpn: 'N/A', bfd: '7/7 Up', certv: 'Expired (0 Days Left)', overall: 'Warning' }
];

/** 5. SD-WAN Tunnel Health */
export const SDWAN_DEMO_TUNNELS: SdwanTunnelRow[] = [
  { tunnel: 'BR1-MPLS-to-DC1', src: 'BR1-vEdge-01', dst: 'DC1-cEdge-01', color: 'MPLS', encap: 'IPsec', state: 'Up', lat: 12, jit: 2, loss: 0.01, tput: '185 Mbps', sla: 'Business-Critical', health: 'Healthy' },
  { tunnel: 'BR1-INET-to-DC1', src: 'BR1-vEdge-01', dst: 'DC1-cEdge-01', color: 'Biz-Internet', encap: 'IPsec', state: 'Up', lat: 28, jit: 5, loss: 0.06, tput: '92 Mbps', sla: 'Default', health: 'Healthy' },
  { tunnel: 'BR2-MPLS-to-DC1', src: 'BR2-vEdge-01', dst: 'DC1-cEdge-01', color: 'MPLS', encap: 'IPsec', state: 'Up', lat: 15, jit: 3, loss: 0.02, tput: '214 Mbps', sla: 'Business-Critical', health: 'Healthy' },
  { tunnel: 'DC1-to-DC2-Core', src: 'DC1-cEdge-01', dst: 'DC2-cEdge-01', color: 'MPLS', encap: 'IPsec', state: 'Up', lat: 6, jit: 1, loss: 0.00, tput: '2.45 Gbps', sla: 'Business-Critical', health: 'Healthy' },
  { tunnel: 'DC2-INET-to-HQ', src: 'DC2-cEdge-01', dst: 'HQ-cEdge-01', color: 'Public-Internet', encap: 'IPsec', state: 'Degraded', lat: 42, jit: 11, loss: 0.42, tput: '318 Mbps', sla: 'Business-Critical', health: 'Warning' },
  { tunnel: 'HQ-MPLS-to-DC1', src: 'HQ-cEdge-01', dst: 'DC1-cEdge-01', color: 'MPLS', encap: 'IPsec', state: 'Up', lat: 8, jit: 1, loss: 0.00, tput: '365 Mbps', sla: 'Business-Critical', health: 'Healthy' },
  { tunnel: 'HQ-INET-to-DR', src: 'HQ-cEdge-01', dst: 'DR-cEdge-01', color: 'Biz-Internet', encap: 'IPsec', state: 'Up', lat: 24, jit: 6, loss: 1.20, tput: '148 Mbps', sla: 'Default', health: 'Warning' },
  { tunnel: 'MX250-AutoVPN-Hub', src: 'MX250-HQ', dst: 'MX95-Branch12', color: 'AutoVPN', encap: 'AutoVPN', state: 'Up', lat: 19, jit: 4, loss: 0.05, tput: '118 Mbps', sla: 'Default', health: 'Healthy' },
  { tunnel: 'MX250-to-MX85', src: 'MX250-HQ', dst: 'MX85-Branch15', color: 'AutoVPN (LTE)', encap: 'AutoVPN', state: 'Degraded', lat: 86, jit: 24, loss: 1.35, tput: '34 Mbps', sla: 'Default', health: 'Warning' },
  { tunnel: 'MX250-to-MX68', src: 'MX250-HQ', dst: 'MX68-Store21', color: 'AutoVPN', encap: 'AutoVPN', state: 'Down', lat: 0, jit: 0, loss: 100, tput: '0 Mbps', sla: 'Default', health: 'Critical' },
  { tunnel: 'DR-MPLS-to-DC1', src: 'DR-cEdge-01', dst: 'DC1-cEdge-01', color: 'MPLS', encap: 'IPsec', state: 'Up', lat: 21, jit: 5, loss: 0.08, tput: '268 Mbps', sla: 'Business-Critical', health: 'Healthy' },
  { tunnel: 'DR-INET-to-DC2', src: 'DR-cEdge-01', dst: 'DC2-cEdge-01', color: 'Biz-Internet', encap: 'IPsec', state: 'Up', lat: 33, jit: 7, loss: 0.11, tput: '176 Mbps', sla: 'Default', health: 'Healthy' }
];

/** 6. Routing & Path Health */
export const SDWAN_DEMO_ROUTING: SdwanRoutingRow[] = [
  { name: 'BR1-vEdge-01', color: 'MPLS / Biz-Internet', omp: 412, bfd: '5/5', tunnel: 'Up', lat: 12, jit: 2, loss: 0.01, status: 'Optimal' },
  { name: 'BR2-vEdge-01', color: 'MPLS / Biz-Internet', omp: 398, bfd: '4/4', tunnel: 'Up', lat: 15, jit: 3, loss: 0.02, status: 'Optimal' },
  { name: 'DC1-cEdge-01', color: 'MPLS / Public-Internet', omp: 1284, bfd: '8/8', tunnel: 'Up', lat: 6, jit: 1, loss: 0.00, status: 'Optimal' },
  { name: 'DC2-cEdge-01', color: 'MPLS / Public-Internet', omp: 1176, bfd: '6/8', tunnel: 'Degraded', lat: 42, jit: 11, loss: 0.42, status: 'Warning' },
  { name: 'HQ-cEdge-01', color: 'MPLS / Biz-Internet', omp: 1462, bfd: '10/10', tunnel: 'Up', lat: 8, jit: 1, loss: 0.00, status: 'Optimal' },
  { name: 'MX250-HQ', color: 'AutoVPN Hub', omp: 864, bfd: 'N/A', tunnel: 'Up', lat: 11, jit: 2, loss: 0.01, status: 'Optimal' },
  { name: 'MX95-Branch12', color: 'AutoVPN Spoke', omp: 326, bfd: 'N/A', tunnel: 'Up', lat: 19, jit: 4, loss: 0.05, status: 'Optimal' },
  { name: 'MX85-Branch15', color: 'AutoVPN Spoke (LTE)', omp: 298, bfd: 'N/A', tunnel: 'Degraded', lat: 86, jit: 24, loss: 1.35, status: 'Warning' },
  { name: 'MX68-Store21', color: 'AutoVPN Spoke', omp: 0, bfd: 'N/A', tunnel: 'Down', lat: null, jit: null, loss: 100, status: 'Critical' },
  { name: 'DR-cEdge-01', color: 'MPLS / Biz-Internet', omp: 1032, bfd: '7/7', tunnel: 'Up', lat: 21, jit: 5, loss: 0.08, status: 'Optimal' }
];

/** 7. WAN Interface Performance */
export const SDWAN_DEMO_WANIF: SdwanWanIfRow[] = [
  { name: 'BR1-vEdge-01', intf: 'GigabitEthernet0/0', itype: 'Ethernet', role: 'WAN (MPLS)', ip: '10.1.1.2', admin: 'Up', oper: 'Up', speed: '1 Gbps', inT: '185 Mbps', outT: '142 Mbps', inP: '18.2 M', outP: '16.8 M', drops: 0, errs: 0, util: 33 },
  { name: 'BR1-vEdge-01', intf: 'GigabitEthernet0/1', itype: 'Ethernet', role: 'WAN (Internet)', ip: '172.16.10.2', admin: 'Up', oper: 'Up', speed: '500 Mbps', inT: '92 Mbps', outT: '84 Mbps', inP: '9.6 M', outP: '8.8 M', drops: 2, errs: 0, util: 35 },
  { name: 'BR2-vEdge-01', intf: 'GigabitEthernet0/0', itype: 'Ethernet', role: 'WAN (MPLS)', ip: '10.2.1.2', admin: 'Up', oper: 'Up', speed: '1 Gbps', inT: '214 Mbps', outT: '176 Mbps', inP: '22.1 M', outP: '20.4 M', drops: 0, errs: 0, util: 39 },
  { name: 'DC1-cEdge-01', intf: 'TenGigabitEthernet1/0/0', itype: 'Ethernet', role: 'WAN Core', ip: '192.168.100.2', admin: 'Up', oper: 'Up', speed: '10 Gbps', inT: '2.45 Gbps', outT: '2.18 Gbps', inP: '246.5 M', outP: '232.8 M', drops: 0, errs: 0, util: 46 },
  { name: 'DC2-cEdge-01', intf: 'TenGigabitEthernet1/0/1', itype: 'Ethernet', role: 'WAN Core', ip: '192.168.101.2', admin: 'Up', oper: 'Up', speed: '10 Gbps', inT: '3.12 Gbps', outT: '2.84 Gbps', inP: '315.7 M', outP: '298.2 M', drops: 3, errs: 1, util: 60 },
  { name: 'HQ-cEdge-01', intf: 'GigabitEthernet0/2', itype: 'Ethernet', role: 'LAN', ip: '192.168.10.1', admin: 'Up', oper: 'Up', speed: '1 Gbps', inT: '365 Mbps', outT: '298 Mbps', inP: '36.4 M', outP: '34.7 M', drops: 0, errs: 0, util: 66 },
  { name: 'MX250-HQ', intf: 'Internet 1', itype: 'WAN', role: 'Primary ISP', ip: '203.0.113.10', admin: 'Up', oper: 'Up', speed: '1 Gbps', inT: '425 Mbps', outT: '381 Mbps', inP: '42.8 M', outP: '40.9 M', drops: 1, errs: 0, util: 81 },
  { name: 'MX95-Branch12', intf: 'Internet 2', itype: 'WAN', role: 'Secondary ISP', ip: '198.51.100.25', admin: 'Up', oper: 'Up', speed: '500 Mbps', inT: '118 Mbps', outT: '96 Mbps', inP: '11.9 M', outP: '10.6 M', drops: 0, errs: 0, util: 43 },
  { name: 'MX85-Branch15', intf: 'Cellular', itype: 'LTE/5G', role: 'Backup WAN', ip: '100.64.1.10', admin: 'Up', oper: 'Degraded', speed: '100 Mbps', inT: '34 Mbps', outT: '28 Mbps', inP: '3.6 M', outP: '3.2 M', drops: 12, errs: 3, util: 62 },
  { name: 'MX68-Store21', intf: 'Internet 1', itype: 'WAN', role: 'Primary ISP', ip: '198.51.100.50', admin: 'Down', oper: 'Down', speed: '200 Mbps', inT: '0 Mbps', outT: '0 Mbps', inP: '0', outP: '0', drops: 0, errs: 0, util: 0 },
  { name: 'DR-cEdge-01', intf: 'GigabitEthernet0/0', itype: 'Ethernet', role: 'WAN (MPLS)', ip: '10.9.1.2', admin: 'Up', oper: 'Up', speed: '1 Gbps', inT: '268 Mbps', outT: '241 Mbps', inP: '27.5 M', outP: '25.9 M', drops: 1, errs: 0, util: 52 }
];

/** 10. System Capacity (GB) */
export const SDWAN_DEMO_CAPACITY: SdwanCapacityRow[] = [
  { name: 'BR1-vEdge-01', totMem: 4, usedMem: 1.48, totDisk: 16, usedDisk: 3.2, cores: 4, procs: 348, uptime: 218, memPct: 37, diskPct: 20 },
  { name: 'BR2-vEdge-01', totMem: 4, usedMem: 2.10, totDisk: 16, usedDisk: 4.8, cores: 4, procs: 392, uptime: 156, memPct: 53, diskPct: 30 },
  { name: 'DC1-cEdge-01', totMem: 16, usedMem: 9.60, totDisk: 128, usedDisk: 42.5, cores: 8, procs: 685, uptime: 342, memPct: 60, diskPct: 33 },
  { name: 'DC2-cEdge-01', totMem: 16, usedMem: 12.80, totDisk: 128, usedDisk: 79.8, cores: 8, procs: 812, uptime: 198, memPct: 80, diskPct: 62 },
  { name: 'HQ-cEdge-01', totMem: 16, usedMem: 7.10, totDisk: 128, usedDisk: 35.2, cores: 8, procs: 642, uptime: 410, memPct: 44, diskPct: 28 },
  { name: 'MX250-HQ', totMem: 8, usedMem: 2.90, totDisk: 64, usedDisk: 15.4, cores: 4, procs: 428, uptime: 286, memPct: 36, diskPct: 24 },
  { name: 'MX95-Branch12', totMem: 8, usedMem: 3.60, totDisk: 64, usedDisk: 18.7, cores: 4, procs: 451, uptime: 132, memPct: 45, diskPct: 29 },
  { name: 'MX85-Branch15', totMem: 8, usedMem: 4.90, totDisk: 64, usedDisk: 26.1, cores: 4, procs: 489, uptime: 97, memPct: 61, diskPct: 41 },
  { name: 'MX68-Store21', totMem: 2, usedMem: 0.82, totDisk: 16, usedDisk: 5.1, cores: 2, procs: 276, uptime: 61, memPct: 41, diskPct: 32 },
  { name: 'DR-cEdge-01', totMem: 16, usedMem: 13.40, totDisk: 128, usedDisk: 86.3, cores: 8, procs: 924, uptime: 174, memPct: 84, diskPct: 67 }
];

/** 8. Device Resource Utilization (CPU / memory / disk shared with Device Health, uptime with System Capacity). */
const RESOURCE_EXTRA = [
  { cores: 4, load: '0.42 / 0.38 / 0.31', memUsed: '1.48 GB / 4 GB', diskUsed: '3.2 GB / 16 GB', procs: 348 },
  { cores: 4, load: '0.55 / 0.49 / 0.44', memUsed: '2.10 GB / 4 GB', diskUsed: '4.8 GB / 16 GB', procs: 392 },
  { cores: 8, load: '1.12 / 1.04 / 0.96', memUsed: '9.60 GB / 16 GB', diskUsed: '42.5 GB / 128 GB', procs: 685 },
  { cores: 8, load: '2.84 / 2.61 / 2.40', memUsed: '12.80 GB / 16 GB', diskUsed: '79.8 GB / 128 GB', procs: 812 },
  { cores: 8, load: '1.35 / 1.22 / 1.18', memUsed: '7.10 GB / 16 GB', diskUsed: '35.2 GB / 128 GB', procs: 642 },
  { cores: 4, load: '0.71 / 0.66 / 0.60', memUsed: '2.90 GB / 8 GB', diskUsed: '15.4 GB / 64 GB', procs: 428 },
  { cores: 4, load: '0.64 / 0.58 / 0.55', memUsed: '3.60 GB / 8 GB', diskUsed: '18.7 GB / 64 GB', procs: 451 },
  { cores: 4, load: '1.48 / 1.39 / 1.30', memUsed: '4.90 GB / 8 GB', diskUsed: '26.1 GB / 64 GB', procs: 489 },
  { cores: 2, load: '0.00 / 0.00 / 0.00', memUsed: '0.82 GB / 2 GB', diskUsed: '5.1 GB / 16 GB', procs: 276 },
  { cores: 8, load: '3.16 / 2.98 / 2.75', memUsed: '13.40 GB / 16 GB', diskUsed: '86.3 GB / 128 GB', procs: 924 }
];

export const SDWAN_DEMO_RESOURCE: SdwanResourceRow[] = SDWAN_DEMO_HEALTH.map((d, i) => ({
  name: d.name, vendor: d.vendor, cpu: d.cpu, mem: d.mem, disk: d.disk, health: d.health,
  ...RESOURCE_EXTRA[i],
  uptime: SDWAN_DEMO_CAPACITY.find(c => c.name === d.name)?.uptime ?? null
}));

const day = (iso: string) => Date.parse(iso);

/** 9. Certificate Management */
export const SDWAN_DEMO_CERTS: SdwanCertRow[] = [
  { name: 'BR1-vEdge-01', vendor: 'Cisco Viptela', status: 'Valid', issuer: 'Cisco SD-WAN Root CA', from: day('2026-01-15T00:00:00'), expiry: day('2027-01-15T00:00:00'), dateLabel: '', days: 180, renew: 'No' },
  { name: 'BR2-vEdge-01', vendor: 'Cisco Viptela', status: 'Valid', issuer: 'Cisco SD-WAN Root CA', from: day('2026-03-01T00:00:00'), expiry: day('2027-03-01T00:00:00'), dateLabel: '', days: 225, renew: 'No' },
  { name: 'DC1-cEdge-01', vendor: 'Cisco Viptela', status: 'Valid', issuer: 'Cisco SD-WAN Root CA', from: day('2026-02-10T00:00:00'), expiry: day('2027-02-10T00:00:00'), dateLabel: '', days: 205, renew: 'No' },
  { name: 'DC2-cEdge-01', vendor: 'Cisco Viptela', status: 'Expiring Soon', issuer: 'Cisco SD-WAN Root CA', from: day('2025-09-01T00:00:00'), expiry: day('2026-08-20T00:00:00'), dateLabel: '', days: 22, renew: 'Yes' },
  { name: 'HQ-cEdge-01', vendor: 'Cisco Viptela', status: 'Valid', issuer: 'Cisco SD-WAN Root CA', from: day('2026-04-18T00:00:00'), expiry: day('2027-04-18T00:00:00'), dateLabel: '', days: 272, renew: 'No' },
  { name: 'MX250-HQ', vendor: 'Cisco Meraki', status: 'Cloud Managed', issuer: 'Meraki Cloud', from: null, expiry: null, dateLabel: 'Auto Managed', days: null, renew: 'No' },
  { name: 'MX95-Branch12', vendor: 'Cisco Meraki', status: 'Cloud Managed', issuer: 'Meraki Cloud', from: null, expiry: null, dateLabel: 'Auto Managed', days: null, renew: 'No' },
  { name: 'MX85-Branch15', vendor: 'Cisco Meraki', status: 'Cloud Managed', issuer: 'Meraki Cloud', from: null, expiry: null, dateLabel: 'Auto Managed', days: null, renew: 'No' },
  { name: 'MX68-Store21', vendor: 'Cisco Meraki', status: 'Cloud Managed', issuer: 'Meraki Cloud', from: null, expiry: null, dateLabel: 'Auto Managed', days: null, renew: 'No' },
  { name: 'DR-cEdge-01', vendor: 'Cisco Viptela', status: 'Expired', issuer: 'Cisco SD-WAN Root CA', from: day('2025-07-01T00:00:00'), expiry: day('2026-07-01T00:00:00'), dateLabel: '', days: 0, renew: 'Yes' }
];

/** 11. Device Inventory (syncAge in seconds) */
export const SDWAN_DEMO_INVENTORY: SdwanInventoryRow[] = [
  { name: 'BR1-vEdge-01', vendor: 'Cisco Viptela', model: 'vEdge Cloud', type: 'Edge Router', site: 'Branch 1', region: 'APAC', wan: '203.0.113.10', lan: '10.1.1.1', sw: '20.12.05', serial: 'FTXVE100001', syncAge: 0 },
  { name: 'BR2-vEdge-01', vendor: 'Cisco Viptela', model: 'vEdge 1000', type: 'Edge Router', site: 'Branch 2', region: 'APAC', wan: '203.0.113.20', lan: '10.2.1.1', sw: '20.12.05', serial: 'FTXVE100002', syncAge: 60 },
  { name: 'DC1-cEdge-01', vendor: 'Cisco Viptela', model: 'Catalyst C8500-20X6C', type: 'Core Edge', site: 'Frankfurt DC', region: 'Europe', wan: '198.51.100.10', lan: '192.168.100.1', sw: '20.13.01', serial: 'FTXCE850001', syncAge: 0 },
  { name: 'DC2-cEdge-01', vendor: 'Cisco Viptela', model: 'Catalyst C8500-20X6C', type: 'Core Edge', site: 'Dallas DC', region: 'North America', wan: '198.51.100.20', lan: '192.168.101.1', sw: '20.13.01', serial: 'FTXCE850002', syncAge: 0 },
  { name: 'HQ-cEdge-01', vendor: 'Cisco Viptela', model: 'Catalyst C8300-2N2S', type: 'Branch Edge', site: 'London HQ', region: 'Europe', wan: '198.51.100.30', lan: '192.168.10.1', sw: '20.12.06', serial: 'FTXCE830001', syncAge: 30 },
  { name: 'MX250-HQ', vendor: 'Cisco Meraki', model: 'MX250', type: 'Security & SD-WAN Appliance', site: 'London HQ', region: 'Europe', wan: '203.0.113.50', lan: '10.10.10.1', sw: 'MX 18.211', serial: 'Q2XX-ABCD-1001', syncAge: 0 },
  { name: 'MX95-Branch12', vendor: 'Cisco Meraki', model: 'MX95', type: 'Security & SD-WAN Appliance', site: 'Branch 12', region: 'APAC', wan: '203.0.113.60', lan: '10.12.1.1', sw: 'MX 18.211', serial: 'Q2XX-ABCD-1002', syncAge: 120 },
  { name: 'MX85-Branch15', vendor: 'Cisco Meraki', model: 'MX85', type: 'Security & SD-WAN Appliance', site: 'Branch 15', region: 'APAC', wan: '203.0.113.70', lan: '10.15.1.1', sw: 'MX 18.211', serial: 'Q2XX-ABCD-1003', syncAge: 180 },
  { name: 'MX68-Store21', vendor: 'Cisco Meraki', model: 'MX68', type: 'Security & SD-WAN Appliance', site: 'Retail Store 21', region: 'North America', wan: '198.51.100.80', lan: '10.21.1.1', sw: 'MX 18.211', serial: 'Q2XX-ABCD-1004', syncAge: 900 },
  { name: 'DR-cEdge-01', vendor: 'Cisco Viptela', model: 'Catalyst C8200-1N-4T', type: 'Disaster Recovery Edge', site: 'Amsterdam DR', region: 'Europe', wan: '198.51.100.90', lan: '192.168.200.1', sw: '20.12.05', serial: 'FTXCE820001', syncAge: 0 }
];

/** Auto-Remediation summary (mockup: 208 successful + 18 failed = 226 runs). */
export const SDWAN_DEMO_REMEDIATION: SdwanRemediation = {
  successful: 208,
  failed: 18,
  avgMinutes: 5.8,
  actions: [
    { name: 'Restart Service', count: 86, color: '#2f6fed' },
    { name: 'vMotion Rebalance', count: 58, color: '#2f6fed' },
    { name: 'Revoke Firewall Rule', count: 42, color: '#f59e0b' },
    { name: 'Snapshot Cleanup', count: 26, color: '#22c55e' },
    { name: 'Disk Resize', count: 14, color: '#22c55e' }
  ]
};
