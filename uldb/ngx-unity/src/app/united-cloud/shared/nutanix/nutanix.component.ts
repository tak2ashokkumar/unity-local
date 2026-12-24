import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router, ParamMap } from '@angular/router';
import { Subject } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';
import { AppLevelService } from 'src/app/app-level.service';
import { PrivateCloudType } from 'src/app/shared/SharedEntityTypes/private-cloud.type';
import { AppNotificationService } from 'src/app/shared/app-notification/app-notification.service';
import { Notification } from 'src/app/shared/app-notification/notification.type';
import { AppSpinnerService } from 'src/app/shared/app-spinner/app-spinner.service';
import { StorageType } from 'src/app/shared/app-storage/storage-type';
import { StorageService } from 'src/app/shared/app-storage/storage.service';
import { FaIconMapping, PlatFormMapping, AppUtilityService, DeviceMapping } from 'src/app/shared/app-utility/app-utility.service';
import { TICKET_SUBJECT, SUMMARY_TICKET_METADATA } from 'src/app/shared/create-ticket.const';
import { PcCrudService } from 'src/app/app-shared-crud/pc-crud/pc-crud.service';
import { RemoteAccessService } from 'src/app/shared/remote-access/remote-access.service';
import { SharedCreateTicketService } from 'src/app/shared/shared-create-ticket/shared-create-ticket.service';
import { environment } from 'src/environments/environment';
import { NutanixDataStore } from '../entities/nutanix.type';
import { UsageStatsPercent, UsageData } from '../entities/usage-data.type';
import { NutanixService, IconViewData, SummaryUsageViewData, SummaryViewData } from './nutanix.service';

@Component({
  selector: 'nutanix',
  templateUrl: './nutanix.component.html',
  styleUrls: ['./nutanix.component.scss'],
  providers: [NutanixService]
})
export class NutanixComponent implements OnInit, OnDestroy {
  private ngUnsubscribe = new Subject();
  pcId: string;
  view: IconViewData;
  
  privateCloud: PrivateCloudType;
  platformType: PlatFormMapping;
  iconMapping = FaIconMapping;
  nutanixImg: string = `${environment.assetsUrl}external-brand/logos/nutanix.svg`;

  vmsCount: number = 0;
  usageData: SummaryUsageViewData = null;
  showStastics: boolean = true;
  summaryData: SummaryViewData;
  statsPercent: UsageStatsPercent = { vcpuPercent: 0, ramPercent: 0, storageDiskPercent: 0 };
  isNutanix: boolean = false;
  nutanixDatastores: NutanixDataStore[] = [];
  remoteWebLaunching: boolean = false;

  constructor(private svc: NutanixService,
    private crudSvc: PcCrudService,
    private route: ActivatedRoute,
    private router: Router,
    private utilSvc: AppUtilityService,
    private spinnerService: AppSpinnerService,
    private storageSvc: StorageService,
    private ticketSvc: SharedCreateTicketService,
    private notificationSvc: AppNotificationService,
    private appSvc: AppLevelService,
    private remoteAccessSvc: RemoteAccessService) {
    this.route.parent.paramMap.pipe(takeUntil(this.ngUnsubscribe)).subscribe((params: ParamMap) => {
      this.pcId = params.get('pcId');
    });
  }

  ngOnInit() {
    this.getPrivateCloud();
  }

  ngOnDestroy() {
    this.spinnerService.stop('main');
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  refreshData() {
    this.getPrivateCloud();
  }

  getPrivateCloud() {
    this.spinnerService.start('main');
    this.svc.getPrivateCloud(this.pcId).pipe(takeUntil(this.ngUnsubscribe)).subscribe((data: PrivateCloudType) => {
      this.privateCloud = data;
      this.platformType = this.utilSvc.getCloudTypeByPlatformType(this.privateCloud.platform_type);
      this.view = this.svc.getActionIconViewData(this.privateCloud, this.platformType);
      this.summaryData = this.svc.getSummaryComponentViewData(this.privateCloud);
      this.getUsageData();
      this.pollForUsageDataUpdate();
      this.getNutanixDataStoreDetails();
      this.spinnerService.stop('main');
    }, () => {
      //TODO: Do what needs to be done
      this.spinnerService.stop('main');
    });
  }

  getUsageData() {
    this.svc.getUsageData(this.pcId).pipe(takeUntil(this.ngUnsubscribe)).subscribe((data: UsageData) => {
      this.usageData = this.svc.convertToUsageViewData(data);
      this.statsPercent = this.utilSvc.getStatsPercent(data);
    }, (err: HttpErrorResponse) => {
      //TODO: Do what needs to be done
      if (err.error == `Private Cloud data doesn't exist`) {
      } else {
        this.showStastics = false;
        this.notificationSvc.error(new Notification('Unable to fetch statistcs. Please contact Administrator (support@unitedlayer.com)'));
      }
      this.spinnerService.stop('main');
    });
  }

  pollForUsageDataUpdate() {
    this.svc.pollForUsageDataUpdate(this.pcId).pipe(takeUntil(this.ngUnsubscribe)).subscribe(() => {
      this.getUsageData();
    });
  }

  getNutanixDataStoreDetails() {
    this.svc.getNutanixDataStoreDetails(this.pcId).pipe(takeUntil(this.ngUnsubscribe)).subscribe(res => {
      this.nutanixDatastores = res;
    }, () => {
      this.nutanixDatastores = [];
    });
  }

  getProgressClass(value: number): string {
    return value < 65 ? 'bg-success' : value >= 65 && value < 85 ? 'bg-warning' : 'bg-danger';
  }

  createTicket() {
    this.ticketSvc.createTicket({
      subject: TICKET_SUBJECT(this.platformType, this.privateCloud.name),
      metadata: SUMMARY_TICKET_METADATA(this.platformType, this.privateCloud.name)
    });
  }

  goToEditNutanixCloud() {
    this.router.navigate(['setup/integration/nutanix', this.pcId, 'edit']);
  }

  deletePrivateCloud() {
    this.crudSvc.delete(this.pcId);
  }

  goTo(url: string) {
    this.router.navigate(['../', url], { relativeTo: this.route });
  }

  goToDetails(view: PrivateCloudType) {
    this.storageSvc.put('device', { name: view.name, deviceType: DeviceMapping.NUTANIX_ACCOUNT, configured: view.monitoring.configured }, StorageType.SESSIONSTORAGE);
    this.router.navigate(['zbx', 'details'], { relativeTo: this.route.parent });
  }

  goToStats(view: PrivateCloudType) {
    this.storageSvc.put('device', { name: view.name, deviceType: DeviceMapping.NUTANIX_ACCOUNT, configured: view.monitoring.configured }, StorageType.SESSIONSTORAGE);
    if (view.monitoring?.configured && view.monitoring?.enabled) {
      this.router.navigate(['zbx', 'monitoring-graphs'], { relativeTo: this.route });
    } else {
      this.router.navigate(['zbx', 'configure'], { relativeTo: this.route });
    }
  }

  webAccessNewTab(view: IconViewData) {
    if (!view?.isNewTabEnabled || this.remoteWebLaunching) {
      return;
    }
    const resourceId = view.remoteWebAccess?.resource_id;
    if (!resourceId) {
      this.notificationSvc.error(new Notification('Unable to open Nutanix web console. Resource identifier is missing.'));
      return;
    }
    const viewerWindow = this.openIsolatedViewerTab();
    if (!viewerWindow) {
      this.notificationSvc.error(new Notification('Popup blocked. Allow popups for UnityOne and try opening the web console again.'));
      return;
    }

    this.remoteWebLaunching = true;
    const resourceType = view.remoteWebAccess?.resource_type || 'nutanix';
    this.remoteAccessSvc.createWebLaunch(resourceId, resourceType)
      .pipe(
        takeUntil(this.ngUnsubscribe),
        finalize(() => this.remoteWebLaunching = false)
      )
      .subscribe(launch => {
        if (!launch.viewerUrl) {
          viewerWindow.close();
          this.notificationSvc.error(new Notification('Remote web viewer URL was not returned by UnityOne.'));
          return;
        }
        this.appSvc.updateActivityLog(view.deviceType, view.vmId);
        viewerWindow.location.replace(launch.viewerUrl);
      }, err => {
        viewerWindow.close();
        this.notificationSvc.error(new Notification(this.remoteWebErrorMessage(err)));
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
}
