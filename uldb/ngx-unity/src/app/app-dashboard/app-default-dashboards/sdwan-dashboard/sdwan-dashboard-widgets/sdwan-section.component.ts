import {
  AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, Input, NgZone, OnChanges, OnDestroy,
  SimpleChanges
} from '@angular/core';
import { SDWAN_CHARTS_PER_ROW, SDWAN_LEGEND, SDWAN_LEGEND_NOTE } from '../sdwan-dashboard.const';
import { SdwanChartCell, SdwanChartRow, SdwanSectionView, SdwanStat, SdwanViewType } from '../sdwan-dashboard.type';

/**
 * One monitoring section: heading with Table / Chart toggle (Chart by default), KPI strip, and either
 * the chart grid or the table. Charts are built and rendered only once the section nears the
 * viewport, and only while Chart View is active; switching views destroys the hidden one so charts
 * never initialise at zero size.
 */
@Component({
  selector: 'sdwan-section',
  templateUrl: './sdwan-section.component.html',
  styleUrls: ['./sdwan-section.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SdwanSectionComponent implements OnChanges, AfterViewInit, OnDestroy {
  @Input() view: SdwanSectionView;

  readonly legend = SDWAN_LEGEND;
  readonly legendNote = SDWAN_LEGEND_NOTE;

  mode: SdwanViewType = 'chart';
  visible = false;
  chartRows: SdwanChartRow[] = [];

  private observer: IntersectionObserver | null = null;
  private chartsStale = true;

  constructor(private host: ElementRef<HTMLElement>, private zone: NgZone, private cdr: ChangeDetectorRef) { }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.view) {
      this.chartsStale = true;
      this.buildChartsIfShown();
    }
  }

  ngAfterViewInit(): void {
    if (typeof IntersectionObserver === 'undefined') {
      this.reveal();
      return;
    }
    this.zone.runOutsideAngular(() => {
      this.observer = new IntersectionObserver(entries => {
        if (entries.some(e => e.isIntersecting)) {
          this.observer.disconnect();
          this.observer = null;
          this.zone.run(() => this.reveal());
        }
      }, { rootMargin: '200px' });
      this.observer.observe(this.host.nativeElement);
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  setMode(mode: SdwanViewType): void {
    if (mode !== this.mode) {
      this.mode = mode;
      this.buildChartsIfShown();
    }
  }

  trackByLabel(_i: number, stat: SdwanStat): string {
    return stat.label;
  }

  trackByTitle(_i: number, cell: SdwanChartCell): string {
    return cell.def.title;
  }

  private reveal(): void {
    this.visible = true;
    this.buildChartsIfShown();
    this.cdr.markForCheck();
  }

  private buildChartsIfShown(): void {
    if (!this.visible || this.mode !== 'chart' || !this.chartsStale || !this.view) {
      return;
    }
    this.chartsStale = false;
    const rows = this.view.rows;
    const cells: SdwanChartCell[] = this.view.def.charts.map(def => {
      if (!rows.length) {
        return { def, chart: { options: null, unavailable: 'No records match the selected filters.' } };
      }
      try {
        return { def, chart: def.build(rows) };
      } catch (e) {
        return { def, chart: { options: null, unavailable: 'Chart unavailable.' } };
      }
    });
    this.chartRows = layoutRows(cells);
  }
}

/**
 * Mockup chart grid: up to four charts per row; a `full` chart closes the current row
 * (which keeps the four-column grid) and takes a row of its own.
 */
export function layoutRows(cells: SdwanChartCell[]): SdwanChartRow[] {
  const rows: SdwanChartRow[] = [];
  let current: SdwanChartCell[] = [];
  cells.forEach(c => {
    if (c.def.full) {
      if (current.length) {
        rows.push({ cols: SDWAN_CHARTS_PER_ROW, items: current });
        current = [];
      }
      rows.push({ cols: 1, items: [c] });
    } else {
      current.push(c);
      if (current.length === SDWAN_CHARTS_PER_ROW) {
        rows.push({ cols: SDWAN_CHARTS_PER_ROW, items: current });
        current = [];
      }
    }
  });
  if (current.length) {
    rows.push({ cols: current.length, items: current });
  }
  return rows;
}
