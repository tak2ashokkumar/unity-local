import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { forkJoin, of, Subject } from 'rxjs';
import { catchError, finalize, takeUntil } from 'rxjs/operators';
import { AppNotificationService } from 'src/app/shared/app-notification/app-notification.service';
import { Notification } from 'src/app/shared/app-notification/notification.type';
import { AppSpinnerService } from 'src/app/shared/app-spinner/app-spinner.service';
import { AppUtilityService } from 'src/app/shared/app-utility/app-utility.service';
import { UnityScheduleService } from 'src/app/shared/unity-schedule/unity-schedule.service';
import { DataCenter } from 'src/app/united-cloud/datacenter/tabs';
import { DeviceDiscoveryAgentConfigurationType } from 'src/app/unity-setup/unity-setup-on-boarding/advanced-discovery-connectivity/agent-config.type';
import { VergeIOAccount } from '../usi-vergeio.type';
import { UsiVergeioCrudService } from './usi-vergeio-crud.service';

@Component({
  selector: 'usi-vergeio-crud',
  templateUrl: './usi-vergeio-crud.component.html',
  styleUrls: ['./usi-vergeio-crud.component.scss'],
  providers: [UsiVergeioCrudService]
})
export class UsiVergeioCrudComponent implements OnInit, OnDestroy {
  private readonly ngUnsubscribe = new Subject<void>();
  instanceId: string;
  action: 'Add' | 'Edit';
  activeForm: string = 'credentialForm';

  credentialForm: FormGroup;
  credentialFormErrors: any;
  credentialFormValidationMessages: any;
  nonFieldErr: string = '';
  instance: VergeIOAccount;
  collectorList: DeviceDiscoveryAgentConfigurationType[] = [];
  datacenterList: DataCenter[] = [];
  revalidationBound: boolean = false;
  formReady: boolean = false;

  constructor(private svc: UsiVergeioCrudService,
    private router: Router,
    private route: ActivatedRoute,
    private utilSvc: AppUtilityService,
    private spinnerSvc: AppSpinnerService,
    private scheduleSvc: UnityScheduleService,
    private notificationSvc: AppNotificationService) {
    this.route.paramMap.pipe(takeUntil(this.ngUnsubscribe)).subscribe((params: ParamMap) => {
      this.instanceId = params.get('instanceId') ? params.get('instanceId') : null;
    });
  }

  ngOnInit(): void {
    this.action = this.instanceId ? 'Edit' : 'Add';
    this.spinnerSvc.start('main');
    this.getDropdownData();
  }

  ngOnDestroy(): void {
    this.spinnerSvc.stop('main');
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  getDropdownData() {
    forkJoin({
      collectors: this.svc.getCollectors().pipe(catchError(() => of(undefined))),
      datacenters: this.svc.getDataCenters().pipe(catchError(() => of(undefined))),
    }).pipe(takeUntil(this.ngUnsubscribe)).subscribe(({ collectors, datacenters }) => {
      this.collectorList = collectors ? collectors : [];
      this.datacenterList = datacenters ? datacenters : [];
      this.loadFormOrDetails();
    });
  }

  loadFormOrDetails() {
    if (this.instanceId) {
      this.getDetails();
    } else {
      this.buildCredentialForm();
      this.formReady = true;
      this.spinnerSvc.stop('main');
    }
  }

  getDetails() {
    this.svc.getDetails(this.instanceId).pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(res => {
        this.instance = res;
        this.buildCredentialForm();
        this.formReady = true;
        this.spinnerSvc.stop('main');
      }, (err: HttpErrorResponse) => {
        this.spinnerSvc.stop('main');
        this.notificationSvc.error(new Notification('Failed to get VergeIO account details. Please try again.'));
      });
  }

  buildCredentialForm() {
    this.credentialForm = this.svc.buildCredentialForm(this.instance);
    this.credentialFormErrors = this.svc.resetCredentialFormErrors();
    this.credentialFormValidationMessages = this.svc.credentialFormValidationMessages;
    // Angular selects compare by reference, so point each control at the matching
    // object from the loaded dropdown list.
    if (this.instance && this.instance.collector) {
      const selected = this.collectorList.find(c => c.uuid == this.instance.collector.uuid);
      if (selected) {
        this.credentialForm.get('collector').setValue(selected);
      }
    }
    if (this.instance && this.instance.colocation_cloud) {
      const selectedDc = this.datacenterList.find(dc => dc.uuid == this.instance.colocation_cloud.uuid);
      if (selectedDc) {
        this.credentialForm.get('colocation_cloud').setValue(selectedDc);
      }
    }
  }

  manageActiveForm(formName: string) {
    if (formName === 'scheduleForm') {
      this.onSubmitCredentialForm();
    } else {
      this.activeForm = 'credentialForm';
    }
  }

  onSubmitCredentialForm() {
    if (this.credentialForm.invalid) {
      this.credentialFormErrors = this.utilSvc.validateForm(this.credentialForm, this.credentialFormValidationMessages, this.credentialFormErrors);
      this.bindRevalidationOnChanges();
      this.notificationSvc.warning(new Notification('Please fill in the details and then move to Schedule.'));
      return;
    }
    this.buildScheduleForm();
    this.activeForm = 'scheduleForm';
  }

  buildScheduleForm() {
    if (this.instanceId && this.instance && this.instance.schedule_meta) {
      this.scheduleSvc.addOrEdit(this.instance.schedule_meta);
    } else {
      this.scheduleSvc.addOrEdit(null);
    }
  }

  onSubmitScheduleForm(runNowFlag: boolean) {
    this.scheduleSvc.submit();
    if (this.scheduleSvc.form.invalid) {
      return;
    }
    this.saveInstance(runNowFlag);
  }

  bindRevalidationOnChanges() {
    if (this.revalidationBound) {
      return;
    }
    this.revalidationBound = true;
    this.credentialForm.valueChanges.pipe(takeUntil(this.ngUnsubscribe)).subscribe(() => {
      this.credentialFormErrors = this.utilSvc.validateForm(this.credentialForm, this.credentialFormValidationMessages, this.credentialFormErrors);
    });
  }

  saveInstance(runNowFlag: boolean) {
    this.nonFieldErr = '';
    this.spinnerSvc.start('main');
    let payload = Object.assign({}, this.credentialForm.getRawValue(), this.scheduleSvc.getFormValue(runNowFlag));
    payload = this.removeBlankApiTokenFromEditPayload(payload);
    // Datacenter is optional; send null rather than an empty string when unset.
    if (!payload.colocation_cloud) {
      payload.colocation_cloud = null;
    }
    this.svc.saveInstance(payload, this.instanceId).pipe(takeUntil(this.ngUnsubscribe), finalize(() => this.spinnerSvc.stop('main')))
      .subscribe(() => {
        this.notificationSvc.success(new Notification(`VergeIO account ${this.action === 'Edit' ? 'updated' : 'added'} successfully.`));
        this.goBack();
      }, (err: HttpErrorResponse) => {
        this.handleError(err.error);
      });
  }

  handleError(err: any) {
    this.credentialFormErrors = this.svc.resetCredentialFormErrors();
    if (!err) {
      this.nonFieldErr = 'Something went wrong!! Please try again.';
      this.notificationSvc.error(new Notification(this.nonFieldErr));
      return;
    }
    if (err.non_field_errors) {
      this.nonFieldErr = Array.isArray(err.non_field_errors) ? err.non_field_errors[0] : err.non_field_errors;
      this.activeForm = 'credentialForm';
    } else if (err.detail) {
      this.nonFieldErr = err.detail;
      this.activeForm = 'credentialForm';
    } else {
      let hasCredentialError = false;
      for (const field in err) {
        if (field in this.credentialFormErrors) {
          hasCredentialError = true;
          this.credentialFormErrors[field] = Array.isArray(err[field]) ? err[field][0] : err[field];
        }
      }
      if (hasCredentialError) {
        this.activeForm = 'credentialForm';
      }
      if (err.schedule_meta) {
        this.scheduleSvc.handleError(err);
      }
    }
  }

  goBack() {
    if (this.instanceId) {
      this.router.navigate(['../../'], { relativeTo: this.route });
    } else {
      this.router.navigate(['../'], { relativeTo: this.route });
    }
  }

  private removeBlankApiTokenFromEditPayload(data: any): any {
    if ('api_token' in data && (!data.api_token || !data.api_token.trim())) {
      delete data.api_token;
    }
    return data;
  }
}
