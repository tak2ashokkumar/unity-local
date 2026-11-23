import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { EMPTY, from, Subject, Subscription } from 'rxjs';
import { catchError, finalize, mergeMap, takeUntil } from 'rxjs/operators';
import { AppSpinnerService } from 'src/app/shared/app-spinner/app-spinner.service';
import { StorageType } from 'src/app/shared/app-storage/storage-type';
import { StorageService } from 'src/app/shared/app-storage/storage.service';
import { DeviceMapping } from 'src/app/shared/app-utility/app-utility.service';
import { AppNotificationService } from 'src/app/shared/app-notification/app-notification.service';
import { Notification } from 'src/app/shared/app-notification/notification.type';
import { PAGE_SIZES, SearchCriteria } from 'src/app/shared/table-functionality/search-criteria';
import { VergeioVmViewData, VmsListVergeioService } from './vms-list-vergeio.service';

@Component({
  selector: 'vms-list-vergeio',
  templateUrl: './vms-list-vergeio.component.html',
  styleUrls: ['./vms-list-vergeio.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [VmsListVergeioService]
})
export class VmsListVergeioComponent implements OnInit, OnDestroy {
  private readonly ngUnsubscribe = new Subject<void>();
  private pcId: string;
  currentCriteria: SearchCriteria;

  count: number;
  viewData: VergeioVmViewData[] = [];
  private vmSubscription: Subscription;
  private monitoringSubscription: Subscription;

  constructor(private router: Router,
    private route: ActivatedRoute,
    private svc: VmsListVergeioService,
    private spinner: AppSpinnerService,
    private storageService: StorageService,
    private notificationSvc: AppNotificationService,
    private cdr: ChangeDetectorRef) { }

  ngOnInit(): void {
    this.currentCriteria = { sortColumn: '', sortDirection: '', searchValue: '', pageNo: 1, pageSize: PAGE_SIZES.DEFAULT_PAGE_SIZE };
    this.route.parent.paramMap.pipe(takeUntil(this.ngUnsubscribe)).subscribe((params: ParamMap) => {
      this.pcId = params.get('pcId');
    });
    this.loadCriteria();
    this.getVMData();
  }

  ngOnDestroy(): void {
    this.spinner.stop('main');
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  onSearched(event: string) {
    this.currentCriteria.searchValue = event;
    this.currentCriteria.pageNo = 1;
    this.getVMData();
  }

  pageChange(pageNo: number) {
    this.spinner.start('main');
    this.currentCriteria.pageNo = pageNo;
    this.getVMData();
  }

  pageSizeChange(pageSize: number) {
    this.spinner.start('main');
    this.currentCriteria.pageSize = pageSize;
    this.currentCriteria.pageNo = 1;
    this.getVMData();
  }

  refreshData(pageNo: number) {
    this.spinner.start('main');
    this.currentCriteria.pageNo = pageNo;
    this.getVMData();
  }

  getVMData() {
    this.vmSubscription?.unsubscribe();
    this.monitoringSubscription?.unsubscribe();
    if (!this.pcId) {
      this.viewData = [];
      this.spinner.stop('main');
      return;
    }
    this.spinner.start('main');
    this.vmSubscription = this.svc.getVMs(this.pcId, this.currentCriteria).pipe(takeUntil(this.ngUnsubscribe), finalize(() => {
      this.spinner.stop('main');
      this.cdr.markForCheck();
    })).subscribe(res => {
      this.count = res.count;
      this.viewData = this.svc.convertToViewData(res.results);
      this.getDeviceData();
    }, () => {
      this.viewData = [];
      this.count = 0;
      this.notificationSvc.error(new Notification('Failed to load VergeIO virtual machines.'));
    });
  }

  getDeviceData() {
    this.monitoringSubscription = from(this.viewData).pipe(
      mergeMap(view => this.svc.getDeviceData(view).pipe(catchError(() => {
        this.notificationSvc.error(new Notification(`Failed to load monitoring data for ${view.name}.`));
        return EMPTY;
      })), 4),
      takeUntil(this.ngUnsubscribe)
    ).subscribe(() => this.cdr.markForCheck());
  }

  loadCriteria() {
    const filter = this.storageService.getByKey('criteria', StorageType.SESSIONSTORAGE) as VergeioVmCriteria;
    if (filter?.deviceType === DeviceMapping.VERGEIO_VIRTUAL_MACHINE && filter.pcId === this.pcId) {
      this.currentCriteria = { ...this.currentCriteria, ...filter.criteria };
      this.storageService.removeByKey('criteria', StorageType.SESSIONSTORAGE);
    }
  }

  saveCriteria() {
    this.storageService.put('criteria', { criteria: this.currentCriteria, deviceType: DeviceMapping.VERGEIO_VIRTUAL_MACHINE, pcId: this.pcId }, StorageType.SESSIONSTORAGE);
  }

  goToDetails(view: VergeioVmViewData) {
    this.saveCriteria();
    this.storageService.put('device', { name: view.name, deviceType: DeviceMapping.VERGEIO_VIRTUAL_MACHINE, configured: view.monitoring?.configured }, StorageType.SESSIONSTORAGE);
    this.router.navigate([view.uuid, 'zbx', 'details'], { relativeTo: this.route });
  }

  goToStats(view: VergeioVmViewData) {
    this.saveCriteria();
    this.storageService.put('device', { name: view.name, deviceType: DeviceMapping.VERGEIO_VIRTUAL_MACHINE, configured: view.monitoring?.configured }, StorageType.SESSIONSTORAGE);
    if (view.monitoring?.configured && view.monitoring?.enabled) {
      this.router.navigate([view.uuid, 'zbx', 'monitoring-graphs'], { relativeTo: this.route });
    } else {
      this.router.navigate([view.uuid, 'zbx', 'configure'], { relativeTo: this.route });
    }
  }

  trackByUuid(index: number, view: VergeioVmViewData): string {
    return view.uuid;
  }

  goBack() {
    this.router.navigate(['../'], { relativeTo: this.route });
  }
}

export interface VergeioVmCriteria {
  criteria: SearchCriteria;
  deviceType: DeviceMapping;
  pcId: string;
}
