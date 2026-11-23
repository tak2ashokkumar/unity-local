import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { K8sViewType } from '../container-kubernetes-dashboard.type';

/** Section heading, optional Table/Chart toggle, and the section card body. */
@Component({
  selector: 'k8s-dashboard-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="d-flex flex-wrap align-items-center justify-content-between pt-4 pb-2">
      <div class="h5 mb-0">{{ title }}</div>
      <span class="section-note" *ngIf="note">{{ note }}</span>
      <div class="btn-group btn-group-sm" role="group" *ngIf="toggle" [attr.aria-label]="title + ' view'">
        <button type="button" class="btn btn-sm px-2 font-lg" [attr.aria-pressed]="view === 'table'"
          [ngClass]="view === 'table' ? 'btn-primary' : 'text-muted btn-outline-secondary'"
          (click)="setView('table')">Table View</button>
        <button type="button" class="btn btn-sm px-2 font-lg" [attr.aria-pressed]="view === 'chart'"
          [ngClass]="view === 'chart' ? 'btn-primary' : 'text-muted btn-outline-secondary'"
          (click)="setView('chart')">Chart View</button>
      </div>
    </div>
    <div class="card mb-0">
      <div class="card-body">
        <ng-content></ng-content>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .section-note { font-size: 11px; font-style: italic; color: #8892a2; }
  `]
})
export class K8sDashboardSectionComponent {
  @Input() title: string;
  @Input() note: string;
  @Input() toggle = false;
  @Input() view: K8sViewType = 'chart';
  @Output() viewChange = new EventEmitter<K8sViewType>();

  setView(view: K8sViewType): void {
    if (view !== this.view) {
      this.viewChange.emit(view);
    }
  }
}
