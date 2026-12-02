import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Subject, Subscription } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';
import { AppNotificationService } from 'src/app/shared/app-notification/app-notification.service';
import { Notification } from 'src/app/shared/app-notification/notification.type';
import { AppSpinnerService } from 'src/app/shared/app-spinner/app-spinner.service';
import { PAGE_SIZES, SearchCriteria } from 'src/app/shared/table-functionality/search-criteria';
import { OrchestrationTargetGroup } from './orchestration-target-groups.type';
import { OrchestrationTargetGroupsService } from './orchestration-target-groups.service';

@Component({
  selector: 'orchestration-target-groups',
  templateUrl: './orchestration-target-groups.component.html',
  styleUrls: ['./orchestration-target-groups.component.scss'],
  providers: [OrchestrationTargetGroupsService]
})
export class OrchestrationTargetGroupsComponent implements OnInit, OnDestroy {
  private ngUnsubscribe = new Subject<void>();
  private listRequest?: Subscription;
  currentCriteria: SearchCriteria = {
    searchValue: '', pageNo: 1, pageSize: PAGE_SIZES.DEFAULT_PAGE_SIZE, params: [{}]
  };
  count = 0;
  targetGroups: OrchestrationTargetGroup[] = [];
  selectedTargetGroup: OrchestrationTargetGroup;

  @ViewChild('confirmDelete') confirmDelete: ElementRef;
  confirmDeleteModalRef: BsModalRef;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private service: OrchestrationTargetGroupsService,
    private spinner: AppSpinnerService,
    private notification: AppNotificationService,
    private modalService: BsModalService
  ) { }

  ngOnInit(): void {
    this.loadTargetGroups();
  }

  ngOnDestroy(): void {
    this.confirmDeleteModalRef?.hide();
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  loadTargetGroups(): void {
    this.spinner.start('main');
    this.listRequest?.unsubscribe();
    this.listRequest = this.service.getTargetGroups(this.currentCriteria)
      .pipe(
        takeUntil(this.ngUnsubscribe),
        finalize(() => this.spinner.stop('main'))
      )
      .subscribe(response => {
        this.count = response.count;
        this.targetGroups = response.results;
      }, () => {
        this.notification.error(new Notification('Failed to get inventory groups. Please try again.'));
      });
  }

  onSearched(searchValue: string): void {
    this.currentCriteria.searchValue = searchValue;
    this.currentCriteria.pageNo = 1;
    this.loadTargetGroups();
  }

  pageChange(pageNo: number): void {
    if (this.currentCriteria.pageNo === pageNo) return;
    this.currentCriteria.pageNo = pageNo;
    this.loadTargetGroups();
  }

  pageSizeChange(pageSize: number): void {
    this.currentCriteria.pageSize = pageSize;
    this.currentCriteria.pageNo = 1;
    this.loadTargetGroups();
  }

  addTargetGroup(): void {
    this.router.navigate(['add'], { relativeTo: this.route });
  }

  editTargetGroup(group: OrchestrationTargetGroup): void {
    this.router.navigate([group.uuid, 'edit'], { relativeTo: this.route });
  }

  requestDelete(group: OrchestrationTargetGroup): void {
    this.selectedTargetGroup = group;
    this.confirmDeleteModalRef = this.modalService.show(this.confirmDelete, {
      keyboard: true, ignoreBackdropClick: true
    });
  }

  toggleTargetGroup(group: OrchestrationTargetGroup, enabled: boolean): void {
    const previousStatus = group.is_active;
    if (!group.uuid || group.status_in_progress || enabled === previousStatus) {
      return;
    }

    group.status_in_progress = true;
    this.service.toggleTargetGroup(group.uuid)
      .pipe(
        takeUntil(this.ngUnsubscribe),
        finalize(() => group.status_in_progress = false)
      )
      .subscribe(response => {
        group.is_active = typeof response?.is_active === 'boolean' ? response.is_active : !previousStatus;
        this.notification.success(new Notification(
          `Inventory group ${group.is_active ? 'enabled' : 'disabled'} successfully.`
        ));
      }, (error: HttpErrorResponse) => {
        this.notification.error(new Notification(
          error.error?.detail || 'Failed to update inventory group status.'
        ));
      });
  }

  deleteTargetGroup(): void {
    const deletedUuid = this.selectedTargetGroup.uuid;
    this.confirmDeleteModalRef.hide();
    this.spinner.start('main');
    this.service.deleteTargetGroup(deletedUuid)
      .pipe(
        takeUntil(this.ngUnsubscribe),
        finalize(() => this.spinner.stop('main'))
      )
      .subscribe(() => {
        if (this.targetGroups.length === 1 && this.targetGroups[0].uuid === deletedUuid &&
          this.currentCriteria.pageNo > 1) {
          this.currentCriteria.pageNo--;
        }
        this.notification.success(new Notification('Target group deleted successfully.'));
        this.loadTargetGroups();
      }, (error: HttpErrorResponse) => {
        this.notification.error(new Notification(error.error?.detail || 'Failed to delete inventory group.'));
      });
  }
}
