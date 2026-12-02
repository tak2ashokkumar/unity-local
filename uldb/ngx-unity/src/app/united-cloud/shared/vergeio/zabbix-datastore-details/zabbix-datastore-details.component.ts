import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { ActivatedRoute, ParamMap } from '@angular/router';
import { cloneDeep as _clone } from 'lodash-es';
import { Subject } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';
import { AppNotificationService } from 'src/app/shared/app-notification/app-notification.service';
import { Notification } from 'src/app/shared/app-notification/notification.type';
import { AppSpinnerService } from 'src/app/shared/app-spinner/app-spinner.service';
import { StorageService, StorageType } from 'src/app/shared/app-storage/storage.service';
import { AppUtilityService, DeviceMapping } from 'src/app/shared/app-utility/app-utility.service';
import { DataRefreshBtnService } from 'src/app/shared/data-refresh-btn/data-refresh-btn.service';
import { VergeioDatastoreDetails, ZabbixDatastoreDetailsService } from './zabbix-datastore-details.service';

@Component({
  selector: 'zabbix-datastore-details',
  templateUrl: './zabbix-datastore-details.component.html',
  styleUrls: ['./zabbix-datastore-details.component.scss'],
  providers: [ZabbixDatastoreDetailsService]
})
export class ZabbixDatastoreDetailsComponent implements OnInit, OnDestroy {
  private readonly ngUnsubscribe = new Subject<void>();
  deviceId: string;
  deviceType: DeviceMapping;

  view: VergeioDatastoreDetails;
  isEditable: boolean = true;
  detailForm: FormGroup;
  detailFormErrors: any;
  detailFormValidationMessages: any;
  nonFieldErr: string = '';
  private revalidationBound: boolean = false;

  constructor(private svc: ZabbixDatastoreDetailsService,
    private route: ActivatedRoute,
    private spinnerSvc: AppSpinnerService,
    private storageSvc: StorageService,
    private notificationSvc: AppNotificationService,
    private utilService: AppUtilityService,
    private refreshSvc: DataRefreshBtnService) { }

  ngOnInit(): void {
    this.route.parent.paramMap.pipe(takeUntil(this.ngUnsubscribe)).subscribe((params: ParamMap) => {
      this.deviceId = params.get('deviceid');
    });
    const device: any = this.storageSvc.getByKey('device', StorageType.SESSIONSTORAGE);
    this.deviceType = device?.deviceType || DeviceMapping.VERGEIO_DATASTORE;
    this.refreshSvc.refreshAnnounced$.pipe(takeUntil(this.ngUnsubscribe)).subscribe(() => this.getDeviceDetails());
    this.getDeviceDetails();
  }

  ngOnDestroy(): void {
    this.spinnerSvc.stop('main');
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  getDeviceDetails(): void {
    this.spinnerSvc.start('main');
    this.svc.getDeviceDetails(this.deviceType, this.deviceId).pipe(takeUntil(this.ngUnsubscribe), finalize(() => this.spinnerSvc.stop('main')))
      .subscribe(res => {
        this.view = res;
        this.buildDetailForm();
      }, () => {
        this.notificationSvc.error(new Notification('Failed to get datastore details.'));
      });
  }

  buildDetailForm(): void {
    this.detailForm = this.svc.buildDetailForm(_clone(this.view));
    this.detailFormErrors = this.svc.resetDetailFormErrors();
    this.detailFormValidationMessages = this.svc.detailFormValidationMessages;
    this.nonFieldErr = '';
    this.detailForm.disable({ emitEvent: false });
  }

  manageDetailsForm(): void {
    this.detailForm.disabled ? this.detailForm.enable({ emitEvent: false }) : this.detailForm.disable({ emitEvent: false });
  }

  submitDetailForm(): void {
    if (this.detailForm.invalid) {
      this.detailFormErrors = this.utilService.validateForm(this.detailForm, this.detailFormValidationMessages, this.detailFormErrors);
      this.bindRevalidationOnChanges();
    } else {
      this.spinnerSvc.start('main');
      const payload = this.svc.buildPayload(_clone(this.view), this.detailForm.getRawValue());
      this.svc.updateDevice(this.deviceType, this.view.uuid, payload).pipe(takeUntil(this.ngUnsubscribe), finalize(() => this.spinnerSvc.stop('main')))
        .subscribe(() => {
          this.notificationSvc.success(new Notification('Datastore updated successfully.'));
          this.getDeviceDetails();
        }, (err: HttpErrorResponse) => this.handleError(err.error));
    }
  }

  handleError(err: any): void {
    this.detailFormErrors = this.svc.resetDetailFormErrors();
    if (!err) {
      this.notificationSvc.error(new Notification('Something went wrong. Please try again.'));
      return;
    }
    if (err.non_field_errors) {
      this.nonFieldErr = err.non_field_errors[0];
    } else {
      for (const field in err) {
        if (field in this.detailFormErrors) {
          this.detailFormErrors[field] = Array.isArray(err[field]) ? err[field][0] : err[field];
        }
      }
    }
  }

  // Re-validate on every change, but subscribe exactly once so repeated invalid
  // submits do not stack duplicate valueChanges subscriptions.
  private bindRevalidationOnChanges(): void {
    if (this.revalidationBound) {
      return;
    }
    this.revalidationBound = true;
    this.detailForm.valueChanges.pipe(takeUntil(this.ngUnsubscribe)).subscribe(() => {
      this.detailFormErrors = this.utilService.validateForm(this.detailForm, this.detailFormValidationMessages, this.detailFormErrors);
    });
  }
}
