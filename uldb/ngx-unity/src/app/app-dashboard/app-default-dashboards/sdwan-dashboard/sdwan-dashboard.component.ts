import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { EChartsOption } from 'echarts';
import { Subject } from 'rxjs';
import { switchMap, takeUntil } from 'rxjs/operators';
import { goBackFromDefaultDashboard } from '../app-default-dashboards.service';
import { remediationDonut, SDWAN_CHART_EXTENSIONS } from './sdwan-dashboard-charts';
import {
  SDWAN_ALL, SDWAN_DEFAULT_RANGE, SDWAN_MANUFACTURER_OPTIONS, SDWAN_MODEL_OPTIONS, SDWAN_RANGE_OPTIONS, SDWAN_TYPE_OPTIONS
} from './sdwan-dashboard.const';
import { SdwanDashboardService, SdwanDashboardView, SdwanLiveResult } from './sdwan-dashboard.service';
import { SdwanExecKpi, SdwanFilters, SdwanRemediationAction, SdwanSectionView } from './sdwan-dashboard.type';

interface RemediationView {
  successPct: string;
  failedPct: string;
  total: number;
  failed: number;
  running: number;
  /** Mean duration of successful runs (one decimal); null when unknown. */
  avgMinutes: string | null;
  chart: EChartsOption;
  actions: (SdwanRemediationAction & { width: number })[];
}

@Component({
  selector: 'sdwan-dashboard',
  templateUrl: './sdwan-dashboard.component.html',
  styleUrls: ['./sdwan-dashboard.component.scss'],
  providers: [SdwanDashboardService]
})
export class SdwanDashboardComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  private load$ = new Subject<void>();

  readonly manufacturerOptions = SDWAN_MANUFACTURER_OPTIONS;
  readonly typeOptions = SDWAN_TYPE_OPTIONS;
  readonly modelOptions = SDWAN_MODEL_OPTIONS;
  readonly rangeOptions = SDWAN_RANGE_OPTIONS;
  readonly chartExtensions = SDWAN_CHART_EXTENSIONS;

  filters: SdwanFilters = { manufacturer: SDWAN_ALL, type: SDWAN_ALL, model: SDWAN_ALL, range: SDWAN_DEFAULT_RANGE };
  view: SdwanDashboardView;
  remediation: RemediationView;
  refreshedText = '';
  scopeText = '';
  refreshing = false;

  private live: SdwanLiveResult | null = null;
  private now = Date.now();
  private remediationChartInstance: { dispose: () => void; isDisposed: () => boolean } | null = null;

  constructor(private svc: SdwanDashboardService, private router: Router, private route: ActivatedRoute) { }

  ngOnInit(): void {
    this.load$.pipe(
      switchMap(() => {
        this.now = Date.now();
        this.rebuild();
        return this.svc.loadLiveDevices(this.now);
      }),
      takeUntil(this.destroy$)
    ).subscribe(result => {
      this.live = result;
      this.refreshing = false;
      this.refreshedText = formatRefreshed(this.now);
      this.rebuild();
    });
    this.load$.next();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    if (this.remediationChartInstance && !this.remediationChartInstance.isDisposed()) {
      this.remediationChartInstance.dispose();
    }
  }

  onFilterChange(): void {
    this.rebuild();
  }

  /** Reloads the device inventories; the current data stays on screen until the reload lands. */
  refresh(): void {
    if (this.refreshing) {
      return;
    }
    this.refreshing = true;
    this.load$.next();
  }

  goBack(): void {
    goBackFromDefaultDashboard(this.router, this.route);
  }

  /** The donut is re-created when the remediation card leaves its empty state; dispose the previous instance. */
  onRemediationChartInit(instance: any): void {
    if (this.remediationChartInstance && this.remediationChartInstance !== instance && !this.remediationChartInstance.isDisposed()) {
      this.remediationChartInstance.dispose();
    }
    this.remediationChartInstance = instance;
  }

  trackBySection(_i: number, section: SdwanSectionView): string {
    return section.def.id;
  }

  trackByLabel(_i: number, kpi: SdwanExecKpi): string {
    return kpi.label;
  }

  pillTone(status: string): string {
    return status === 'Healthy' ? 'ok' : status === 'Warning' ? 'warn' : status === 'Critical' ? 'crit' : 'mute';
  }

  private rebuild(): void {
    this.view = this.svc.buildView(this.filters, this.live, this.now);
    this.scopeText = this.describeScope();
    this.remediation = this.remediationView();
  }

  private describeScope(): string {
    const f = this.filters;
    const vendor = f.manufacturer === SDWAN_ALL ? 'All providers' : f.manufacturer;
    const type = f.type === SDWAN_ALL ? 'All device types' : `${f.type} devices`;
    const model = f.model === SDWAN_ALL ? 'All models' : f.model;
    return `${vendor} · ${type} · ${model}`;
  }

  private remediationView(): RemediationView {
    const r = this.view.remediation.data;
    const finished = r.successful + r.failed;
    const max = Math.max(...r.actions.map(a => a.count), 1);
    return {
      successPct: finished ? (r.successful / finished * 100).toFixed(1) + '%' : 'N/A',
      failedPct: finished ? (r.failed / finished * 100).toFixed(1) + '%' : 'N/A',
      total: finished + r.running,
      failed: r.failed,
      running: r.running,
      avgMinutes: r.avgMinutes === null ? null : r.avgMinutes.toFixed(1),
      chart: remediationDonut(r.successful, r.failed),
      actions: r.actions.map(a => ({ ...a, width: Math.round(a.count / max * 1000) / 10 }))
    };
  }
}

/** "Today 10:00 IST" (time zone abbreviation as the browser reports it). */
function formatRefreshed(ms: number): string {
  const time = new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false, timeZoneName: 'short' });
  return `Today ${time}`;
}
