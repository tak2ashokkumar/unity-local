import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { K8sKpi } from '../container-kubernetes-dashboard.type';

/** Centered KPI row with dividers, matching the storage dashboard summary strip. */
@Component({
  selector: 'k8s-kpi-strip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="d-flex flex-wrap justify-content-center align-items-center py-2">
      <div class="kpi d-flex flex-column text-center px-4" *ngFor="let kpi of kpis; let last = last; trackBy: trackByLabel"
        [class.summary-divider]="!last">
        <div class="text-muted font-sm font-500 pb-2">
          {{ kpi.label }}
          <i *ngIf="kpi.tip" class="fas fa-info-circle info-tip" [tooltip]="kpi.tip" container="body"></i>
        </div>
        <div class="stat-val-big" [ngClass]="kpi.valueClass">{{ kpi.value }}</div>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .kpi { margin: 6px 0; }
    .summary-divider { border-right: 2px solid #d8dee8; }
    .stat-val-big { font-size: 20px; font-weight: 700; line-height: 1.1; }
    .info-tip { color: #94a3b8; font-size: 10px; margin-left: 3px; cursor: pointer; }
  `]
})
export class K8sKpiStripComponent {
  @Input() kpis: K8sKpi[] = [];

  trackByLabel(_index: number, kpi: K8sKpi): string {
    return kpi.label;
  }
}
