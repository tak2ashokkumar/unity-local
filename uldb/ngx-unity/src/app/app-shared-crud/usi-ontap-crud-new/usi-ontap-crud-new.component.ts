import { Component, OnInit } from '@angular/core';
import { AppSpinnerService } from '../../shared/app-spinner/app-spinner.service';
import { BsModalService } from 'ngx-bootstrap/modal';
import { AppNotificationService } from '../../shared/app-notification/app-notification.service';
import { AppUtilityService, CRUDActionTypes } from '../../shared/app-utility/app-utility.service';
import { UsiOntapCrudNewService } from './usi-ontap-crud-new.service';
import { UserInfoService } from '../../shared/user-info.service';
import { AppLevelService } from 'src/app/app-level.service';
import { ClientSideSearchPipe } from '../../app-filters/client-side-search.pipe';
import { FormGroup } from '@angular/forms';
import { DatacenterFast } from '../../shared/SharedEntityTypes/datacenter.type';
import { MonitoringTemplate } from '../../shared/SharedEntityTypes/monitoring-templates.type';
import { DeviceDiscoveryAgentConfigurationType } from 'src/app/unity-setup/unity-setup-on-boarding/advanced-discovery-connectivity/agent-config.type';
import { Notification } from '../../shared/app-notification/notification.type';
import { OntapCrudFormdata } from '../usi-ontap-crud/usi-ontap-crud.service';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';
import { isString } from 'lodash';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';

@Component({
  selector: 'usi-ontap-crud-new',
  templateUrl: './usi-ontap-crud-new.component.html',
  styleUrls: ['./usi-ontap-crud-new.component.scss']
})
export class UsiOntapCrudNewComponent implements OnInit {
  private ngUnsubscribe = new Subject();
  actionMessage: 'Add' | 'Edit';
  form: FormGroup;
  formErrors: any;
  validationMessages: any;
  nonFieldErr: string = '';
  uuid: string;
  datacenters: Array<DatacenterFast> = [];
  isTenantOrg: boolean = false;
  templates: MonitoringTemplate[] = [];
  filteredTemplates: MonitoringTemplate[] = [];
  fieldsToFilterOn: string[] = ['template_name'];
  selectedTemplates: MonitoringTemplate[] = [];
  searchValue: string = '';
  collectors: DeviceDiscoveryAgentConfigurationType[] = [];
  tagsAutocompleteItems: string[] = [];

  constructor(private spinner: AppSpinnerService,
    private modalService: BsModalService,
    private notification: AppNotificationService,
    private utilService: AppUtilityService,
    private crudSvc: UsiOntapCrudNewService,
    private userInfo: UserInfoService,
    private appService: AppLevelService,
    private router: Router,
    private route: ActivatedRoute,
    private clientSideSearchPipe: ClientSideSearchPipe) { }

  ngOnInit(): void {
    this.isTenantOrg = this.userInfo.isTenantOrg;
    // this.actionMessage = 'Add';
    // this.add();
    this.getDatacenters();
    this.getTemplates();
    this.getCollectors();
    this.getTags();
    this.route.paramMap.subscribe((params: ParamMap) => {
      this.uuid = params.get('deviceId');
      this.actionMessage = this.uuid ? 'Edit' : 'Add';
      if(this.uuid){
        this.edit(this.uuid);
      }else{
        this.add();
      }
    });
  }

  ngOnDestroy() {
    this.spinner.stop('main');
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  onSearched(event: string) {
    this.searchValue = event;
    this.filteredTemplates = this.clientSideSearchPipe.transform(this.templates, event, this.fieldsToFilterOn);
  }

  add() {
    this.actionMessage = 'Add';
    this.buildForm(null);
  }

  edit(uuid: string) {
    this.uuid = uuid;
    this.actionMessage = 'Edit';
    this.buildForm(uuid);
  }

  getDatacenters() {
    this.datacenters = [];
    this.crudSvc.getDatacenters().pipe(takeUntil(this.ngUnsubscribe)).subscribe(res => {
      this.datacenters = res;
    });
  }

  getTemplates() {
    this.crudSvc.getTemplates().pipe(takeUntil(this.ngUnsubscribe)).subscribe(res => {
      this.templates = res;
      this.filteredTemplates = res;
    });
  }

  getCollectors() {
    this.crudSvc.getCollectors().pipe(takeUntil(this.ngUnsubscribe)).subscribe(res => {
      this.collectors = res;
    });
  }

  getTags() {
    this.tagsAutocompleteItems = [];
    this.appService.getTags().pipe(takeUntil(this.ngUnsubscribe)).subscribe(res => {
      this.tagsAutocompleteItems = res;
    });
  }

  buildForm(uuid: string) {
    this.nonFieldErr = '';
    this.selectedTemplates = [];
    // DCIM-2040: clear ticks / search left over from a previous open so the picker starts clean.
    this.templates.forEach(tmpl => tmpl.isSelected = false);
    this.searchValue = '';
    this.filteredTemplates = this.templates;
    this.crudSvc.buildForm(uuid).pipe(takeUntil(this.ngUnsubscribe)).subscribe(form => {
      this.form = form;
      this.formErrors = this.crudSvc.resetFormErrors();
      this.validationMessages = this.crudSvc.validationMessages;
      let templates = <number[]>this.form.get('mtp_templates').value;
      if (templates.length) {
        templates.forEach(tId => {
          let template = this.templates.find(tmpl => tmpl.template_id == tId);
          if (template) {
            // Tick the saved templates too, otherwise closing the picker would drop them.
            template.isSelected = true;
            this.selectedTemplates.push(template);
          }
        })
      }
      // this.modalRef = this.modalService.show(this.create, Object.assign({}, { class: 'modal-lg', keyboard: true, ignoreBackdropClick: true }));

      // this.form.get('monitor').valueChanges.pipe(takeUntil(this.ngUnsubscribe)).subscribe(val => {
      //   if (val) {
      //     this.form.get('mtp_templates').setValidators([Validators.required]);
      //   } else {
      //     this.form.get('mtp_templates').removeValidators([Validators.required]);
      //   }
      // })
    });
  }

  selectTemplate(i: number) {
    if (this.filteredTemplates[i].isSelected) {
      this.filteredTemplates[i].isSelected = false;
    } else {
      this.filteredTemplates[i].isSelected = true;
    }
  }

  // DCIM-2040: the selection comes from the full list, never from the search-filtered one,
  // and the search is cleared so the next open starts with an empty box and every template.
  updateSelectedTemplates() {
    this.selectedTemplates = this.templates.filter(tmpl => tmpl.isSelected);
    this.form.get('mtp_templates').setValue(this.selectedTemplates.map(t => t.template_id));
    this.searchValue = '';
    this.filteredTemplates = this.templates;
  }

  unSelectTemplate(i: number) {
    let tmplIndex = this.templates.findIndex(tmpl => tmpl.template_id == this.selectedTemplates[i].template_id);
    if (tmplIndex != -1) {
      this.templates[tmplIndex].isSelected = false;
    }
    this.selectedTemplates.splice(i, 1);
    this.form.get('mtp_templates').setValue(this.selectedTemplates.map(t => t.template_id));
  }

  handleError(err: any) {
    this.formErrors = this.crudSvc.resetFormErrors();
    if (err.non_field_errors) {
      this.nonFieldErr = err.non_field_errors[0];
    } else if (err.detail) {
      this.nonFieldErr = err.detail;
    } else if (err) {
      if (isString(err)) {
        this.nonFieldErr = err;
      }
      for (const field in err) {
        if (field in this.form.controls) {
          this.formErrors[field] = err[field][0];
        }
      }
    } else {
      // this.modalRef.hide();
      this.notification.error(new Notification('Something went wrong!! Please try again.'));
    }
    this.spinner.stop('main');
  }

  onSubmit() {
    if (this.form.invalid) {
      this.formErrors = this.utilService.validateForm(this.form, this.validationMessages, this.formErrors);
      this.form.valueChanges
        .subscribe((data: any) => { this.formErrors = this.utilService.validateForm(this.form, this.validationMessages, this.formErrors); });
      return;
    } else {
      this.spinner.start('main');
      let obj = Object.assign({}, this.form.getRawValue());
      if (this.actionMessage === 'Add') {
        this.crudSvc.createOntap(<OntapCrudFormdata>obj).pipe(takeUntil(this.ngUnsubscribe))
          .subscribe(res => {
            // this.modalRef.hide();
            this.notification.success(new Notification('Ontap cluster added successfully'));
            // this.onCrud.emit(CRUDActionTypes.ADD)
            this.spinner.stop('main');
          }, (err: HttpErrorResponse) => {
            this.handleError(err.error);
          });
      } else {
        this.crudSvc.updateOntap(this.uuid, <OntapCrudFormdata>obj).pipe(takeUntil(this.ngUnsubscribe))
          .subscribe(res => {
            // this.modalRef.hide();
            this.notification.success(new Notification('Ontap cluster updated successfully'));
            // this.onCrud.emit(CRUDActionTypes.UPDATE)
            this.spinner.stop('main');
          }, (err: HttpErrorResponse) => {
            this.handleError(err.error);
          });
      }
    }
  }

  goBack() {
    this.router.navigate(['../../shared/../'], { relativeTo: this.route });
  }

}
