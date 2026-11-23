import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { EChartsOption } from 'echarts';
import { forkJoin, Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { PaginatedResult } from 'src/app/shared/SharedEntityTypes/paginated.type';
import { UnityChartConfigService, UnityChartDetails, UnityChartTypes } from 'src/app/shared/unity-chart-config.service';
import {
  K8S_CLUSTER_PAGE, K8S_CLUSTER_PALETTE, K8S_COLORS, K8S_DATASET_ENDPOINTS, K8S_MAX_SCOPED_REQUESTS, K8S_NAMESPACED_DATASETS,
  K8S_POD_STATUS_COLORS, K8S_POD_STATUSES, K8S_PVC_STATUS_COLORS, K8S_QUOTA_STATUS_COLORS,
  K8S_SERIES_PALETTE, K8S_TIPS, K8S_USAGE_CRITICAL, K8S_USAGE_WARN, K8S_WORKLOAD_KIND_COLORS,
  K8S_WORKLOAD_KINDS, K8S_WORKLOAD_STATUS_COLORS
} from './container-kubernetes-dashboard.const';
import {
  K8sBarRow, K8sCell, K8sChartWidget, K8sCluster, K8sClusterCard, K8sClusterUtilization, K8sNodeUtilization, K8sDatasetKey, K8sDatasetMap,
  K8sDatasetResult, K8sEvent, K8sEventSectionView, K8sExecutiveView, K8sFilterCriteria, K8sImageSectionView,
  K8sKpi, K8sLegendItem, K8sLoadState, K8sNode, K8sNodeSectionView, K8sPod, K8sPodSectionView,
  K8sProvisioningView, K8sPvcSectionView, K8sQuotaSectionView, K8sResource, K8sTableRow, K8sTone,
  K8sWidgetState, K8sWorkloadSectionView
} from './container-kubernetes-dashboard.type';

/** Loaded datasets plus their load state; partially filled while requests are in flight. */
export interface K8sDashboardData {
  rows: Partial<K8sDatasetMap>;
  states: { [key in K8sDatasetKey]?: K8sLoadState };
}

/** Server-side scope of a dataset request; null means "all". */
export interface K8sDatasetScope {
  clusters: string[] | null;
  namespaces: string[] | null;
}

interface NodeStats {
  node: K8sNode;
  cluster: string;
  ready: boolean;
  pods: number;
  cpuPct: number | null;
  memPct: number | null;
}

interface QuotaRow {
  key: string;
  cluster: string;
  clusterName: string;
  namespace: string;
  pods: number;
  cpuReqHard: number | null;
  cpuLimHard: number | null;
  cpuReqUsed: number | null;
  memReqHard: number | null;
  memLimHard: number | null;
  memReqUsed: number | null;
  cpuPct: number | null;
  memPct: number | null;
  worstPct: number | null;
  status: string;
}

const HOUR_MS = 3600 * 1000;
const DAY_MS = 24 * HOUR_MS;
const GIB = 1024 * 1024 * 1024;

@Injectable()
export class ContainerKubernetesDashboardService {

  constructor(private http: HttpClient, private chartConfigSvc: UnityChartConfigService) { }

  /* =======================================================================
   * Data loading
   * ======================================================================= */

  /**
   * Loads one dataset (page_size=0), filtered on the server by the selected clusters
   * (`account_uuid`) and, for namespaced resources, the selected namespaces (`namespace`).
   * The API takes one value per parameter, so a multi-selection fans out into one request
   * per cluster / namespace and the results are merged. Never errors: a failed request
   * resolves with error=true so one broken endpoint only affects its widgets.
   */
  loadDataset<K extends K8sDatasetKey>(key: K, scope?: K8sDatasetScope): Observable<K8sDatasetResult<K>> {
    const clusters: (string | null)[] = key !== 'clusters' && scope?.clusters?.length ? scope.clusters : [null];
    let namespaces: (string | null)[] = K8S_NAMESPACED_DATASETS.includes(key) && scope?.namespaces?.length ? scope.namespaces : [null];
    if (clusters.length * namespaces.length > K8S_MAX_SCOPED_REQUESTS) {
      namespaces = [null];
    }
    const requests: Observable<{ rows: K8sDatasetMap[K]; error: boolean }>[] = [];
    clusters.forEach(cluster => namespaces.forEach(namespace => requests.push(this.fetchDataset(key, cluster, namespace))));

    return forkJoin(requests).pipe(map(parts => {
      if (parts.length === 1) {
        return { key, rows: parts[0].rows, error: parts[0].error };
      }
      const seen = new Set<string>();
      const rows = [] as K8sDatasetMap[K];
      parts.forEach(part => (part.rows as K8sResource[]).forEach(row => {
        const id = row?.uuid;
        if (!id || !seen.has(id)) {
          if (id) {
            seen.add(id);
          }
          (rows as K8sResource[]).push(row);
        }
      }));
      return { key, rows, error: parts.some(p => p.error) };
    }));
  }

  private fetchDataset<K extends K8sDatasetKey>(key: K, accountUuid: string | null, namespace: string | null):
    Observable<{ rows: K8sDatasetMap[K]; error: boolean }> {
    let params = new HttpParams().set('page_size', '0');
    if (accountUuid) {
      params = params.set('account_uuid', accountUuid);
    }
    if (namespace) {
      params = params.set('namespace', namespace);
    }
    return this.http.get<K8sDatasetMap[K] | PaginatedResult<K8sDatasetMap[K][number]>>(K8S_DATASET_ENDPOINTS[key], { params })
      .pipe(
        map(response => ({
          rows: (Array.isArray(response) ? response : (response?.results || [])) as K8sDatasetMap[K],
          error: false
        })),
        catchError(() => of({ rows: [] as K8sDatasetMap[K], error: true }))
      );
  }

  /* =======================================================================
   * Filters and scope
   * ======================================================================= */

  clusterColors(clusters: K8sCluster[]): { [uuid: string]: string } {
    const colors: { [uuid: string]: string } = {};
    [...clusters].sort((a, b) => (a.name || '').localeCompare(b.name || ''))
      .forEach((c, i) => colors[c.uuid] = K8S_CLUSTER_PALETTE[i % K8S_CLUSTER_PALETTE.length]);
    return colors;
  }

  /**
   * Namespace names available within the selected clusters: the namespaces dataset plus
   * namespaces seen on pods (podNamespaces: cluster uuid -> namespace names).
   */
  namespaceOptions(data: K8sDashboardData, podNamespaces: { [clusterUuid: string]: string[] }, clusterUuids: string[] | null): string[] {
    const inCluster = (uuid: string) => !clusterUuids || clusterUuids.includes(uuid);
    const names = new Set<string>();
    (data.rows.namespaces || []).filter(n => inCluster(n.account?.uuid)).forEach(n => names.add(n.name));
    Object.keys(podNamespaces).filter(inCluster).forEach(uuid => podNamespaces[uuid].forEach(n => names.add(n)));
    return Array.from(names).sort();
  }

  scopeText(criteria: K8sFilterCriteria, clusterCount: number, namespaceCount: number): string {
    const clusters = criteria.allClusters ? `All clusters (${clusterCount})` : `${criteria.clusters.length} of ${clusterCount} clusters`;
    const namespaces = criteria.allNamespaces ? 'All namespaces' : `${criteria.namespaces.length} of ${namespaceCount} namespaces`;
    return `${clusters} · ${namespaces} · All nodes`;
  }

  getRefreshedText(): string {
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    let zone = '';
    try {
      zone = new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' }).formatToParts(now)
        .find(part => part.type === 'timeZoneName')?.value || '';
    } catch (e) { }
    return `Today ${time}${zone ? ' ' + zone : ''}`;
  }

  /* =======================================================================
   * Section builders
   * ======================================================================= */

  buildExecutive(data: K8sDashboardData, criteria: K8sFilterCriteria, colors: { [uuid: string]: string }): K8sExecutiveView {
    const clusters = this.scopedClusters(data, criteria);
    const nodes = this.nodeStats(data, criteria);
    const pods = this.scoped(data.rows.pods, criteria, true);
    const workloads = this.workloads(data, criteria);
    const namespaces = this.scoped(data.rows.namespaces, criteria, false)
      .filter(n => criteria.allNamespaces || criteria.namespaces.includes(n.name));
    const allocated = nodes.filter(n => n.cpuPct !== null);
    const memAllocated = nodes.filter(n => n.memPct !== null);
    const allocState = this.state(data, 'nodes', 'pods', 'containers');

    const kpis: K8sKpi[] = [
      this.kpi('Clusters', this.state(data, 'clusters'), clusters.length, 'text-primary'),
      this.kpi('Nodes', this.state(data, 'nodes'), nodes.length, 'text-primary'),
      this.kpi('Namespaces', this.state(data, 'namespaces'), namespaces.length, 'text-primary'),
      this.kpi('Pods Running', this.state(data, 'pods'), pods.filter(p => p.phase === 'Running').length, 'text-success'),
      { ...this.kpi('Pods Not Healthy', this.state(data, 'pods'), pods.filter(p => this.isPodUnhealthy(p)).length, 'text-danger'), tip: K8S_TIPS.podsNotHealthy },
      this.kpi('Workloads Healthy', this.state(data, 'deployments', 'statefulsets', 'daemonsets'),
        `${workloads.filter(w => w.status === 'Healthy').length} / ${workloads.length}`, 'text-success'),
      {
        ...this.kpi('Avg CPU Allocated', allocState, allocated.length ? `${this.avg(allocated.map(n => n.cpuPct)).toFixed(1)}%` : 'N/A', 'text-dark'),
        tip: K8S_TIPS.allocByCluster
      },
      {
        ...this.kpi('Avg Memory Allocated', allocState, memAllocated.length ? `${this.avg(memAllocated.map(n => n.memPct)).toFixed(1)}%` : 'N/A', 'text-dark'),
        tip: K8S_TIPS.allocByCluster
      },
    ];

    const clusterCards: K8sClusterCard[] = clusters.map(c => {
      const cPods = pods.filter(p => p.account?.uuid === c.uuid);
      const running = cPods.filter(p => p.phase === 'Running' && !this.isPodUnhealthy(p)).length;
      const pending = cPods.filter(p => p.phase === 'Pending').length;
      const unhealthy = cPods.filter(p => this.isPodUnhealthy(p)).length;
      const status = this.clusterStatus(c.status);
      return {
        uuid: c.uuid,
        name: c.name,
        subtitle: c.hostname || '',
        color: colors[c.uuid],
        statusText: status.text,
        statusTone: status.tone,
        nodes: nodes.filter(n => n.cluster === c.uuid).length,
        pods: cPods.length,
        running, pending, unhealthy,
        other: cPods.length - running - pending - unhealthy,
      };
    });

    const podState = this.state(data, 'pods');
    const podStatus = this.podStatusCounts(pods);
    const nodeState = this.state(data, 'clusters', 'nodes');
    const workloadState = this.state(data, 'deployments', 'statefulsets', 'daemonsets');
    const clusterLabels = clusters.map(c => c.name);

    return {
      kpis,
      clusterCards,
      podStatus: this.widget(podState, pods.length > 0, () => this.donutChart(podStatus, `${pods.length} Pods`)),
      podStatusLegend: this.percentLegend(podStatus, pods.length),
      nodeStatusByCluster: this.widget(nodeState, nodes.length > 0, () => this.groupedBarChart(clusterLabels,
        { name: 'Ready', color: K8S_COLORS.green, values: clusters.map(c => nodes.filter(n => n.cluster === c.uuid && n.ready).length) },
        { name: 'NotReady', color: K8S_COLORS.red, values: clusters.map(c => nodes.filter(n => n.cluster === c.uuid && !n.ready).length) })),
      allocationByCluster: this.widget(allocState, allocated.length > 0, () => this.groupedBarChart(clusterLabels,
        { name: 'CPU %', color: K8S_COLORS.blue, values: clusters.map(c => this.clusterAvg(nodes, c.uuid, 'cpuPct')) },
        { name: 'Memory %', color: K8S_COLORS.purple, values: clusters.map(c => this.clusterAvg(nodes, c.uuid, 'memPct')) },
        100)),
      workloadKind: this.widget(workloadState, workloads.length > 0,
        () => this.donutChart(this.kindCounts(workloads), `${workloads.length} Workloads`)),
      workloadKindLegend: this.kindCounts(workloads).map(k => ({ label: `${k.name} (${k.value})`, color: k.color })),
    };
  }

  buildNodes(data: K8sDashboardData, criteria: K8sFilterCriteria, colors: { [uuid: string]: string }): K8sNodeSectionView {
    const stats = this.nodeStats(data, criteria);
    const clusters = this.scopedClusters(data, criteria);
    const nodeState = this.state(data, 'nodes', 'pods');
    const allocState = this.state(data, 'nodes', 'pods', 'containers');
    const now = Date.now();

    const rows: K8sTableRow[] = stats.map(s => {
      const nodeStatus = s.node.status === 'True' ? 'Ready' : (s.node.status === 'False' ? 'NotReady' : 'Unknown');
      const discovered = this.toTime(s.node.created_at);
      return {
        id: s.node.uuid,
        cells: {
          name: { text: s.node.name, link: K8S_CLUSTER_PAGE(s.cluster, 'nodes') },
          cluster: { text: s.node.account?.name || '', color: colors[s.cluster] },
          role: { text: s.node.role || '' },
          status: {
            text: nodeStatus,
            tone: nodeStatus === 'Ready' ? 'green' : (nodeStatus === 'NotReady' ? 'red' : 'gray'),
            icon: nodeStatus === 'Ready' ? 'fa-check-circle' : (nodeStatus === 'NotReady' ? 'fa-times-circle' : 'fa-question-circle')
          },
          cpu: this.usageCell(s.cpuPct, 'CPU'),
          memory: this.usageCell(s.memPct, 'Mem'),
          disk: this.notCollectedCell(),
          pods: { text: String(s.pods), sort: s.pods },
          kubelet: { text: s.node.kubelet_version || '' },
          age: this.ageCell(discovered, now),
        }
      };
    });

    const byCpu = this.nodeCpuUtilization(data, criteria).sort((a, b) => b.cpu - a.cpu).slice(0, 10);
    const byMem = stats.filter(s => s.memPct !== null).sort((a, b) => b.memPct - a.memPct).slice(0, 10);
    const versions = this.countBy(stats.map(s => s.node.kubelet_version || 'Unknown'));

    return {
      table: { ...this.stateFlags(nodeState), rows },
      topCpu: this.nodeCpuWidget(data, criteria, byCpu),
      topMemory: this.widget(allocState, byMem.length > 0, () => this.horizontalBarChart(
        byMem.map(s => s.node.name), byMem.map(s => this.round(s.memPct, 1)), byMem.map(s => this.usageColor(s.memPct)), 100, '%')),
      readinessByCluster: this.widget(this.state(data, 'clusters', 'nodes'), stats.length > 0, () => this.verticalBarChart(
        clusters.map(c => c.name),
        clusters.map(c => {
          const cn = stats.filter(s => s.cluster === c.uuid);
          return cn.length ? Math.round(cn.filter(s => s.ready).length / cn.length * 100) : 0;
        }),
        clusters.map(c => colors[c.uuid]), 100, '%')),
      kubeletVersions: this.widget(this.state(data, 'nodes'), stats.length > 0, () => this.verticalBarChart(
        versions.map(v => v.name), versions.map(v => v.value), versions.map((_, i) => K8S_SERIES_PALETTE[i % 4]))),
    };
  }

  buildPods(data: K8sDashboardData, criteria: K8sFilterCriteria): K8sPodSectionView {
    const pods = this.scoped(data.rows.pods, criteria, true);
    const state = this.state(data, 'pods');
    const now = Date.now();

    const rows: K8sTableRow[] = pods.map(p => ({
      id: p.uuid,
      cells: {
        name: { text: p.name, link: K8S_CLUSTER_PAGE(p.account?.uuid, 'pods') },
        namespace: { text: p.namespace || '' },
        node: { text: p.node_name || '—', muted: !p.node_name },
        status: this.podStatusCell(p),
        restarts: {
          text: String(p.restart_count || 0), sort: p.restart_count || 0,
          tone: p.restart_count > 10 ? 'red' : (p.restart_count > 0 ? 'orange' : 'green')
        },
        cpu: this.notCollectedCell(),
        memory: this.notCollectedCell(),
        age: this.ageCell(this.toTime(p.start_time), now),
      }
    }));

    const status = this.podStatusCounts(pods);
    const restarts = pods.filter(p => p.restart_count > 0).sort((a, b) => b.restart_count - a.restart_count).slice(0, 10);
    const namespaces = this.countBy(pods.map(p => p.namespace || 'Unknown')).sort((a, b) => b.value - a.value);

    return {
      table: { ...this.stateFlags(state), rows },
      status: this.widget(state, pods.length > 0, () => this.donutChart(status, `${pods.length} Pods`)),
      statusLegend: status.map(s => ({ label: `${s.name} (${s.value})`, color: s.color })),
      topRestarts: this.widget(state, restarts.length > 0, () => this.horizontalBarChart(
        restarts.map(p => p.name), restarts.map(p => p.restart_count),
        restarts.map(p => p.restart_count > 50 ? K8S_COLORS.red : (p.restart_count > 10 ? K8S_COLORS.orange : K8S_COLORS.green)))),
      topClusterCpu: this.clusterCpuWidget(data, criteria),
      byNamespace: this.widget(state, pods.length > 0, () => this.verticalBarChart(
        namespaces.map(n => n.name), namespaces.map(n => n.value), namespaces.map((_, i) => K8S_SERIES_PALETTE[i % 8]), null, '', 30)),
    };
  }

  buildWorkloads(data: K8sDashboardData, criteria: K8sFilterCriteria, colors: { [uuid: string]: string }): K8sWorkloadSectionView {
    const workloads = this.workloads(data, criteria);
    const state = this.state(data, 'deployments', 'statefulsets', 'daemonsets');
    const now = Date.now();
    const tabFor: { [kind: string]: string } = { Deployment: 'deployments', StatefulSet: 'statefulsets', DaemonSet: 'daemonsets' };

    const rows: K8sTableRow[] = workloads.map(w => ({
      id: `${w.kind}-${w.resource.uuid}`,
      cells: {
        name: { text: w.resource.name, link: K8S_CLUSTER_PAGE(w.cluster, tabFor[w.kind]) },
        kind: { text: w.kind },
        namespace: { text: w.namespace || '' },
        cluster: { text: w.resource.account?.name || '', color: colors[w.cluster] },
        desired: { text: String(w.desired), sort: w.desired },
        ready: { text: String(w.ready), sort: w.ready },
        strategy: this.notCollectedCell(),
        status: { text: w.status, tone: w.status === 'Healthy' ? 'green' : (w.status === 'Degraded' ? 'orange' : 'red') },
        age: this.ageCell(this.toTime(w.resource.created_at), now),
      }
    }));

    const gapped = [...workloads].sort((a, b) => ((b.desired - b.ready) - (a.desired - a.ready)) || (b.desired - a.desired)).slice(0, 10);
    const statuses = ['Healthy', 'Degraded', 'Failed'].map(s => ({
      name: s, value: workloads.filter(w => w.status === s).length, color: K8S_WORKLOAD_STATUS_COLORS[s]
    }));

    return {
      table: { ...this.stateFlags(state), rows },
      replicaHealth: this.widget(state, workloads.length > 0, () => this.groupedBarChart(gapped.map(w => w.resource.name),
        { name: 'Desired', color: K8S_COLORS.blue, values: gapped.map(w => w.desired) },
        { name: 'Ready', color: K8S_COLORS.green, values: gapped.map(w => w.ready) }, null, 30)),
      kinds: this.widget(state, workloads.length > 0, () => this.donutChart(this.kindCounts(workloads), `${workloads.length} Workloads`, true)),
      status: this.widget(state, workloads.length > 0, () => this.donutChart(statuses, 'Status', true)),
    };
  }

  buildQuotas(data: K8sDashboardData, criteria: K8sFilterCriteria): K8sQuotaSectionView {
    const quotas = this.quotaRows(data, criteria);
    const state = this.state(data, 'quotas', 'pods');

    const rows: K8sTableRow[] = quotas.map(q => ({
      id: q.key,
      cells: {
        namespace: { text: q.namespace, caption: q.clusterName, link: K8S_CLUSTER_PAGE(q.cluster, 'resourcequotas') },
        pods: { text: String(q.pods), sort: q.pods },
        cpuRequest: this.quantityCell(q.cpuReqHard, v => this.formatCores(v)),
        cpuLimit: this.quantityCell(q.cpuLimHard, v => this.formatCores(v)),
        cpuUsed: this.quotaUsageCell(q.cpuPct, q.cpuReqUsed, q.cpuReqHard, v => this.formatCores(v)),
        memRequest: this.quantityCell(q.memReqHard, v => this.formatBytes(v)),
        memLimit: this.quantityCell(q.memLimHard, v => this.formatBytes(v)),
        memUsed: this.quotaUsageCell(q.memPct, q.memReqUsed, q.memReqHard, v => this.formatBytes(v)),
        status: { text: q.status, tone: q.status === 'Healthy' ? 'green' : (q.status === 'Elevated' ? 'orange' : 'red') },
      }
    }));

    const nsCpu = this.namespaceCpuRequested(data, criteria);
    const nsCpuState = this.state(data, 'nodes', 'pods', 'containers');
    const statuses = ['Healthy', 'Elevated', 'Breach'].map(s => ({
      name: s, value: quotas.filter(q => q.status === s).length, color: K8S_QUOTA_STATUS_COLORS[s]
    }));

    return {
      table: { ...this.stateFlags(state), rows },
      topCpu: this.widget(nsCpuState, nsCpu.length > 0, () => this.horizontalBarChart(
        nsCpu.map(n => n.label), nsCpu.map(n => this.round(n.pct, 1)), nsCpu.map(n => this.usageColor(n.pct)), null, '%')),
      status: this.widget(state, quotas.length > 0, () => this.donutChart(statuses, `${quotas.length} Namespaces`)),
      statusLegend: statuses.map(s => ({ label: `${s.name} (${s.value})`, color: s.color })),
    };
  }

  buildPvcs(data: K8sDashboardData, criteria: K8sFilterCriteria): K8sPvcSectionView {
    const pvcs = this.scoped(data.rows.pvcs, criteria, true);
    const state = this.state(data, 'pvcs');
    const accessModes = new Map<string, string>();
    (data.rows.pvs || []).forEach(pv => accessModes.set(`${pv.account?.uuid}|${pv.name}`, pv.access_modes));
    const pvState = data.states.pvs;

    const rows: K8sTableRow[] = pvcs.map(p => {
      const bytes = this.parseFormattedBytes(p.capacity);
      const mode = p.volume_name ? accessModes.get(`${p.account?.uuid}|${p.volume_name}`) : null;
      return {
        id: p.uuid,
        cells: {
          name: { text: p.name, link: K8S_CLUSTER_PAGE(p.account?.uuid, 'persistentvolumeclaims') },
          namespace: { text: p.namespace || '' },
          storageClass: { text: p.storage_class || '—', muted: !p.storage_class },
          capacity: { text: bytes !== null ? this.formatBytes(bytes) : (p.capacity || '—'), sort: bytes ?? -1, muted: bytes === null },
          usage: this.notCollectedCell(),
          accessMode: mode ? { text: this.shortAccessModes(mode), sort: mode }
            : { text: pvState === 'error' ? 'N/A' : '—', muted: true },
          status: { text: p.status || 'Unknown', tone: p.status === 'Bound' ? 'green' : (p.status === 'Pending' ? 'orange' : (p.status === 'Lost' ? 'red' : 'gray')) },
        }
      };
    });

    const classes = new Map<string, number>();
    pvcs.forEach(p => {
      const bytes = this.parseFormattedBytes(p.capacity);
      if (bytes !== null) {
        const name = p.storage_class || 'none';
        classes.set(name, (classes.get(name) || 0) + bytes / GIB);
      }
    });
    const classList = Array.from(classes.entries()).sort((a, b) => b[1] - a[1]);
    const statuses = ['Bound', 'Pending', 'Lost'].map(s => ({ name: s, value: pvcs.filter(p => p.status === s).length, color: K8S_PVC_STATUS_COLORS[s] }));

    return {
      table: { ...this.stateFlags(state), rows },
      capacityByClass: this.widget(state, classList.length > 0, () => this.verticalBarChart(
        classList.map(c => c[0]), classList.map(c => this.round(c[1], 1)), classList.map((_, i) => K8S_SERIES_PALETTE[i % 4]), null, ' GB')),
      topBound: this.pvcBoundWidget(data, criteria),
      status: this.widget(state, pvcs.length > 0, () => this.donutChart(statuses, `${pvcs.length} PVCs`, true)),
    };
  }

  buildImages(data: K8sDashboardData, criteria: K8sFilterCriteria): K8sImageSectionView {
    const state = this.state(data, 'containers', 'pods');
    const podById = new Map<number, K8sPod>();
    (data.rows.pods || []).forEach(p => podById.set(p.id, p));
    const containers = this.scoped(data.rows.containers, criteria, false).filter(c => {
      if (criteria.allNamespaces) {
        return true;
      }
      const pod = podById.get(c.pod);
      return !!pod && criteria.namespaces.includes(pod.namespace);
    });

    const images = new Map<string, { image: string; pods: Set<number> }>();
    containers.forEach(c => {
      if (!c.image) {
        return;
      }
      const entry = images.get(c.image) || { image: c.image, pods: new Set<number>() };
      entry.pods.add(c.pod);
      images.set(c.image, entry);
    });

    const parsed = Array.from(images.values()).map(entry => ({ ...this.parseImage(entry.image), podsUsing: entry.pods.size, raw: entry.image }));
    const rows: K8sTableRow[] = parsed.map(im => ({
      id: im.raw,
      cells: {
        image: { text: im.name },
        tag: { text: im.tag },
        registry: { text: im.registry },
        critical: this.notCollectedCell(),
        high: this.notCollectedCell(),
        medium: this.notCollectedCell(),
        low: this.notCollectedCell(),
        podsUsing: { text: String(im.podsUsing), sort: im.podsUsing },
        lastScanned: this.notCollectedCell(),
      }
    }));
    const registries = this.countBy(parsed.map(im => im.registry)).sort((a, b) => b.value - a.value);

    return {
      table: { ...this.stateFlags(state), rows },
      byRegistry: this.widget(state, registries.length > 0, () => this.verticalBarChart(
        registries.map(r => r.name), registries.map(r => r.value), registries.map((_, i) => K8S_SERIES_PALETTE[i % 4]))),
    };
  }

  buildEvents(data: K8sDashboardData, criteria: K8sFilterCriteria): K8sEventSectionView {
    const now = Date.now();
    const since = now - criteria.timeRange.hours * HOUR_MS;
    const allEvents = this.scoped(data.rows.events, criteria, true)
      .map(e => ({ event: e, time: this.toTime(e.last_time) ?? this.toTime(e.first_time) }));
    const events = allEvents
      .filter(e => e.time === null || e.time >= since)
      .sort((a, b) => (b.time ?? 0) - (a.time ?? 0));
    const state = this.state(data, 'events');
    // Events exist but none in the selected window: say so instead of a bare "No data".
    let outOfRange: string = null;
    if (state === 'loaded' && !events.length && allEvents.length) {
      const latest = Math.max(...allEvents.map(e => e.time ?? 0));
      outOfRange = `No events in the ${criteria.timeRange.label.toLowerCase()}. ${allEvents.length} older event${allEvents.length === 1 ? '' : 's'}`
        + ` exist, the latest raised ${this.formatDuration(now - latest)} ago. Select a longer time range to see them.`;
    }

    const rows: K8sTableRow[] = events.map(({ event, time }) => ({
      id: event.uuid,
      cells: {
        object: { text: event.involved_object_name || '—', caption: event.involved_object_kind, link: K8S_CLUSTER_PAGE(event.account?.uuid, 'events') },
        type: { text: event.event_type || 'Unknown', tone: event.event_type === 'Warning' ? 'red' : 'gray' },
        reason: { text: event.reason || '' },
        namespace: { text: event.namespace || '' },
        message: { text: event.message || '' },
        count: { text: String(event.count || 0), sort: event.count || 0 },
        raised: time === null ? { text: '—', muted: true, sort: -1 } : { text: `${this.formatDuration(now - time)} ago`, sort: time },
      }
    }));

    const warnings = events.filter(e => e.event.event_type === 'Warning').length;
    const namespaces = this.countBy(events.map(e => e.event.namespace || 'Unknown')).sort((a, b) => b.value - a.value);
    const buckets: [string, number, number][] = [['< 12h', 0, 12], ['12-24h', 12, 24], ['1-3d', 24, 72], ['3d+', 72, Infinity]];
    const ages = events.filter(e => e.time !== null).map(e => (now - e.time) / HOUR_MS);

    const withRange = (w: K8sChartWidget): K8sChartWidget => outOfRange ? { ...w, unavailable: outOfRange } : w;
    return {
      table: { ...this.stateFlags(state), rows, emptyText: outOfRange || undefined },
      byType: withRange(this.widget(state, events.length > 0, () => this.donutChart([
        { name: 'Warning', value: warnings, color: K8S_COLORS.red },
        { name: 'Normal', value: events.length - warnings, color: K8S_COLORS.gray }], `${events.length} Events`, true))),
      byNamespace: withRange(this.widget(state, events.length > 0, () => this.verticalBarChart(
        namespaces.map(n => n.name), namespaces.map(n => n.value), namespaces.map((_, i) => K8S_SERIES_PALETTE[i % 8]), null, '', 30))),
      byAge: withRange(this.widget(state, ages.length > 0, () => this.verticalBarChart(
        buckets.map(b => b[0]), buckets.map(b => ages.filter(a => a >= b[1] && a < b[2]).length),
        [K8S_COLORS.red, K8S_COLORS.orange, K8S_COLORS.blue, K8S_COLORS.gray]))),
    };
  }

  buildProvisioning(data: K8sDashboardData, criteria: K8sFilterCriteria, colors: { [uuid: string]: string }): K8sProvisioningView {
    const nodes = this.scoped(data.rows.nodes, criteria, false);
    const state = this.state(data, 'nodes');
    const flags = this.stateFlags(state);
    const ready = nodes.filter(n => n.status === 'True').length;
    const notReady = nodes.length - ready;
    const readyPct = nodes.length ? ready / nodes.length * 100 : 0;
    const now = Date.now();

    const versions = this.countBy(nodes.map(n => n.kubelet_version || 'Unknown'));
    const maxVersion = Math.max(1, ...versions.map(v => v.value));
    const kubeletBars: K8sBarRow[] = versions.map(v => ({ label: v.name, value: v.value, percent: v.value / maxVersion * 100 }));

    const recent = nodes.map(n => ({ node: n, time: this.toTime(n.created_at) }))
      .filter(n => n.time !== null).sort((a, b) => b.time - a.time).slice(0, 10);
    const start = recent.length ? Math.min(...recent.map(r => r.time)) : now;
    const span = Math.max(1, now - start);
    const ticks = [0, 1, 2, 3, 4].map(i => new Date(start + span * i / 4)
      .toLocaleDateString('en-US', { month: 'short', day: '2-digit' }));
    const ages = nodes.map(n => this.toTime(n.created_at)).filter(t => t !== null).map(t => (now - t) / DAY_MS);

    return {
      ...flags,
      readiness: this.widget(state, nodes.length > 0, () => this.donutChart([
        { name: 'Ready', value: ready, color: K8S_COLORS.green },
        { name: 'NotReady', value: notReady, color: K8S_COLORS.red }], '', true)),
      readinessLegend: [
        { label: `Ready ${readyPct.toFixed(1)}%`, color: K8S_COLORS.green },
        { label: `NotReady ${(nodes.length ? 100 - readyPct : 0).toFixed(1)}%`, color: K8S_COLORS.red },
      ],
      kubeletBars,
      timeline: recent.map(r => ({
        label: r.node.name,
        detail: `${r.node.name} · ${r.node.account?.name || ''} · discovered ${this.formatDuration(now - r.time)} ago`,
        color: colors[r.node.account?.uuid] || K8S_COLORS.gray,
        position: (r.time - start) / span * 100,
      })),
      timelineTicks: ticks,
      kpis: [
        this.kpi('Nodes Discovered', state, nodes.length, 'text-primary'),
        this.kpi('Ready Rate', state, `${readyPct.toFixed(1)}%`, 'text-success'),
        { ...this.kpi('Avg Node Age', state, ages.length ? `${Math.round(this.avg(ages))}d` : 'N/A', 'text-primary'), tip: K8S_TIPS.nodeAge },
        this.kpi('NotReady', state, notReady, 'text-danger'),
      ],
    };
  }

  /* =======================================================================
   * Domain helpers
   * ======================================================================= */

  /** Top 10 clusters by the latest kube.cluster.cpu.utilization value. */
  private clusterCpuWidget(data: K8sDashboardData, criteria: K8sFilterCriteria): K8sChartWidget {
    const state = this.state(data, 'utilization');
    const clusters = this.scopedUtilization(data, criteria);
    const monitored = clusters.filter(c => c.monitored);
    const failed = monitored.length > 0 && monitored.every(c => !!c.error);
    const top = clusters.filter(c => c.cpu !== null && c.cpu !== undefined).sort((a, b) => b.cpu - a.cpu).slice(0, 10);
    const widget = this.widget(failed ? 'error' : state, top.length > 0, () => this.horizontalBarChart(
      top.map(c => c.name), top.map(c => this.round(c.cpu, 1)), top.map(c => this.usageColor(c.cpu)), 100, '%'));
    if (state === 'loaded' && !failed && !top.length) {
      widget.unavailable = monitored.length ? K8S_TIPS.clusterCpuNoData : K8S_TIPS.clusterCpuNotMonitored;
    }
    return widget;
  }

  /**
   * Top 10 namespaces by CPU requested (containers of running / pending pods) as a share of
   * their cluster's allocatable CPU. Every namespace in scope is ranked, including ones at 0%.
   */
  private namespaceCpuRequested(data: K8sDashboardData, criteria: K8sFilterCriteria): { label: string; pct: number }[] {
    const allocatable = new Map<string, number>();
    this.scoped(data.rows.nodes, criteria, false).forEach(n =>
      allocatable.set(n.account?.uuid, (allocatable.get(n.account?.uuid) || 0) + (this.parseFormattedCores(n.cpu_requests) || 0)));
    const pods = this.scoped(data.rows.pods, criteria, true);
    const podNs = new Map<number, string>();
    const requested = new Map<string, number>();
    const clusterNames = new Map<string, string>();
    const addNs = (cluster: string, ns: string, clusterName: string) => {
      if (cluster && ns && allocatable.get(cluster)) {
        const key = `${cluster}|${ns}`;
        requested.set(key, requested.get(key) || 0);
        clusterNames.set(cluster, clusterName || '');
      }
    };
    this.scoped(data.rows.namespaces, criteria, false)
      .filter(n => criteria.allNamespaces || criteria.namespaces.includes(n.name))
      .forEach(n => addNs(n.account?.uuid, n.name, n.account?.name));
    pods.forEach(p => {
      addNs(p.account?.uuid, p.namespace, p.account?.name);
      if (p.phase === 'Running' || p.phase === 'Pending') {
        podNs.set(p.id, `${p.account?.uuid}|${p.namespace}`);
      }
    });
    (data.rows.containers || []).forEach(c => {
      const key = podNs.get(c.pod);
      if (key && requested.has(key)) {
        requested.set(key, requested.get(key) + (this.parseFormattedCores(c.cpu_request) || 0));
      }
    });
    const multiCluster = clusterNames.size > 1;
    return Array.from(requested.entries())
      .map(([key, cores]) => {
        const [cluster, ns] = key.split('|');
        return { label: multiCluster ? `${ns} (${clusterNames.get(cluster)})` : ns, pct: cores / allocatable.get(cluster) * 100 };
      })
      .sort((a, b) => b.pct - a.pct || a.label.localeCompare(b.label))
      .slice(0, 10);
  }

  /** Top 10 namespaces by the latest kube.pvc.status_phase.bound.sum value, within the cluster / namespace filters. */
  private pvcBoundWidget(data: K8sDashboardData, criteria: K8sFilterCriteria): K8sChartWidget {
    const state = this.state(data, 'utilization');
    const clusters = this.scopedUtilization(data, criteria);
    const monitored = clusters.filter(c => c.monitored);
    const failed = monitored.length > 0 && monitored.every(c => !!c.error);
    const multiCluster = clusters.filter(c => (c.namespaces || []).length).length > 1;
    const top: { label: string; value: number }[] = [];
    clusters.forEach(c => (c.namespaces || [])
      .filter(n => n.pvc_bound !== null && n.pvc_bound !== undefined)
      .filter(n => criteria.allNamespaces || criteria.namespaces.includes(n.name))
      .forEach(n => top.push({ label: multiCluster ? `${n.name} (${c.name})` : n.name, value: n.pvc_bound })));
    top.sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
    const rows = top.slice(0, 10);
    const widget = this.widget(failed ? 'error' : state, rows.length > 0, () => this.horizontalBarChart(
      rows.map(r => r.label), rows.map(r => r.value), rows.map(() => K8S_COLORS.blue)));
    if (state === 'loaded' && !failed && !rows.length) {
      widget.unavailable = monitored.length ? K8S_TIPS.pvcBoundNoData : K8S_TIPS.pvcBoundNotMonitored;
    }
    return widget;
  }

  /** Utilization rows of the clusters in scope. */
  private scopedUtilization(data: K8sDashboardData, criteria: K8sFilterCriteria): K8sClusterUtilization[] {
    return (data.rows.utilization || []).filter(c => criteria.allClusters || criteria.clusters.includes(c.uuid));
  }

  /** Nodes with a collected kube.node.cpu.utilization value, within the selected clusters. */
  private nodeCpuUtilization(data: K8sDashboardData, criteria: K8sFilterCriteria): (K8sNodeUtilization & { cpu: number })[] {
    const nodes: (K8sNodeUtilization & { cpu: number })[] = [];
    this.scopedUtilization(data, criteria).forEach(c => (c.nodes || [])
      .filter(n => n.cpu !== null && n.cpu !== undefined)
      .forEach(n => nodes.push(n as K8sNodeUtilization & { cpu: number })));
    return nodes;
  }

  private nodeCpuWidget(data: K8sDashboardData, criteria: K8sFilterCriteria, top: (K8sNodeUtilization & { cpu: number })[]): K8sChartWidget {
    const state = this.state(data, 'utilization');
    const clusters = this.scopedUtilization(data, criteria);
    const monitored = clusters.filter(c => c.monitored);
    const failed = monitored.length > 0 && monitored.every(c => !!c.error);
    const widget = this.widget(failed ? 'error' : state, top.length > 0, () => this.horizontalBarChart(
      top.map(n => n.name), top.map(n => this.round(n.cpu, 1)), top.map(n => this.usageColor(n.cpu)), 100, '%'));
    if (state === 'loaded' && !failed && !top.length) {
      widget.unavailable = monitored.length ? K8S_TIPS.nodeCpuNoData : K8S_TIPS.nodeCpuNotMonitored;
    }
    return widget;
  }

  private scopedClusters(data: K8sDashboardData, criteria: K8sFilterCriteria): K8sCluster[] {
    return (data.rows.clusters || [])
      .filter(c => criteria.allClusters || criteria.clusters.includes(c.uuid))
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }

  /** Applies the cluster filter, and the namespace filter when the resource is namespaced. */
  private scoped<T extends K8sResource & { namespace?: string }>(rows: T[] | undefined, criteria: K8sFilterCriteria, namespaced: boolean): T[] {
    return (rows || []).filter(r =>
      (criteria.allClusters || criteria.clusters.includes(r.account?.uuid)) &&
      (!namespaced || criteria.allNamespaces || criteria.namespaces.includes(r.namespace)));
  }

  private isPodUnhealthy(pod: K8sPod): boolean {
    if (pod.phase === 'Failed' || pod.phase === 'Unknown') {
      return true;
    }
    return pod.phase === 'Running' && pod.total_containers > 0 && pod.ready_containers < pod.total_containers;
  }

  private podStatusCell(pod: K8sPod): K8sCell {
    const notReady = pod.phase === 'Running' && pod.total_containers > 0 && pod.ready_containers < pod.total_containers;
    if (notReady) {
      return { text: `Running (${pod.ready_containers}/${pod.total_containers} ready)`, sort: 'Running', tone: 'orange', icon: 'fa-exclamation-triangle' };
    }
    const map: { [phase: string]: [K8sTone, string] } = {
      Running: ['green', 'fa-play-circle'],
      Pending: ['orange', 'fa-clock'],
      Succeeded: ['blue', 'fa-check-circle'],
      Failed: ['red', 'fa-times-circle'],
    };
    const [tone, icon] = map[pod.phase] || ['gray', 'fa-question-circle'];
    return { text: pod.phase || 'Unknown', tone, icon };
  }

  private podStatusCounts(pods: K8sPod[]) {
    return K8S_POD_STATUSES.map(s => ({
      name: s,
      value: pods.filter(p => (K8S_POD_STATUSES.includes(p.phase) ? p.phase : 'Unknown') === s).length,
      color: K8S_POD_STATUS_COLORS[s]
    }));
  }

  private clusterStatus(status: string): { text: string; tone: K8sTone } {
    if (status === '1') {
      return { text: 'Up', tone: 'green' };
    }
    if (status === '0') {
      return { text: 'Down', tone: 'red' };
    }
    return { text: 'Unknown', tone: 'gray' };
  }

  /**
   * Per-node readiness, scheduled pod count, and CPU/memory allocation:
   * sum of container requests of the pods scheduled on the node divided by
   * the node's allocatable capacity. Live usage is not collected.
   */
  private nodeStats(data: K8sDashboardData, criteria: K8sFilterCriteria): NodeStats[] {
    const nodes = this.scoped(data.rows.nodes, criteria, false);
    const containersLoaded = data.states.containers === 'loaded';
    const scheduledPods = new Map<number, string>();
    const podCounts = new Map<string, number>();
    (data.rows.pods || []).forEach(p => {
      if (p.node_name && (p.phase === 'Running' || p.phase === 'Pending')) {
        const key = `${p.account?.uuid}|${p.node_name}`;
        scheduledPods.set(p.id, key);
        podCounts.set(key, (podCounts.get(key) || 0) + 1);
      }
    });
    const cpuRequested = new Map<string, number>();
    const memRequested = new Map<string, number>();
    (data.rows.containers || []).forEach(c => {
      const key = scheduledPods.get(c.pod);
      if (!key) {
        return;
      }
      cpuRequested.set(key, (cpuRequested.get(key) || 0) + (this.parseFormattedCores(c.cpu_request) || 0));
      memRequested.set(key, (memRequested.get(key) || 0) + (this.parseFormattedBytes(c.memory_request) || 0));
    });

    return nodes.map(node => {
      const key = `${node.account?.uuid}|${node.name}`;
      const cpuAlloc = this.parseFormattedCores(node.cpu_requests);
      const memAlloc = this.parseFormattedBytes(node.memory_requests);
      return {
        node,
        cluster: node.account?.uuid,
        ready: node.status === 'True',
        pods: podCounts.get(key) || 0,
        cpuPct: containersLoaded && cpuAlloc ? (cpuRequested.get(key) || 0) / cpuAlloc * 100 : null,
        memPct: containersLoaded && memAlloc ? (memRequested.get(key) || 0) / memAlloc * 100 : null,
      };
    });
  }

  private workloads(data: K8sDashboardData, criteria: K8sFilterCriteria) {
    const status = (desired: number, ready: number) =>
      ready >= desired ? 'Healthy' : (ready > 0 ? 'Degraded' : 'Failed');
    const out: { kind: string; resource: K8sResource; cluster: string; namespace: string; desired: number; ready: number; status: string }[] = [];
    this.scoped(data.rows.deployments, criteria, true).forEach(d => out.push({
      kind: 'Deployment', resource: d, cluster: d.account?.uuid, namespace: d.namespace,
      desired: d.desired_replicas || 0, ready: d.ready_replicas || 0, status: status(d.desired_replicas || 0, d.ready_replicas || 0)
    }));
    this.scoped(data.rows.statefulsets, criteria, true).forEach(s => out.push({
      kind: 'StatefulSet', resource: s, cluster: s.account?.uuid, namespace: s.namespace,
      desired: s.desired_replicas || 0, ready: s.ready_replicas || 0, status: status(s.desired_replicas || 0, s.ready_replicas || 0)
    }));
    this.scoped(data.rows.daemonsets, criteria, true).forEach(d => out.push({
      kind: 'DaemonSet', resource: d, cluster: d.account?.uuid, namespace: d.namespace,
      desired: d.desired || 0, ready: d.ready || 0, status: status(d.desired || 0, d.ready || 0)
    }));
    return out;
  }

  private kindCounts(workloads: { kind: string }[]) {
    return K8S_WORKLOAD_KINDS.map(k => ({ name: k, value: workloads.filter(w => w.kind === k).length, color: K8S_WORKLOAD_KIND_COLORS[k] }));
  }

  /** ResourceQuotas aggregated per (cluster, namespace). */
  private quotaRows(data: K8sDashboardData, criteria: K8sFilterCriteria): QuotaRow[] {
    const quotas = this.scoped(data.rows.quotas, criteria, true);
    const pods = this.scoped(data.rows.pods, criteria, true);
    const groups = new Map<string, QuotaRow>();
    const add = (a: number | null, b: number | null) => (a === null && b === null) ? null : (a || 0) + (b || 0);

    quotas.forEach(q => {
      const key = `${q.account?.uuid}|${q.namespace}`;
      const row: QuotaRow = groups.get(key) || {
        key, cluster: q.account?.uuid, clusterName: q.account?.name || '', namespace: q.namespace,
        pods: pods.filter(p => p.account?.uuid === q.account?.uuid && p.namespace === q.namespace).length,
        cpuReqHard: null, cpuLimHard: null, cpuReqUsed: null, memReqHard: null, memLimHard: null, memReqUsed: null,
        cpuPct: null, memPct: null, worstPct: null, status: 'Healthy',
      };
      const hard = q.hard || {};
      const used = q.used || {};
      row.cpuReqHard = add(row.cpuReqHard, this.parseQuantity(hard['requests.cpu'] ?? hard['cpu']));
      row.cpuLimHard = add(row.cpuLimHard, this.parseQuantity(hard['limits.cpu']));
      row.cpuReqUsed = add(row.cpuReqUsed, this.parseQuantity(used['requests.cpu'] ?? used['cpu']));
      row.memReqHard = add(row.memReqHard, this.parseQuantity(hard['requests.memory'] ?? hard['memory']));
      row.memLimHard = add(row.memLimHard, this.parseQuantity(hard['limits.memory']));
      row.memReqUsed = add(row.memReqUsed, this.parseQuantity(used['requests.memory'] ?? used['memory']));
      // Limit consumption counts towards the status but is not a table column.
      const limitPcts = [
        this.pct(this.parseQuantity(used['limits.cpu']), this.parseQuantity(hard['limits.cpu'])),
        this.pct(this.parseQuantity(used['limits.memory']), this.parseQuantity(hard['limits.memory'])),
      ].filter(p => p !== null);
      if (limitPcts.length) {
        row.worstPct = Math.max(row.worstPct ?? 0, ...limitPcts);
      }
      groups.set(key, row);
    });

    return Array.from(groups.values()).map(row => {
      row.cpuPct = this.pct(row.cpuReqUsed, row.cpuReqHard);
      row.memPct = this.pct(row.memReqUsed, row.memReqHard);
      const all = [row.cpuPct, row.memPct, row.worstPct].filter(p => p !== null);
      row.worstPct = all.length ? Math.max(...all) : null;
      row.status = row.worstPct === null || row.worstPct < K8S_USAGE_CRITICAL ? 'Healthy' : (row.worstPct < 100 ? 'Elevated' : 'Breach');
      return row;
    }).sort((a, b) => a.namespace.localeCompare(b.namespace) || a.clusterName.localeCompare(b.clusterName));
  }

  /** "registry/path/name:tag@digest" -> parts; Docker Hub is the default registry. */
  parseImage(image: string): { registry: string; name: string; tag: string } {
    const withoutDigest = image.split('@')[0];
    const parts = withoutDigest.split('/');
    let registry = 'docker.io';
    if (parts.length > 1 && (parts[0].includes('.') || parts[0].includes(':') || parts[0] === 'localhost')) {
      registry = parts.shift();
    }
    let last = parts.pop() || '';
    let tag = image.includes('@') ? 'digest' : 'latest';
    const colon = last.lastIndexOf(':');
    if (colon > 0) {
      tag = last.slice(colon + 1);
      last = last.slice(0, colon);
    }
    return { registry, name: [...parts, last].join('/'), tag };
  }

  /* =======================================================================
   * Quantity parsing / formatting
   * ======================================================================= */

  /** Backend-formatted CPU ("4 cores", "1 core", "0.25 cores") -> cores. */
  parseFormattedCores(value: string): number | null {
    const match = /^\s*([\d.]+)\s*core/i.exec(value || '');
    return match ? parseFloat(match[1]) : null;
  }

  /** Backend-formatted size ("15.6 GB", base 1024) -> bytes. */
  parseFormattedBytes(value: string): number | null {
    const match = /^\s*([\d.]+)\s*(bytes|KB|MB|GB|TB|PB|EB)\s*$/i.exec(value || '');
    if (!match) {
      return null;
    }
    const units = ['BYTES', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB'];
    return parseFloat(match[1]) * Math.pow(1024, units.indexOf(match[2].toUpperCase()));
  }

  /** Raw Kubernetes quantity ("500m", "2", "2Gi", "128974848", "1e3") -> base units. */
  parseQuantity(value: string): number | null {
    if (value === null || value === undefined || value === '') {
      return null;
    }
    const match = /^\s*([+-]?[\d.]+(?:[eE][+-]?\d+)?)\s*(Ki|Mi|Gi|Ti|Pi|Ei|n|u|m|k|M|G|T|P|E)?\s*$/.exec(String(value));
    if (!match) {
      return null;
    }
    const factors: { [suffix: string]: number } = {
      n: 1e-9, u: 1e-6, m: 1e-3, k: 1e3, M: 1e6, G: 1e9, T: 1e12, P: 1e15, E: 1e18,
      Ki: 1024, Mi: Math.pow(1024, 2), Gi: Math.pow(1024, 3), Ti: Math.pow(1024, 4), Pi: Math.pow(1024, 5), Ei: Math.pow(1024, 6),
    };
    return parseFloat(match[1]) * (match[2] ? factors[match[2]] : 1);
  }

  formatCores(cores: number): string {
    return `${cores >= 10 || Number.isInteger(cores) ? this.round(cores, 1) : this.round(cores, 2)} vCPU`;
  }

  formatBytes(bytes: number): string {
    const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
    let value = bytes;
    let i = 0;
    while (value >= 1024 && i < units.length - 1) {
      value /= 1024;
      i++;
    }
    return `${this.round(value, 1)} ${units[i]}`;
  }

  formatDuration(ms: number): string {
    const minutes = Math.max(0, Math.floor(ms / 60000));
    if (minutes < 60) {
      return `${minutes}m`;
    }
    const hours = Math.floor(minutes / 60);
    return hours < 24 ? `${hours}h` : `${Math.floor(hours / 24)}d`;
  }

  /** Python str(datetime) / ISO strings -> epoch ms. */
  toTime(value: string): number | null {
    if (!value) {
      return null;
    }
    const time = Date.parse(String(value).trim().replace(' ', 'T'));
    return isNaN(time) ? null : time;
  }

  private shortAccessModes(modes: string): string {
    const short: { [mode: string]: string } = { ReadWriteOnce: 'RWO', ReadOnlyMany: 'ROX', ReadWriteMany: 'RWX', ReadWriteOncePod: 'RWOP' };
    return modes.split(',').map(m => short[m.trim()] || m.trim()).join(', ');
  }

  /* =======================================================================
   * Cell / widget helpers
   * ======================================================================= */

  private usageCell(percent: number | null, label: string): K8sCell {
    if (percent === null) {
      return { text: 'N/A', sort: -1, muted: true };
    }
    return { text: `${percent.toFixed(1)}% ${label}`, sort: percent, percent: Math.min(100, percent) };
  }

  private quotaUsageCell(percent: number | null, used: number | null, hard: number | null, fmt: (v: number) => string): K8sCell {
    if (percent === null) {
      return { text: used !== null ? `Used: ${fmt(used)}` : '—', sort: -1, muted: used === null };
    }
    return { text: `Used: ${fmt(used || 0)}`, caption: `Quota: ${fmt(hard)}`, sort: percent, percent: Math.min(100, percent) };
  }

  private quantityCell(value: number | null, fmt: (v: number) => string): K8sCell {
    return value === null ? { text: '—', sort: -1, muted: true } : { text: fmt(value), sort: value };
  }

  private notCollectedCell(): K8sCell {
    return { text: '—', sort: -1, muted: true };
  }

  private ageCell(time: number | null, now: number): K8sCell {
    return time === null ? { text: '—', sort: -1, muted: true } : { text: this.formatDuration(now - time), sort: now - time };
  }

  usageColor(percent: number): string {
    return percent > K8S_USAGE_CRITICAL ? K8S_COLORS.red : (percent >= K8S_USAGE_WARN ? K8S_COLORS.orange : K8S_COLORS.green);
  }

  /** Combined load state of the datasets a widget depends on. */
  private state(data: K8sDashboardData, ...keys: K8sDatasetKey[]): K8sLoadState {
    const states = keys.map(k => data.states[k] || 'loading');
    if (states.includes('error')) {
      return 'error';
    }
    return states.includes('loading') ? 'loading' : 'loaded';
  }

  private stateFlags(state: K8sLoadState): K8sWidgetState {
    return { loading: state === 'loading', error: state === 'error' };
  }

  private widget(state: K8sLoadState, hasData: boolean, build: () => UnityChartDetails): K8sChartWidget {
    return { ...this.stateFlags(state), chart: state === 'loaded' && hasData ? build() : null };
  }

  private kpi(label: string, state: K8sLoadState, value: number | string, valueClass: string): K8sKpi {
    return {
      label,
      value: state === 'loading' ? '…' : (state === 'error' ? 'N/A' : String(value)),
      valueClass: state === 'loaded' ? valueClass : 'text-muted',
    };
  }

  private percentLegend(items: { name: string; value: number; color: string }[], total: number): K8sLegendItem[] {
    return items.map(i => ({ label: `${i.name} ${total ? (i.value / total * 100).toFixed(1) : '0.0'}%`, color: i.color }));
  }

  private countBy(values: string[]): { name: string; value: number }[] {
    const counts = new Map<string, number>();
    values.forEach(v => counts.set(v, (counts.get(v) || 0) + 1));
    return Array.from(counts.entries()).map(([name, value]) => ({ name, value })).sort((a, b) => a.name.localeCompare(b.name));
  }

  private pct(used: number | null, hard: number | null): number | null {
    return used === null || !hard ? null : used / hard * 100;
  }

  private avg(values: (number | null)[]): number {
    const defined = values.filter(v => v !== null && v !== undefined);
    return defined.length ? defined.reduce((s, v) => s + v, 0) / defined.length : 0;
  }

  /** Rounded average allocation of a cluster's nodes; null (no bar) when none is known. */
  private clusterAvg(nodes: NodeStats[], cluster: string, key: 'cpuPct' | 'memPct'): number | null {
    const values = nodes.filter(n => n.cluster === cluster && n[key] !== null).map(n => n[key]);
    return values.length ? this.round(this.avg(values)) : null;
  }

  private round(value: number, digits = 0): number {
    const f = Math.pow(10, digits);
    return Math.round(value * f) / f;
  }

  /* =======================================================================
   * Chart builders (ECharts via the shared echarts directive)
   * ======================================================================= */

  private readonly axisText = { fontSize: 9, color: '#475569' };

  private chart(type: UnityChartTypes, options: EChartsOption): UnityChartDetails {
    const view = new UnityChartDetails();
    view.type = type;
    view.extensions = this.chartConfigSvc.getChartExtensions(type);
    view.options = options;
    return view;
  }

  private categoryLabel(rotate = 0) {
    return {
      ...this.axisText, rotate, interval: 0, hideOverlap: true,
      formatter: (value: string) => value && value.length > 14 ? `${value.slice(0, 12)}…` : value
    };
  }

  donutChart(items: { name: string; value: number; color: string }[], centerText: string, showLegend = false): UnityChartDetails {
    return this.chart(UnityChartTypes.PIE, {
      tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
      legend: showLegend ? { bottom: 0, left: 'center', itemWidth: 9, itemHeight: 9, icon: 'roundRect', textStyle: { fontSize: 9 } } : { show: false },
      graphic: centerText ? [{
        type: 'text', left: 'center', top: showLegend ? '40%' : 'middle',
        style: { text: centerText, fontSize: 12, fontWeight: 'bold', fill: '#2b2f36' }
      }] : [],
      series: [{
        type: 'pie',
        radius: ['55%', '80%'],
        center: ['50%', showLegend ? '44%' : '50%'],
        avoidLabelOverlap: true,
        label: { show: false },
        labelLine: { show: false },
        itemStyle: { borderColor: '#fff', borderWidth: 2 },
        data: items.map(i => ({ name: i.name, value: i.value, itemStyle: { color: i.color } })),
      }]
    });
  }

  horizontalBarChart(labels: string[], values: number[], colors: string[], max: number | null = null, unit = ''): UnityChartDetails {
    // Largest at the top: category axis renders bottom-up.
    const order = labels.map((_, i) => i).reverse();
    return this.chart(UnityChartTypes.BAR, {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => `${v}${unit}` } as EChartsOption['tooltip'],
      grid: { left: 8, right: 36, top: 8, bottom: 8, containLabel: true },
      xAxis: { type: 'value', max: max ?? undefined, axisLabel: this.axisText, splitLine: { lineStyle: { color: '#edf2f7' } } },
      yAxis: { type: 'category', data: order.map(i => labels[i]), axisTick: { show: false }, axisLabel: this.categoryLabel() },
      series: [{
        type: 'bar', barMaxWidth: 16,
        label: { show: true, position: 'right', fontSize: 9, formatter: `{c}${unit}` },
        data: order.map(i => ({ value: values[i], itemStyle: { color: colors[i], borderRadius: [0, 3, 3, 0] } })),
      }]
    });
  }

  verticalBarChart(labels: string[], values: number[], colors: string[], max: number | null = null, unit = '', rotate = 0): UnityChartDetails {
    return this.chart(UnityChartTypes.BAR, {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => `${v}${unit}` } as EChartsOption['tooltip'],
      grid: { left: 8, right: 12, top: 16, bottom: 8, containLabel: true },
      xAxis: { type: 'category', data: labels, axisTick: { show: false }, axisLabel: this.categoryLabel(rotate) },
      yAxis: { type: 'value', max: max ?? undefined, axisLabel: this.axisText, splitLine: { lineStyle: { color: '#edf2f7' } } },
      series: [{
        type: 'bar', barMaxWidth: 32,
        data: values.map((v, i) => ({ value: v, itemStyle: { color: colors[i % colors.length], borderRadius: [3, 3, 0, 0] } })),
      }]
    });
  }

  groupedBarChart(labels: string[], a: { name: string; color: string; values: number[] }, b: { name: string; color: string; values: number[] },
    max: number | null = null, rotate = 0): UnityChartDetails {
    const series = [a, b].map(s => ({
      name: s.name, type: 'bar' as const, barMaxWidth: 20, data: s.values,
      itemStyle: { color: s.color, borderRadius: [2, 2, 0, 0] }
    }));
    return this.chart(UnityChartTypes.BAR, {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { bottom: 0, left: 'center', itemWidth: 9, itemHeight: 9, icon: 'roundRect', textStyle: { fontSize: 9 } },
      grid: { left: 8, right: 10, top: 16, bottom: 24, containLabel: true },
      xAxis: { type: 'category', data: labels, axisTick: { show: false }, axisLabel: this.categoryLabel(rotate) },
      yAxis: { type: 'value', max: max ?? undefined, axisLabel: this.axisText, splitLine: { lineStyle: { color: '#edf2f7' } } },
      series
    });
  }
}

