import { K8sDatasetKey, K8sTimeRangeOption } from './container-kubernetes-dashboard.type';

/**
 * Existing tenant-scoped Kubernetes inventory endpoints (cloud/kubernetes/routers.py).
 * page_size=0 returns the full list as a plain array. The endpoints accept a single
 * `account_uuid` (cluster) and, for namespaced resources, a single `namespace`, so a
 * filtered load issues one request per selected cluster / namespace and merges them.
 */
export const K8S_DATASET_ENDPOINTS: { [key in K8sDatasetKey]: string } = {
  clusters: '/customer/kubernetes/accounts/',
  nodes: '/customer/kubernetes/nodes/',
  pods: '/customer/kubernetes/pods/',
  containers: '/customer/kubernetes/containers/',
  namespaces: '/customer/kubernetes/namespaces/',
  deployments: '/customer/kubernetes/deployments/',
  statefulsets: '/customer/kubernetes/statefulsets/',
  daemonsets: '/customer/kubernetes/daemonsets/',
  pvcs: '/customer/kubernetes/pvcs/',
  pvs: '/customer/kubernetes/pvs/',
  quotas: '/customer/kubernetes/resource-quotas/',
  events: '/customer/kubernetes/events/',
  /** Latest node / cluster CPU and memory utilization (%) from Zabbix item keys kube.node.* / kube.cluster.*. */
  utilization: '/customer/kubernetes/accounts/monitoring/utilization/',
};

export const K8S_DATASET_KEYS = Object.keys(K8S_DATASET_ENDPOINTS) as K8sDatasetKey[];

/** Datasets the backend can filter by `namespace` (models with a namespace field). */
export const K8S_NAMESPACED_DATASETS: K8sDatasetKey[] =
  ['pods', 'deployments', 'statefulsets', 'daemonsets', 'pvcs', 'quotas', 'events'];

/**
 * Datasets reloaded when the time range changes. The events API has no time parameter
 * (first_time / last_time are stored as text), so the window itself is applied client side.
 */
export const K8S_TIME_SCOPED_DATASETS: K8sDatasetKey[] = ['events'];

/**
 * Upper bound on cluster x namespace requests per dataset. Above it the namespace
 * parameter is dropped and the namespace filter is applied client side instead.
 */
export const K8S_MAX_SCOPED_REQUESTS = 20;

/** Per-cluster Kubernetes resource pages (Unity Setup -> Integration -> Containers). */
export const K8S_CLUSTER_PAGE = (clusterUuid: string, tab: string): string[] =>
  ['/setup', 'integration', 'containers', 'kubernetes', clusterUuid, tab];

export const K8S_DEFAULT_TIME_RANGE = 'last_30_days';
export const K8S_TIME_RANGE_OPTIONS: K8sTimeRangeOption[] = [
  { value: 'last_24_hours', label: 'Last 24 Hours', hours: 24 },
  { value: 'last_7_days', label: 'Last 7 Days', hours: 24 * 7 },
  { value: K8S_DEFAULT_TIME_RANGE, label: 'Last 30 Days', hours: 24 * 30 },
  { value: 'last_90_days', label: 'Last 90 Days', hours: 24 * 90 },
];

export const K8S_PAGE_SIZES = [10, 25, 50];

/** Usage thresholds from the requirement: <50 green, 50-85 orange, >85 red. */
export const K8S_USAGE_WARN = 50;
export const K8S_USAGE_CRITICAL = 85;

export const K8S_COLORS = {
  green: '#3bb273',
  orange: '#f5a623',
  red: '#e5484d',
  darkRed: '#c0392b',
  blue: '#2f6fed',
  purple: '#7d5cf5',
  cyan: '#17a2b8',
  gray: '#9aa4ae',
};

export const K8S_SERIES_PALETTE = ['#2f6fed', '#7d5cf5', '#17a2b8', '#f5a623', '#3bb273', '#e5484d', '#9aa4ae', '#c0392b'];
export const K8S_CLUSTER_PALETTE = ['#2f6fed', '#7d5cf5', '#17a2b8', '#f5a623', '#3bb273', '#c0392b'];

export const K8S_POD_STATUSES = ['Running', 'Pending', 'Succeeded', 'Failed', 'Unknown'];
export const K8S_POD_STATUS_COLORS: { [status: string]: string } = {
  Running: K8S_COLORS.green,
  Pending: K8S_COLORS.orange,
  Succeeded: K8S_COLORS.blue,
  Failed: K8S_COLORS.red,
  Unknown: K8S_COLORS.gray,
};

export const K8S_WORKLOAD_KINDS = ['Deployment', 'StatefulSet', 'DaemonSet'];
export const K8S_WORKLOAD_KIND_COLORS: { [kind: string]: string } = {
  Deployment: K8S_COLORS.blue,
  StatefulSet: K8S_COLORS.purple,
  DaemonSet: K8S_COLORS.cyan,
};
export const K8S_WORKLOAD_STATUS_COLORS: { [status: string]: string } = {
  Healthy: K8S_COLORS.green,
  Degraded: K8S_COLORS.orange,
  Failed: K8S_COLORS.red,
};
export const K8S_QUOTA_STATUS_COLORS: { [status: string]: string } = {
  Healthy: K8S_COLORS.green,
  Elevated: K8S_COLORS.orange,
  Breach: K8S_COLORS.red,
};
export const K8S_PVC_STATUS_COLORS: { [status: string]: string } = {
  Bound: K8S_COLORS.green,
  Pending: K8S_COLORS.orange,
  Lost: K8S_COLORS.red,
};

/** Message shown wherever UnityOne has no backend source for a metric yet. */
export const K8S_NOT_COLLECTED = 'Not collected by UnityOne yet';

/** Info tooltip text for chart headings and table columns. */
export const K8S_TIPS: { [key: string]: string } = {
  podStatusDonut: 'Share of all pods in scope by current pod phase.',
  nodeStatusByCluster: 'Ready vs NotReady node counts grouped by cluster (NotReady includes Unknown).',
  allocByCluster: 'Average CPU and memory requested by scheduled pods as a share of node allocatable capacity.',
  workloadKindDonut: 'Deployments, StatefulSets and DaemonSets grouped by kind.',
  podsNotHealthy: 'Pods in Failed or Unknown phase, plus Running pods whose containers are not all ready.',
  nodeStatusCol: 'Ready = node is accepting pods. NotReady = the Ready condition is False or Unknown.',
  allocationCol: 'Requested by scheduled pods / node allocatable capacity. Green: <50% · Orange: 50–85% · Red: >85%.',
  usageNotCollected: 'Live node and pod usage (CPU, memory, disk) is not collected by UnityOne yet.',
  top10NodeCpu: 'The 10 nodes with the highest CPU utilization: latest value of the Zabbix item kube.node.cpu.utilization[<node>].',
  nodeCpuNotMonitored: 'Monitoring is not configured for the selected clusters, so node CPU utilization is not available.',
  nodeCpuNoData: 'Zabbix has no data yet for kube.node.cpu.utilization on the selected clusters.',
  top10NodeMem: 'The 10 nodes with the highest memory allocation (pod requests / allocatable).',
  nodeReadyByCluster: 'Percentage of nodes in each cluster currently in Ready state.',
  kubeletVersionDist: 'Count of nodes running each kubelet version.',
  podStatusCol: 'Current pod phase.',
  restartsCol: 'Container restarts since the pod started, summed across its containers.',
  top10Restarts: 'The 10 pods with the highest restart counts.',
  top10ClusterCpu: 'Clusters ranked by the latest value of the Zabbix item kube.cluster.cpu.utilization.',
  clusterCpuNotMonitored: 'Monitoring is not configured for the selected clusters, so cluster CPU utilization is not available.',
  clusterCpuNoData: 'Zabbix has no data yet for kube.cluster.cpu.utilization on the selected clusters.',
  podsByNamespace: 'Pod count per namespace.',
  workloadStatusCol: 'Healthy = ready replicas match desired. Degraded = some ready. Failed = none ready.',
  replicaHealth: 'Ready vs desired replicas for the workloads with the largest gap.',
  workloadStatusDonut: 'Workloads by Healthy, Degraded or Failed status.',
  quotaUsage: 'Quota consumed: requests used / requests hard limit of the namespace ResourceQuota.',
  quotaStatusCol: 'Healthy <85% · Elevated 85–99% · Breach ≥100% of any CPU or memory quota.',
  top10NsCpu: 'CPU requested by the running and pending pods of each namespace, as a share of its cluster\'s allocatable CPU. Covers every namespace, not only those with a ResourceQuota.',
  quotaStatusDonut: 'Namespaces with a ResourceQuota grouped by quota status.',
  pvcStatusCol: 'Bound, Pending or Lost persistent volume claim status.',
  capacityByClass: 'Total requested PVC capacity grouped by storage class.',
  top10PvcUsage: 'PVC filesystem usage is not collected by UnityOne yet.',
  top10PvcBound: 'Namespaces ranked by the number of PVCs in phase Bound: latest value of the Zabbix item kube.pvc.status_phase.bound.sum[<namespace>].',
  pvcBoundNotMonitored: 'Monitoring is not configured for the selected clusters, so Bound PVC counts are not available.',
  pvcBoundNoData: 'Zabbix has no data yet for kube.pvc.status_phase.bound.sum on the selected clusters and namespaces.',
  pvcStatusDonut: 'PVC count grouped by status.',
  vulnerabilityScan: 'Container image vulnerability scanning is not integrated with UnityOne yet.',
  imagesByRegistry: 'Distinct images in use, grouped by registry.',
  eventTypeCol: 'Warning vs Normal Kubernetes event type.',
  eventTypeDonut: 'Warning vs Normal events raised in the selected time range.',
  eventsByNamespace: 'Event count per namespace in the selected time range.',
  eventsByAge: 'Events grouped by time since they were last raised.',
  nodeAge: 'Time since UnityOne first discovered the node.',
};
