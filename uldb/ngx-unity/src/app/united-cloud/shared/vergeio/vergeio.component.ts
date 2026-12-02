import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';
import { AppSpinnerService } from 'src/app/shared/app-spinner/app-spinner.service';
import { AppUtilityService, DeviceMapping, FaIconMapping, PlatFormMapping } from 'src/app/shared/app-utility/app-utility.service';
import { PcCrudService } from 'src/app/app-shared-crud/pc-crud/pc-crud.service';
import { StorageService, StorageType } from 'src/app/shared/app-storage/storage.service';
import { SUMMARY_TICKET_METADATA, TICKET_SUBJECT } from 'src/app/shared/create-ticket.const';
import { SharedCreateTicketService } from 'src/app/shared/shared-create-ticket/shared-create-ticket.service';
import { AppNotificationService } from 'src/app/shared/app-notification/app-notification.service';
import { Notification } from 'src/app/shared/app-notification/notification.type';
import { AppLevelService } from 'src/app/app-level.service';
import { RemoteAccessService } from 'src/app/shared/remote-access/remote-access.service';
import { UsageStatsPercent } from '../entities/usage-data.type';
import { VergeioAccountSummary, VergeioAlertsSummary, VergeioComponentSummary, VergeioIconViewData, VergeioService, VergeioUsageViewData, VergeioWidgetData } from './vergeio.service';

@Component({
  selector: 'vergeio',
  templateUrl: './vergeio.component.html',
  styleUrls: ['./vergeio.component.scss'],
  providers: [VergeioService]
})
export class VergeioComponent implements OnInit, OnDestroy {
  private ngUnsubscribe = new Subject<void>();
  pcId: string;

  account: VergeioAccountSummary;
  view: VergeioIconViewData;
  summary: VergeioComponentSummary;
  alertSummary: VergeioAlertsSummary;
  iconMapping = FaIconMapping;

  showStastics: boolean = true;
  usageData: VergeioUsageViewData = null;
  statsPercent: UsageStatsPercent = { vcpuPercent: 0, ramPercent: 0, storageDiskPercent: 0 };
  remoteWebLaunching: boolean = false;

  constructor(private svc: VergeioService,
    private route: ActivatedRoute,
    private router: Router,
    private spinnerService: AppSpinnerService,
    private utilService: AppUtilityService,
    private crudSvc: PcCrudService,
    private storageSvc: StorageService,
    private ticketSvc: SharedCreateTicketService,
    private notification: AppNotificationService,
    private appService: AppLevelService,
    private remoteAccess: RemoteAccessService) { }

  ngOnInit(): void {
    this.route.parent.paramMap.pipe(takeUntil(this.ngUnsubscribe)).subscribe((params: ParamMap) => {
      this.pcId = params.get('pcId');
    });
    this.getData();
  }

  ngOnDestroy(): void {
    this.spinnerService.stop('main');
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  refreshData() {
    this.getData();
  }

  getData() {
    this.spinnerService.start('main');
    this.svc.getAccount(this.pcId).pipe(takeUntil(this.ngUnsubscribe)).subscribe(res => {
      this.account = res;
      this.view = this.svc.getActionIconViewData(res);
    }, () => { });
    this.svc.getComponentSummary(this.pcId).pipe(takeUntil(this.ngUnsubscribe)).subscribe(res => {
      this.summary = res;
      this.spinnerService.stop('main');
    }, () => {
      this.spinnerService.stop('main');
    });
    this.getUsageData();
  }

  getUsageData() {
    this.alertSummary = null;
    this.svc.getUsageData(this.pcId).pipe(takeUntil(this.ngUnsubscribe)).subscribe((data: VergeioWidgetData) => {
      this.usageData = this.svc.convertToUsageViewData(data);
      this.alertSummary = data.alerts;
      this.showStastics = true;
      this.statsPercent = this.utilService.getStatsPercent(data);
    }, (err: HttpErrorResponse) => {
      this.showStastics = false;
    });
  }

  get totalResources(): number {
    return this.account?.total_resources || 0;
  }

  getProgressClass(value: number): string {
    return value < 65 ? 'bg-success' : value >= 65 && value < 85 ? 'bg-warning' : 'bg-danger';
  }

  goTo(url: string) {
    this.router.navigate(['../', url], { relativeTo: this.route });
  }

  editPrivateCloud() {
    this.router.navigate(['setup/integration/vergeio', this.pcId, 'edit']);
  }

  deletePrivateCloud() {
    this.crudSvc.delete(this.pcId, 'vergeio');
  }

  goToStats(view: VergeioIconViewData) {
    this.storageSvc.put('device', { name: view.name, deviceType: DeviceMapping.VERGEIO_ACCOUNT, configured: view.monitoring?.configured }, StorageType.SESSIONSTORAGE);
    if (view.monitoring?.configured && view.monitoring?.enabled) {
      this.router.navigate(['vergeio', 'zbx', 'monitoring-graphs'], { relativeTo: this.route });
    } else {
      this.router.navigate(['vergeio', 'zbx', 'configure'], { relativeTo: this.route });
    }
  }

  webAccessNewTab(view: VergeioIconViewData) {
    if (!view?.isNewTabEnabled || this.remoteWebLaunching) {
      return;
    }
    const resourceId = view.remoteWebAccess?.resource_id || view.vmId;
    if (!resourceId) {
      this.notification.error(new Notification('Unable to open VergeIO web console. Resource identifier is missing.'));
      return;
    }
    const viewerWindow = this.openIsolatedViewerTab();
    if (!viewerWindow) {
      this.notification.error(new Notification('Popup blocked. Allow popups for UnityOne and try opening the web console again.'));
      return;
    }

    this.remoteWebLaunching = true;
    const resourceType = view.remoteWebAccess?.resource_type || 'vergeio';
    this.remoteAccess.createWebLaunch(resourceId, resourceType)
      .pipe(
        takeUntil(this.ngUnsubscribe),
        finalize(() => this.remoteWebLaunching = false)
      )
      .subscribe(launch => {
        if (!launch.viewerUrl) {
          viewerWindow.close();
          this.notification.error(new Notification('Remote web viewer URL was not returned by UnityOne.'));
          return;
        }
        this.appService.updateActivityLog(view.deviceType, view.vmId);
        viewerWindow.location.replace(launch.viewerUrl);
      }, err => {
        viewerWindow.close();
        this.notification.error(new Notification(this.remoteWebErrorMessage(err)));
      });
  }

  private openIsolatedViewerTab(): Window | null {
    const viewerWindow = window.open('about:blank', '_blank');
    if (viewerWindow) {
      viewerWindow.opener = null;
      try {
        viewerWindow.document.title = 'Opening UnityOne Remote Web Viewer';
        viewerWindow.document.body.innerHTML = '<div style="font-family:Arial,sans-serif;padding:24px;">Opening UnityOne Remote Web Viewer...</div>';
      } catch (e) { }
    }
    return viewerWindow;
  }

  private remoteWebErrorMessage(err: any): string {
    return err?.error?.error || err?.error?.detail || err?.message || 'Unable to create remote web session. Please try again or contact support.';
  }

  createTicket() {
    this.ticketSvc.createTicket({
      subject: TICKET_SUBJECT(PlatFormMapping.VERGEIO, this.account?.name),
      metadata: SUMMARY_TICKET_METADATA(PlatFormMapping.VERGEIO, this.account?.name)
    });
  }
}
