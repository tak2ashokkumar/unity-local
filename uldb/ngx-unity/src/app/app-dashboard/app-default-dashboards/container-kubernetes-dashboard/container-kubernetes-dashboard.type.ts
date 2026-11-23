import { UnityChartDetails } from 'src/app/shared/unity-chart-config.service';

/* =========================================================================
 * API contracts: existing customer/kubernetes/* endpoints (serializers use
 * fields="__all__"; see cloud/kubernetes/models.py). Only the fields the
 * dashboard reads are declared.
 * ========================================================================= */

export interface K8sAccountRef {
  id: number;
  uuid: string;
  name: string;
}

export interface K8sResource {
  id: number;
  uuid: string;
  name: string;
  /** When UnityOne first stored the row (discovery time), not the Kubernetes creationTimestamp. */
  created_at: string;
  updated_at: string;
  account: K8sAccountRef;
}

export interface K8sCluster {
  uuid: string;
  name: string;
  hostname: string;
  /** "1" up, "0" down, "-1" unknown. */
  status: string;
  created_at: string;
}

export interface K8sNode extends K8sResource {
  /** Ready condition: "True" | "False" | "Unknown". */
  status: string;
  role: string;
  kubelet_version: string;
  /** Allocatable CPU, e.g. "4 cores" (field name is historical). */
  cpu_requests: string;
  /** Allocatable memory, e.g. "15.6 GB" (field name is historical). */
  memory_requests: string;
  pod_capacity: string;
}

export interface K8sPod extends K8sResource {
  namespace: string;
  node_name: string;
  phase: string;
  start_time: string;
  restart_count: number;
  total_containers: number;
  ready_containers: number;
}

export interface K8sContainer extends K8sResource {
  image: string;
  /** Formatted CPU request, e.g. "0.10 cores", or "N/A". */
  cpu_request: string;
  /** Formatted memory request, e.g. "128.0 MB", or "N/A". */
  memory_request: string;
  pod: number;
  pod_name: string;
}

export interface K8sNamespace extends K8sResource {
  status: string;
}

export interface K8sDeployment extends K8sResource {
  namespace: string;
  desired_replicas: number;
  ready_replicas: number;
}

export interface K8sStatefulSet extends K8sResource {
  namespace: string;
  desired_replicas: number;
  ready_replicas: number;
}

export interface K8sDaemonSet extends K8sResource {
  namespace: string;
  desired: number;
  ready: number;
}

export interface K8sPvc extends K8sResource {
  namespace: string;
  status: string;
  /** Requested capacity, e.g. "10.0 GB". */
  capacity: string;
  storage_class: string;
  volume_name: string;
}

export interface K8sPv extends K8sResource {
  /** Comma-joined, e.g. "ReadWriteOnce". */
  access_modes: string;
}

export interface K8sResourceQuota extends K8sResource {
  namespace: string;
  /** Raw Kubernetes quantities keyed like "requests.cpu", "limits.memory", "cpu". */
  hard: { [key: string]: string };
  used: { [key: string]: string };
}

export interface K8sEvent extends K8sResource {
  namespace: string;
  event_type: string;
  reason: string;
  message: string;
  count: number;
  involved_object_name: string;
  involved_object_kind: string;
  first_time: string;
  last_time: string;
}

export interface K8sDatasetMap {
  clusters: K8sCluster[];
  nodes: K8sNode[];
  pods: K8sPod[];
  containers: K8sContainer[];
  namespaces: K8sNamespace[];
  deployments: K8sDeployment[];
  statefulsets: K8sStatefulSet[];
  daemonsets: K8sDaemonSet[];
  pvcs: K8sPvc[];
  pvs: K8sPv[];
  quotas: K8sResourceQuota[];
  events: K8sEvent[];
  utilization: K8sClusterUtilization[];
}

/** customer/kubernetes/accounts/monitoring/utilization/: latest Zabbix values, percent; null when no data. */
export interface K8sNodeUtilization {
  uuid: string;
  name: string;
  cpu: number | null;
  memory: number | null;
  /** Unix seconds of the latest collected value. */
  last_clock: number | null;
}

export interface K8sClusterUtilization {
  uuid: string;
  name: string;
  /** False when neither the cluster nor any node has a Zabbix host. */
  monitored: boolean;
  error: string | null;
  cpu: number | null;
  memory: number | null;
  nodes: K8sNodeUtilization[];
  /** Bound PVC count per namespace (kube.pvc.status_phase.bound.sum[<namespace>]). */
  namespaces?: { name: string; pvc_bound: number }[];
}

export type K8sDatasetKey = keyof K8sDatasetMap;
export type K8sLoadState = 'loading' | 'loaded' | 'error';

export interface K8sDatasetResult<K extends K8sDatasetKey = K8sDatasetKey> {
  key: K;
  rows: K8sDatasetMap[K];
  error: boolean;
}

/* =========================================================================
 * Filters
 * ========================================================================= */

export interface K8sTimeRangeOption {
  value: string;
  label: string;
  hours: number;
}

export interface K8sFilterOption {
  value: string;
  name: string;
}

export interface K8sFilterCriteria {
  /** Selected cluster uuids; all clusters when allClusters is true. */
  clusters: string[];
  allClusters: boolean;
  namespaces: string[];
  allNamespaces: boolean;
  timeRange: K8sTimeRangeOption;
}

/* =========================================================================
 * Generic widget view models
 * ========================================================================= */

export type K8sViewType = 'chart' | 'table';
export type K8sTone = 'green' | 'orange' | 'red' | 'blue' | 'gray';

/** Widget state: data present, still loading, failed, or no backend source. */
export interface K8sWidgetState {
  loading: boolean;
  error: boolean;
  /** Set when UnityOne has no data source for the widget; text explains why. */
  unavailable?: string;
}

export interface K8sChartWidget extends K8sWidgetState {
  chart: UnityChartDetails | null;
}

export interface K8sLegendItem {
  label: string;
  color: string;
}

export interface K8sKpi {
  label: string;
  value: string;
  valueClass: string;
  tip?: string;
}

export type K8sCellType = 'text' | 'link' | 'usage' | 'badge' | 'status' | 'cluster' | 'number';

export interface K8sCell {
  /** Display text. */
  text: string;
  /** Value used for sorting; defaults to text. */
  sort?: number | string;
  tone?: K8sTone;
  icon?: string;
  /** Usage bar percent (0-100); null renders the text only. */
  percent?: number | null;
  /** Secondary text under a usage bar. */
  caption?: string;
  /** Background colour for cluster pills. */
  color?: string;
  link?: string[];
  muted?: boolean;
}

export interface K8sTableRow {
  id: string;
  cells: { [columnKey: string]: K8sCell };
}

export interface K8sTableColumn {
  key: string;
  label: string;
  type: K8sCellType;
  sortable?: boolean;
  tip?: string;
}

export interface K8sTableWidget extends K8sWidgetState {
  rows: K8sTableRow[];
  /** Replaces the default "No data available." when the table is empty. */
  emptyText?: string;
}

export interface K8sClusterCard {
  uuid: string;
  name: string;
  subtitle: string;
  color: string;
  statusText: string;
  statusTone: K8sTone;
  nodes: number;
  pods: number;
  running: number;
  pending: number;
  unhealthy: number;
  other: number;
}

export interface K8sBarRow {
  label: string;
  value: number;
  percent: number;
}

export interface K8sTimelineItem {
  label: string;
  detail: string;
  color: string;
  /** Position on the axis, 0-100. */
  position: number;
}

/* =========================================================================
 * Section view models
 * ========================================================================= */

export interface K8sExecutiveView {
  kpis: K8sKpi[];
  clusterCards: K8sClusterCard[];
  podStatus: K8sChartWidget;
  podStatusLegend: K8sLegendItem[];
  nodeStatusByCluster: K8sChartWidget;
  allocationByCluster: K8sChartWidget;
  workloadKind: K8sChartWidget;
  workloadKindLegend: K8sLegendItem[];
}

export interface K8sNodeSectionView {
  table: K8sTableWidget;
  topCpu: K8sChartWidget;
  topMemory: K8sChartWidget;
  readinessByCluster: K8sChartWidget;
  kubeletVersions: K8sChartWidget;
}

export interface K8sPodSectionView {
  table: K8sTableWidget;
  status: K8sChartWidget;
  statusLegend: K8sLegendItem[];
  topRestarts: K8sChartWidget;
  topClusterCpu: K8sChartWidget;
  byNamespace: K8sChartWidget;
}

export interface K8sWorkloadSectionView {
  table: K8sTableWidget;
  replicaHealth: K8sChartWidget;
  kinds: K8sChartWidget;
  status: K8sChartWidget;
}

export interface K8sQuotaSectionView {
  table: K8sTableWidget;
  topCpu: K8sChartWidget;
  status: K8sChartWidget;
  statusLegend: K8sLegendItem[];
}

export interface K8sPvcSectionView {
  table: K8sTableWidget;
  capacityByClass: K8sChartWidget;
  topBound: K8sChartWidget;
  status: K8sChartWidget;
}

export interface K8sImageSectionView {
  table: K8sTableWidget;
  byRegistry: K8sChartWidget;
}

export interface K8sEventSectionView {
  table: K8sTableWidget;
  byType: K8sChartWidget;
  byNamespace: K8sChartWidget;
  byAge: K8sChartWidget;
}

export interface K8sProvisioningView extends K8sWidgetState {
  readiness: K8sChartWidget;
  readinessLegend: K8sLegendItem[];
  kubeletBars: K8sBarRow[];
  timeline: K8sTimelineItem[];
  timelineTicks: string[];
  kpis: K8sKpi[];
}
