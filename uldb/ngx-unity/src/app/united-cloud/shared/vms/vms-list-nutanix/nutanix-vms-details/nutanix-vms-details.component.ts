import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AppNotificationService } from 'src/app/shared/app-notification/app-notification.service';
import { AppSpinnerService } from 'src/app/shared/app-spinner/app-spinner.service';
import { NutanixVmsDetailsService } from './nutanix-vms-details.service';
import { Notification } from 'src/app/shared/app-notification/notification.type';
import { NutanixVMDetailsType } from 'src/app/shared/SharedEntityTypes/nutanix.type';
import { StorageService, StorageType } from 'src/app/shared/app-storage/storage.service';
import { DeviceMapping } from 'src/app/shared/app-utility/app-utility.service';
import { DataRefreshBtnService } from 'src/app/shared/data-refresh-btn/data-refresh-btn.service';

@Component({
  selector: 'nutanix-vms-details',
  templateUrl: './nutanix-vms-details.component.html',
  styleUrls: ['./nutanix-vms-details.component.scss'],
  providers: [NutanixVmsDetailsService]
})
export class NutanixVmsDetailsComponent implements OnInit, OnDestroy {
  
  private ngUnsubscribe = new Subject();
  vmId: string;

  detailForm: FormGroup;
  detailFormErrors: any;
  detailFormValidationMessages: any;

  hostData: NutanixVMDetailsType;
  nonFieldErr: any;
  pcId: string;
  isMonitoringTab: boolean = false;

  constructor(private route: ActivatedRoute,
    private router: Router,
    private spinner: AppSpinnerService,
    private notification: AppNotificationService,
    private svc: NutanixVmsDetailsService,
    private storageService: StorageService,
    private refreshService: DataRefreshBtnService) {
    this.route.paramMap.subscribe((params: ParamMap) => this.vmId = params.get('vmId'));
    this.route.parent.paramMap.subscribe((params: ParamMap) => {
      this.pcId = params.get('pcId');
      // Opened as the Details tab of the monitoring pages: the VM id is on the parent route.
      if (params.get('deviceid')) {
        this.vmId = params.get('deviceid');
        this.isMonitoringTab = true;
      }
    });
    this.refreshService.refreshAnnounced$.pipe(takeUntil(this.ngUnsubscribe)).subscribe(() => {
      this.getVmDetails();
    });
  }

  ngOnInit(): void {
    this.getVmDetails();
  }

  ngOnDestroy() {
    this.spinner.stop('main');
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  getVmDetails(){
    if(this.pcId){
      this.getVmDetailsBycloudId();
    }
    else{
      this.getVmDetailsByVMId();
    }
  }

  getVmDetailsBycloudId() {
    this.spinner.start('main');
    this.svc.getDeviceDetails(this.vmId, this.pcId).pipe(takeUntil(this.ngUnsubscribe)).subscribe(res => {
      this.hostData = res;
      this.buildForm();
      this.spinner.stop('main');
    }, () => {
      this.spinner.stop('main');
      this.notification.error(new Notification("Failed to get device details"));
    })
  }

  getVmDetailsByVMId() {
    this.spinner.start('main');
    this.svc.getDeviceDetailsById(this.vmId).pipe(takeUntil(this.ngUnsubscribe)).subscribe(res => {
      this.hostData = res;
      this.updateMonitoringTabDevice();
      this.buildForm();
      this.spinner.stop('main');
    }, () => {
      this.spinner.stop('main');
      this.notification.error(new Notification("Failed to get device details"));
    })
  }

  updateMonitoringTabDevice() {
    if (!this.isMonitoringTab) {
      return;
    }
    this.storageService.put('device', {
      name: this.hostData.name, deviceType: DeviceMapping.NUTANIX_VIRTUAL_MACHINE,
      configured: this.hostData.monitoring?.configured, os: this.hostData.os_type, ssr_os: this.svc.getSSROS(this.hostData.os_type)
    }, StorageType.SESSIONSTORAGE);
  }

  buildForm() {
    this.detailForm = this.svc.buildForm(this.hostData);
    this.detailFormErrors = this.svc.resetDetailFormErrors();
    this.detailFormValidationMessages = this.svc.detailFormValidationMessages;
    this.detailForm.disable({ emitEvent: false });
  }

  goBack(): void {
    this.router.navigate(['../../'], { relativeTo: this.route });
  }
}