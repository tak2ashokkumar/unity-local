import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { merge, Subject } from 'rxjs';
import { debounceTime, finalize, takeUntil } from 'rxjs/operators';
import { AppSpinnerService } from 'src/app/shared/app-spinner/app-spinner.service';
import { IMultiSelectSettings, IMultiSelectTexts } from 'src/app/shared/multiselect-dropdown/types';
import { goBackFromDefaultDashboard } from '../app-default-dashboards.service';
import {
  K8S_DATASET_KEYS, K8S_DEFAULT_TIME_RANGE, K8S_NAMESPACED_DATASETS, K8S_NOT_COLLECTED, K8S_TIME_RANGE_OPTIONS,
  K8S_TIME_SCOPED_DATASETS, K8S_TIPS
} from './container-kubernetes-dashboard.const';
import { ContainerKubernetesDashboardService, K8sDashboardData, K8sDatasetScope } from './container-kubernetes-dashboard.service';
import {
  K8sDatasetKey, K8sDatasetMap, K8sDatasetResult, K8sEventSectionView, K8sExecutiveView, K8sFilterCriteria, K8sFilterOption,
  K8sImageSectionView, K8sNodeSectionView, K8sPodSectionView, K8sProvisioningView, K8sPvcSectionView,
  K8sQuotaSectionView, K8sTableColumn, K8sViewType, K8sWorkloadSectionView
} from './container-kubernetes-dashboard.type';

type K8sToggleSection = 'node' | 'pod' | 'workload' | 'quota' | 'pvc' | 'image' | 'event';

@Component({
  selector: 'container-kubernetes-dashboard',
  templateUrl: './container-kubernetes-dashboard.component.html',
  styleUrls: ['./container-kubernetes-dashboard.component.scss'],
  providers: [ContainerKubernetesDashboardService]
})
export class ContainerKubernetesDashboardComponent implements OnInit, OnDestroy {
  private ngUnsubscribe = new Subject<void>();
  private reload$ = new Subject<void>();
  private recompute$ = new Subject<void>();
  /** True while the user keeps every namespace selected, so newly loaded namespaces join the selection. */
  private allNamespacesSelected = true;
  private clusterColors: { [uuid: string]: string } = {};
  /** Namespaces seen on pods per cluster; kept across filtered reloads so namespace options stay complete. */
  private podNamespaces: { [clusterUuid: string]: string[] } = {};
  /** Criteria the loaded data was requested with; filter changes are diffed against it. */
  private appliedCriteria: K8sFilterCriteria;

  readonly filterLoaderName = 'k8sDashboardFiltersLoader';
  readonly tips = K8S_TIPS;
  readonly notCollected = K8S_NOT_COLLECTED;
  readonly timeRangeOptions = K8S_TIME_RANGE_OPTIONS;

  filterForm: FormGroup;
  clusterOptions: K8sFilterOption[] = [];
  namespaceOptions: K8sFilterOption[] = [];
  criteria: K8sFilterCriteria;
  refreshedText = '';
  scopeText = '';
  refreshing = false;

  data: K8sDashboardData = { rows: {}, states: {} };
  views: { [key in K8sToggleSection]: K8sViewType } = {
    node: 'chart', pod: 'chart', workload: 'chart', quota: 'chart', pvc: 'chart', image: 'chart', event: 'chart'
  };

  executive: K8sExecutiveView;
  nodeView: K8sNodeSectionView;
  podView: K8sPodSectionView;
  workloadView: K8sWorkloadSectionView;
  quotaView: K8sQuotaSectionView;
  pvcView: K8sPvcSectionView;
  imageView: K8sImageSectionView;
  eventView: K8sEventSectionView;
  provisioningView: K8sProvisioningView;

  readonly multiselectSettings: IMultiSelectSettings = {
    isSimpleArray: false,
    lableToDisplay: 'name',
    keyToSelect: 'value',
    enableSearch: true,
    checkedStyle: 'fontawesome',
    buttonClasses: 'btn btn-default btn-block',
    dynamicTitleMaxItems: 1,
    displayAllSelectedText: true,
    showCheckAll: true,
    showUncheckAll: true,
    selectAsObject: false,
    maxHeight: '240px'
  };
  readonly clusterTexts: IMultiSelectTexts = {
    checkAll: 'Select all', uncheckAll: 'Unselect all', checked: 'cluster selected', checkedPlural: 'clusters selected',
    searchPlaceholder: 'Find cluster...', defaultTitle: 'Select clusters', allSelected: 'All Selected'
  };
  readonly namespaceTexts: IMultiSelectTexts = {
    checkAll: 'Select all', uncheckAll: 'Unselect all', checked: 'namespace selected', checkedPlural: 'namespaces selected',
    searchPlaceholder: 'Find namespace...', defaultTitle: 'Select namespaces', allSelected: 'All Selected'
  };

  /* Table column definitions (order and labels follow the requirement). */
  readonly nodeColumns: K8sTableColumn[] = [
    { key: 'name', label: 'Node', type: 'link' },
    { key: 'cluster', label: 'Cluster', type: 'cluster' },
    { key: 'role', label: 'Role', type: 'text' },
    { key: 'status', label: 'Status', type: 'status', tip: K8S_TIPS.nodeStatusCol },
    { key: 'cpu', label: 'CPU Allocated', type: 'usage', tip: K8S_TIPS.allocationCol },
    { key: 'memory', label: 'Memory Allocated', type: 'usage', tip: K8S_TIPS.allocationCol },
    { key: 'disk', label: 'Disk Usage', type: 'usage', sortable: false, tip: K8S_TIPS.usageNotCollected },
    { key: 'pods', label: 'Pods', type: 'text' },
    { key: 'kubelet', label: 'Kubelet Version', type: 'text' },
    { key: 'age', label: 'Age', type: 'text', tip: K8S_TIPS.nodeAge },
  ];
  readonly podColumns: K8sTableColumn[] = [
    { key: 'name', label: 'Pod', type: 'link' },
    { key: 'namespace', label: 'Namespace', type: 'text' },
    { key: 'node', label: 'Node', type: 'text' },
    { key: 'status', label: 'Status', type: 'status', tip: K8S_TIPS.podStatusCol },
    { key: 'restarts', label: 'Restarts', type: 'number', tip: K8S_TIPS.restartsCol },
    { key: 'cpu', label: 'CPU Usage', type: 'usage', sortable: false, tip: K8S_TIPS.usageNotCollected },
    { key: 'memory', label: 'Memory Usage', type: 'usage', sortable: false, tip: K8S_TIPS.usageNotCollected },
    { key: 'age', label: 'Age', type: 'text' },
  ];
  readonly workloadColumns: K8sTableColumn[] = [
    { key: 'name', label: 'Name', type: 'link' },
    { key: 'kind', label: 'Kind', type: 'text' },
    { key: 'namespace', label: 'Namespace', type: 'text' },
    { key: 'cluster', label: 'Cluster', type: 'cluster' },
    { key: 'desired', label: 'Desired', type: 'text' },
    { key: 'ready', label: 'Ready', type: 'text' },
    { key: 'strategy', label: 'Strategy', type: 'text', sortable: false, tip: 'Update strategy is not collected by UnityOne yet.' },
    { key: 'status', label: 'Status', type: 'badge', tip: K8S_TIPS.workloadStatusCol },
    { key: 'age', label: 'Age', type: 'text', tip: 'Time since UnityOne first discovered the workload.' },
  ];
  readonly quotaColumns: K8sTableColumn[] = [
    { key: 'namespace', label: 'Namespace', type: 'link' },
    { key: 'pods', label: 'Pods', type: 'text' },
    { key: 'cpuRequest', label: 'CPU Request', type: 'text', tip: 'requests.cpu hard limit of the namespace quota.' },
    { key: 'cpuLimit', label: 'CPU Limit', type: 'text', tip: 'limits.cpu hard limit of the namespace quota.' },
    { key: 'cpuUsed', label: 'CPU Used', type: 'usage', tip: K8S_TIPS.quotaUsage },
    { key: 'memRequest', label: 'Memory Request', type: 'text', tip: 'requests.memory hard limit of the namespace quota.' },
    { key: 'memLimit', label: 'Memory Limit', type: 'text', tip: 'limits.memory hard limit of the namespace quota.' },
    { key: 'memUsed', label: 'Memory Used', type: 'usage', tip: K8S_TIPS.quotaUsage },
    { key: 'status', label: 'Quota Status', type: 'badge', tip: K8S_TIPS.quotaStatusCol },
  ];
  readonly pvcColumns: K8sTableColumn[] = [
    { key: 'name', label: 'PVC Name', type: 'link' },
    { key: 'namespace', label: 'Namespace', type: 'text' },
    { key: 'storageClass', label: 'Storage Class', type: 'text' },
    { key: 'capacity', label: 'Capacity', type: 'text' },
    { key: 'usage', label: 'Usage', type: 'usage', sortable: false, tip: K8S_TIPS.top10PvcUsage },
    { key: 'accessMode', label: 'Access Mode', type: 'text', tip: 'Access modes of the bound persistent volume.' },
    { key: 'status', label: 'Status', type: 'badge', tip: K8S_TIPS.pvcStatusCol },
  ];
  readonly imageColumns: K8sTableColumn[] = [
    { key: 'image', label: 'Image', type: 'text' },
    { key: 'tag', label: 'Tag', type: 'text' },
    { key: 'registry', label: 'Registry', type: 'text' },
    { key: 'critical', label: 'Critical', type: 'number', sortable: false, tip: K8S_TIPS.vulnerabilityScan },
    { key: 'high', label: 'High', type: 'number', sortable: false },
    { key: 'medium', label: 'Medium', type: 'number', sortable: false },
    { key: 'low', label: 'Low', type: 'number', sortable: false },
    { key: 'podsUsing', label: 'Pods Using', type: 'text' },
    { key: 'lastScanned', label: 'Last Scanned', type: 'text', sortable: false },
  ];
  readonly eventColumns: K8sTableColumn[] = [
    { key: 'object', label: 'Object', type: 'link' },
    { key: 'type', label: 'Type', type: 'badge', tip: K8S_TIPS.eventTypeCol },
    { key: 'reason', label: 'Reason', type: 'text' },
    { key: 'namespace', label: 'Namespace', type: 'text' },
    { key: 'message', label: 'Message', type: 'text' },
    { key: 'count', label: 'Count', type: 'text' },
    { key: 'raised', label: 'Raised', type: 'text' },
  ];
  readonly remediationKpis = ['Auto-Remediations', 'Runbook Success', 'Avg MTTR', 'Runbook Failures'];

  constructor(private svc: ContainerKubernetesDashboardService,
    private fb: FormBuilder,
    private spinnerService: AppSpinnerService,
    private router: Router,
    private route: ActivatedRoute) { }

  ngOnInit(): void {
    this.filterForm = this.fb.group({ clusters: [[]], namespaces: [[]], timeRange: [K8S_DEFAULT_TIME_RANGE] });
    this.criteria = this.buildCriteria();
    this.recompute$.pipe(debounceTime(30), takeUntil(this.ngUnsubscribe)).subscribe(() => this.recomputeViews());
    this.recomputeViews();
    this.loadData();
  }

  ngOnDestroy(): void {
    this.reload$.next();
    this.reload$.complete();
    this.spinnerService.stop(this.filterLoaderName);
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  /* ------------------------------------------------------------------ data */

  /**
   * Loads the given datasets from the backend, scoped to the current cluster / namespace
   * filters. With no keys every dataset is reloaded (initial load and Refresh).
   */
  loadData(keys?: K8sDatasetKey[]): void {
    const full = !keys;
    // Datasets still in flight from a superseded load are cancelled below, so reload them too.
    const pending = K8S_DATASET_KEYS.filter(k => this.data.states[k] === 'loading');
    const toLoad = full ? K8S_DATASET_KEYS : K8S_DATASET_KEYS.filter(k => keys.includes(k) || pending.includes(k));
    if (!toLoad.length) {
      this.recomputeViews();
      return;
    }

    this.reload$.next();
    this.refreshing = true;
    if (full) {
      this.data = { rows: {}, states: {} };
      this.podNamespaces = {};
      this.spinnerService.start(this.filterLoaderName);
    }
    toLoad.forEach(key => {
      delete (this.data.rows as { [key: string]: unknown })[key];
      this.data.states[key] = 'loading';
    });
    this.recomputeViews();

    this.appliedCriteria = this.criteria;
    const scope = this.datasetScope();
    merge(...toLoad.map(key => this.svc.loadDataset(key, key === 'namespaces' ? null : scope)))
      .pipe(
        takeUntil(this.reload$),
        takeUntil(this.ngUnsubscribe),
        finalize(() => {
          this.refreshing = false;
          this.spinnerService.stop(this.filterLoaderName);
          this.refreshedText = this.svc.getRefreshedText();
        })
      )
      .subscribe((result: K8sDatasetResult) => {
        (this.data.rows as { [key: string]: K8sDatasetMap[keyof K8sDatasetMap] })[result.key] = result.rows;
        this.data.states[result.key] = result.error ? 'error' : 'loaded';
        if (result.key === 'clusters') {
          this.spinnerService.stop(this.filterLoaderName);
          this.updateClusterOptions();
        }
        if (result.key === 'pods') {
          this.collectPodNamespaces(result.rows as K8sDatasetMap['pods']);
        }
        if (result.key === 'clusters' || result.key === 'namespaces' || result.key === 'pods') {
          this.updateNamespaceOptions();
        }
        this.recompute$.next();
      });
  }

  /** Server-side scope for the current filters; null means "all" (no query parameter). */
  private datasetScope(): K8sDatasetScope {
    const c = this.criteria;
    return {
      clusters: c.allClusters ? null : c.clusters,
      namespaces: c.allNamespaces ? null : c.namespaces,
    };
  }

  private collectPodNamespaces(pods: K8sDatasetMap['pods']): void {
    (pods || []).forEach(pod => {
      const uuid = pod.account?.uuid;
      if (uuid && pod.namespace) {
        const list = this.podNamespaces[uuid] || (this.podNamespaces[uuid] = []);
        if (!list.includes(pod.namespace)) {
          list.push(pod.namespace);
        }
      }
    });
  }

  refresh(): void {
    if (!this.refreshing) {
      this.loadData();
    }
  }

  goBack(): void {
    goBackFromDefaultDashboard(this.router, this.route);
  }

  /* --------------------------------------------------------------- filters */

  onClustersClosed(): void {
    const selected: string[] = this.filterForm.get('clusters').value || [];
    if (!selected.length && this.clusterOptions.length) {
      this.filterForm.get('clusters').setValue(this.clusterOptions.map(o => o.value));
    }
    this.updateNamespaceOptions();
    this.applyFilters();
  }

  onNamespacesClosed(): void {
    const selected: string[] = this.filterForm.get('namespaces').value || [];
    if (!selected.length && this.namespaceOptions.length) {
      this.filterForm.get('namespaces').setValue(this.namespaceOptions.map(o => o.value));
    }
    this.allNamespacesSelected = (this.filterForm.get('namespaces').value || []).length === this.namespaceOptions.length;
    this.applyFilters();
  }

  onTimeRangeChange(): void {
    this.applyFilters();
  }

  setView(section: K8sToggleSection, view: K8sViewType): void {
    this.views[section] = view;
  }

  /** Rebuilds the criteria and re-queries the backend for every dataset the change affects. */
  private applyFilters(): void {
    const previous = this.appliedCriteria;
    this.criteria = this.buildCriteria();
    const keys = new Set<K8sDatasetKey>();
    if (this.clusterSignature(previous) !== this.clusterSignature(this.criteria)) {
      // Namespaces are always fetched for every cluster (they feed the namespace filter options).
      K8S_DATASET_KEYS.filter(k => k !== 'clusters' && k !== 'namespaces').forEach(k => keys.add(k));
    }
    if (this.namespaceSignature(previous) !== this.namespaceSignature(this.criteria)) {
      K8S_NAMESPACED_DATASETS.forEach(k => keys.add(k));
    }
    if (previous?.timeRange?.value !== this.criteria.timeRange.value) {
      K8S_TIME_SCOPED_DATASETS.forEach(k => keys.add(k));
    }
    if (keys.size) {
      this.loadData(Array.from(keys));
    } else {
      this.recomputeViews();
    }
  }

  private clusterSignature(c: K8sFilterCriteria): string {
    return !c || c.allClusters ? '*' : [...c.clusters].sort().join('|');
  }

  private namespaceSignature(c: K8sFilterCriteria): string {
    return !c || c.allNamespaces ? '*' : [...c.namespaces].sort().join('|');
  }

  private updateClusterOptions(): void {
    const clusters = [...(this.data.rows.clusters || [])].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    this.clusterColors = this.svc.clusterColors(clusters);
    this.clusterOptions = clusters.map(c => ({ value: c.uuid, name: c.name }));
    // Keep the user's selection across a Refresh; fall back to every cluster.
    const current: string[] = (this.filterForm.get('clusters').value || []).filter((uuid: string) => clusters.some(c => c.uuid === uuid));
    this.filterForm.get('clusters').setValue(current.length ? current : this.clusterOptions.map(o => o.value));
    this.criteria = this.buildCriteria();
  }

  /** Namespace options follow the selected clusters; the selection is pruned to what remains. */
  private updateNamespaceOptions(): void {
    const selectedClusters: string[] = this.filterForm.get('clusters').value || [];
    const allClusters = !this.clusterOptions.length || selectedClusters.length === this.clusterOptions.length;
    const names = this.svc.namespaceOptions(this.data, this.podNamespaces, allClusters ? null : selectedClusters);
    this.namespaceOptions = names.map(n => ({ value: n, name: n }));
    const current: string[] = this.filterForm.get('namespaces').value || [];
    const next = this.allNamespacesSelected ? names : current.filter(n => names.includes(n));
    this.allNamespacesSelected = this.allNamespacesSelected || !next.length;
    this.filterForm.get('namespaces').setValue(this.allNamespacesSelected ? names : next);
    this.criteria = this.buildCriteria();
  }

  private buildCriteria(): K8sFilterCriteria {
    const value = this.filterForm.getRawValue();
    const clusters: string[] = value.clusters || [];
    const namespaces: string[] = value.namespaces || [];
    return {
      clusters,
      allClusters: !this.clusterOptions.length || clusters.length === this.clusterOptions.length,
      namespaces,
      allNamespaces: this.allNamespacesSelected || !this.namespaceOptions.length || namespaces.length === this.namespaceOptions.length,
      timeRange: K8S_TIME_RANGE_OPTIONS.find(o => o.value === value.timeRange) || K8S_TIME_RANGE_OPTIONS[2],
    };
  }

  /* ------------------------------------------------------------------ views */

  private recomputeViews(): void {
    const c = this.criteria;
    this.scopeText = this.svc.scopeText(c, this.clusterOptions.length, this.namespaceOptions.length);
    this.executive = this.svc.buildExecutive(this.data, c, this.clusterColors);
    this.nodeView = this.svc.buildNodes(this.data, c, this.clusterColors);
    this.podView = this.svc.buildPods(this.data, c);
    this.workloadView = this.svc.buildWorkloads(this.data, c, this.clusterColors);
    this.quotaView = this.svc.buildQuotas(this.data, c);
    this.pvcView = this.svc.buildPvcs(this.data, c);
    this.imageView = this.svc.buildImages(this.data, c);
    this.eventView = this.svc.buildEvents(this.data, c);
    this.provisioningView = this.svc.buildProvisioning(this.data, c, this.clusterColors);
  }

  trackByUuid(_index: number, item: { uuid: string }): string {
    return item.uuid;
  }

  trackByLabel(_index: number, item: { label: string }): string {
    return item.label;
  }
}
