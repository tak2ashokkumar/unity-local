import { ChangeDetectionStrategy, Component, Input, OnDestroy } from '@angular/core';
import { SDWAN_CHART_EXTENSIONS } from '../sdwan-dashboard-charts';
import { SdwanChart } from '../sdwan-dashboard.type';

/**
 * Chart card (mockup .mx-chart-card): heading with info tooltip, then the chart or the reason it
 * cannot be drawn. Disposes its ECharts instance on destroy (the echarts directive does not).
 */
@Component({
  selector: 'sdwan-chart-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-chart-card">
      <div class="mx-chart-head">
        <span>{{ title }}</span>
        <i *ngIf="tip" class="fas fa-info-circle mx-info" [tooltip]="tip" container="body" tabindex="0"
          [attr.aria-label]="tip"></i>
      </div>
      <div class="mx-chart-body">
        <div *ngIf="chart?.options; else emptyState" echarts [options]="chart.options" [extentions]="extensions"
          class="mx-chart" [class.tall]="tall" (chartInit)="onChartInit($event)"></div>
        <ng-template #emptyState>
          <div class="mx-chart chart-state" [class.tall]="tall">
            <span><i class="fas fa-ban mr-1"></i>{{ chart?.unavailable || 'No data available.' }}</span>
          </div>
        </ng-template>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; min-width: 0; }
    .mx-chart-card {
      border: 1px solid #c8ced3; border-radius: 6px; background: #fff; overflow: hidden;
      display: flex; flex-direction: column; height: 100%; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
    }
    .mx-chart-head {
      background-color: #f8f9fa; padding: 0.55rem 0.85rem; font-size: 12px; font-weight: 600; color: #475569;
      border-bottom: 1px solid #c8ced3; display: flex; align-items: center; justify-content: space-between; gap: 6px;
    }
    .mx-info { color: #a0aec0; font-size: 12px; cursor: pointer; }
    .mx-info:hover, .mx-info:focus-visible { color: #378AD8; }
    .mx-chart-body { padding: 0.35rem; flex: 1 1 auto; }
    .mx-chart { height: 185px; width: 100%; }
    .mx-chart.tall { height: 230px; }
    .chart-state {
      display: flex; align-items: center; justify-content: center; text-align: center;
      padding: 0 16px; font-size: 12px; color: #8892a2;
    }
  `]
})
export class SdwanChartCardComponent implements OnDestroy {
  @Input() title: string;
  @Input() tip: string;
  @Input() chart: SdwanChart;
  @Input() tall = false;

  readonly extensions = SDWAN_CHART_EXTENSIONS;
  private instance: { dispose: () => void; isDisposed: () => boolean } | null = null;

  onChartInit(instance: any): void {
    this.disposeChart();
    this.instance = instance;
  }

  ngOnDestroy(): void {
    this.disposeChart();
  }

  private disposeChart(): void {
    if (this.instance && !this.instance.isDisposed()) {
      this.instance.dispose();
    }
    this.instance = null;
  }
}
