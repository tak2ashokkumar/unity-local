import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { K8sChartWidget, K8sLegendItem } from '../container-kubernetes-dashboard.type';

/**
 * Chart widget card: heading with info tooltip, then exactly one of
 * chart / loading / error / not-collected / no-data.
 */
@Component({
  selector: 'k8s-chart-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card border mb-0 h-100 chart-card">
      <div class="card-header bg-light py-2 h6 text-center mb-0">
        {{ title }}
        <i *ngIf="tip" class="fas fa-info-circle info-tip" [tooltip]="tip" container="body"></i>
      </div>
      <div class="card-body p-1 d-flex flex-column">
        <div *ngIf="widget?.chart; else emptyState" echarts [options]="widget.chart.options"
          [extentions]="widget.chart.extensions" class="chart" [style.height.px]="height"></div>
        <ng-template #emptyState>
          <div class="state d-flex align-items-center justify-content-center text-center text-muted px-3"
            [style.height.px]="height">
            <span *ngIf="widget?.loading"><i class="fas fa-circle-notch fa-spin mr-1"></i>Loading...</span>
            <span *ngIf="!widget?.loading && widget?.error" class="text-danger">
              <i class="fas fa-exclamation-circle mr-1"></i>Unable to load data.</span>
            <span *ngIf="!widget?.loading && !widget?.error && widget?.unavailable">
              <i class="fas fa-ban mr-1"></i>{{ widget.unavailable }}</span>
            <span *ngIf="!widget?.loading && !widget?.error && !widget?.unavailable">No data available.</span>
          </div>
        </ng-template>
      </div>
      <div class="legend-line" *ngIf="legend?.length && widget?.chart">
        <span class="lg" *ngFor="let item of legend"><span class="dot" [style.background]="item.color"></span>{{ item.label }}</span>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .chart { width: 100%; }
    .state { font-size: 12px; }
    .info-tip { color: #94a3b8; font-size: 10px; margin-left: 4px; cursor: pointer; }
    .legend-line {
      display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 14px;
      padding: 6px 10px; font-size: 11px; color: #475569;
      background: #f8fafc; border-top: 1px solid #dee2e6;
    }
    .legend-line .lg { display: inline-flex; align-items: center; }
    .legend-line .dot { width: 9px; height: 9px; border-radius: 2px; margin-right: 5px; }
  `]
})
export class K8sChartCardComponent {
  @Input() title: string;
  @Input() tip: string;
  @Input() widget: K8sChartWidget;
  @Input() legend: K8sLegendItem[];
  @Input() height = 220;
}
