import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { forkJoin, of, Subject, Subscription } from 'rxjs';
import { catchError, takeUntil } from 'rxjs/operators';
import { DeviceMonitoringType } from 'src/app/shared/SharedEntityTypes/devices-monitoring.type';
import { MonitoringTemplate } from 'src/app/shared/SharedEntityTypes/monitoring-templates.type';
import { DOWNLOAD_AGENT_BY_DEVICE_TYPE, KUBERNETES_MONITORING_SEGMENT } from 'src/app/shared/api-endpoint.const';
import { AppNotificationService } from 'src/app/shared/app-notification/app-notification.service';
import { Notification } from 'src/app/shared/app-notification/notification.type';
import { AppSpinnerService } from 'src/app/shared/app-spinner/app-spinner.service';
import { StorageService, StorageType } from 'src/app/shared/app-storage/storage.service';
import { AppUtilityService, AuthLevelMapping, DeviceMapping, SNMPVersionMapping } from 'src/app/shared/app-utility/app-utility.service';
import { DataRefreshBtnService } from 'src/app/shared/data-refresh-btn/data-refresh-btn.service';
import { ClientSideSearchPipe } from 'src/app/app-filters/client-side-search.pipe';
import { UserInfoService } from 'src/app/shared/user-info.service';
import { DeviceTabData } from '../device-tab/device-tab.component';
import { SNMPCrudType } from '../entities/snmp-crud.type';
import { DevicesMonitoringConfigService, NUTANIX_RESOURCE_TYPES } from './devices-monitoring-config.service';
import { AUTH_ALGOS, CRYPTO_ALGOS } from '../../../app-constants'
import { DeviceDiscoveryAgentConfigurationType } from 'src/app/unity-setup/unity-setup-on-boarding/advanced-discovery-connectivity/agent-config.type';

@Component({
  selector: 'devices-monitoring-config',
  templateUrl: './devices-monitoring-config.component.html',
  styleUrls: ['./devices-monitoring-config.component.scss']
})
export class DevicesMonitoringConfigComponent implements OnInit, OnDestroy {
  monitoringDetails: SNMPCrudType;
  private deviceDetails: any;
  private snmpCredentials: any[] = [];
  private ngUnsubscribe = new Subject();
  private subscr: Subscription;
  deviceId: string = '';
  device: DeviceTabData;
  pcId: string;
  itemId: string;

  monitoringEnabled: boolean;
  SNMPVersionMapping = SNMPVersionMapping;
  AuthLevelMapping = AuthLevelMapping;
  monitoring: DeviceMonitoringType;
  nonFieldErr: string = '';
  form: FormGroup;
  formErrors: any;
  formValidationMessages: any;
  authAlgos = AUTH_ALGOS;
  cryptoAlgos = CRYPTO_ALGOS;

  @ViewChild('confirmdelete') confirmdelete: ElementRef;
  confirmDeleteModalRef: BsModalRef;
  downloadAgentUrl: string;

  isTenantOrg: boolean = false;
  templates: MonitoringTemplate[] = [];
  filteredTemplates: MonitoringTemplate[] = [];
  fieldsToFilterOn: string[] = ['template_name'];
  selectedTemplates: MonitoringTemplate[] = [];
  searchValue: string = '';
  isAPIOptionRequired: boolean = false;
  isAPIOnly: boolean = false;
  isAgentOptionRequired: boolean = false;
  isSNMPOptionRequired: boolean = false;
  showSNMPTrap: boolean = false;
  formButtons: boolean = true;
  collectors: DeviceDiscoveryAgentConfigurationType[] = [];
  onPublicCloudVmConfig: boolean = false;
  isWmiSshOptionRequired: boolean = false;

  credentialList: any[] = [];
  platformType: string;
  constructor(private configSvc: DevicesMonitoringConfigService,
    private route: ActivatedRoute,
    private utilService: AppUtilityService,
    private spinnerService: AppSpinnerService,
    private notification: AppNotificationService,
    private modalService: BsModalService,
    private storageService: StorageService,
    private userInfo: UserInfoService,
    private refreshService: DataRefreshBtnService,
    private clientSideSearchPipe: ClientSideSearchPipe,
    private router: Router,
    private builder: FormBuilder) {
    this.route.parent.parent.paramMap.subscribe((params: ParamMap) => {
      this.pcId = params.get('pcId');
    });
    this.route.parent.paramMap.subscribe((params: ParamMap) => {
      this.deviceId = params.get('deviceid');
    });
    this.refreshService.refreshAnnounced$.pipe(takeUntil(this.ngUnsubscribe)).subscribe(() => {
      this.refreshData();
    });
    this.onPublicCloudVmConfig = this.router.url.includes('configureAzure') ? true : false;
  }

  ngOnInit() {
    this.isTenantOrg = this.userInfo.isTenantOrg;
    this.device = <DeviceTabData>this.storageService.getByKey('device', StorageType.SESSIONSTORAGE);

    const apiDeviceTypes = new Set([
      'Azure VM',
      DeviceMapping.VIPTELA_ACCOUNT,
      DeviceMapping.MERAKI_ACCOUNT,
      DeviceMapping.HYPERVISOR,
      DeviceMapping.VMWARE_VIRTUAL_MACHINE,
      DeviceMapping.VERGEIO_VIRTUAL_MACHINE,
      DeviceMapping.VERGEIO_CLUSTER,
      DeviceMapping.VERGEIO_DATASTORE,
      DeviceMapping.VERGEIO_NETWORK,
      DeviceMapping.NUTANIX_ACCOUNT,
      DeviceMapping.NUTANIX_VIRTUAL_MACHINE,
      ...NUTANIX_RESOURCE_TYPES,
      DeviceMapping.RFID_READER
    ]);
    this.isAPIOptionRequired = apiDeviceTypes.has(this.device?.deviceType) || this.device?.hasPureOs || this.device?.devicePlatform === 'Dell Storage';
    this.isAgentOptionRequired = !(this.device?.deviceType == DeviceMapping.STORAGE_DEVICES || this.device?.deviceType == DeviceMapping.VIPTELA_ACCOUNT || this.device?.deviceType == DeviceMapping.MERAKI_ACCOUNT || this.device?.deviceType == DeviceMapping.SENSOR || this.device?.deviceType == DeviceMapping.SMART_PDU || this.device?.deviceType == DeviceMapping.RFID_READER);
    this.isSNMPOptionRequired = !(this.device?.deviceType == DeviceMapping.VIPTELA_ACCOUNT || this.device?.deviceType == DeviceMapping.MERAKI_ACCOUNT);
    this.isWmiSshOptionRequired = (this.device?.deviceType == DeviceMapping.VMWARE_VIRTUAL_MACHINE || this.device?.deviceType == DeviceMapping.CUSTOM_VIRTUAL_MACHINE || this.device?.deviceType == DeviceMapping.HYPER_V || this.device?.deviceType == DeviceMapping.VCLOUD || this.device?.deviceType == DeviceMapping.AWS_VIRTUAL_MACHINE || this.device?.deviceType == DeviceMapping.AZURE_VIRTUAL_MACHINE || this.device?.deviceType == DeviceMapping.GCP_VIRTUAL_MACHINE || this.device?.deviceType == DeviceMapping.NUTANIX_VIRTUAL_MACHINE || this.device?.deviceType == DeviceMapping.CONTAINER_CONTROLLER);
    this.isAPIOnly = this.device?.deviceType === DeviceMapping.VERGEIO_VIRTUAL_MACHINE || NUTANIX_RESOURCE_TYPES.includes(this.device?.deviceType);
    if (this.isAPIOnly) {
      this.isAgentOptionRequired = false;
      this.isSNMPOptionRequired = false;
      this.isWmiSshOptionRequired = false;
    }

    /** THIS IS BC FOR STATS DRILLDOWN
    *   OBSERVIUM server.uuid is used and zabbix bms.uuid is used
    *     a.bmServerId = server.uuid;
    *     a.serverId = server.server.uuid;
    *   BUT FOR MONITORING CONFIG APIS bms.uuid is used
    * */
    if (this.device.deviceType == DeviceMapping.BARE_METAL_SERVER) {
      this.deviceId = this.device.uuid;
    }
    this.itemId = this.deviceId ? this.deviceId : this.pcId;
    this.downloadAgentUrl = DOWNLOAD_AGENT_BY_DEVICE_TYPE(this.device.deviceType, this.itemId);
    this.getTemplates();
    this.onPublicCloudVmConfig && this.getCollectors();
  }

  ngOnDestroy() {
    this.confirmDeleteModalRef?.hide();
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
    this.spinnerService.stop('main');
    if (this.subscr && !this.subscr.closed) {
      this.subscr.unsubscribe();
    }
  }

  onSearched(event: string) {
    this.searchValue = event;
    this.filteredTemplates = this.clientSideSearchPipe.transform(this.templates, event, this.fieldsToFilterOn);
  }

  refreshData() {
    this.getTemplates();
  }

  getTemplates() {
    this.spinnerService.start('main');
    this.configSvc.getTemplates().pipe(takeUntil(this.ngUnsubscribe)).subscribe(res => {
      this.templates = res;
      this.filteredTemplates = res;
      this.getDeviceMonitoring();
      this.spinnerService.stop('main');
    }, err => {
      this.templates = [];
      this.filteredTemplates = [];
      this.getDeviceMonitoring();
      this.spinnerService.stop('main');
    });
  }

  getDeviceMonitoring() {
    this.spinnerService.start('main');
    this.configSvc.getDeviceMonitoring(this.itemId, this.device.deviceType).pipe(takeUntil(this.ngUnsubscribe)).subscribe(res => {
      this.monitoring = res.monitoring;
      // Nutanix sends the guest OS as free text (e.g. "Ubuntu Linux (64-bit)"), so keep both SSH and WinRM available.
      this.platformType = this.device.deviceType == DeviceMapping.NUTANIX_VIRTUAL_MACHINE ? '' : (res.os_type || '');
      this.getMonitoringDetails();
    }, err => {
      this.spinnerService.stop('main');
      this.notification.error(new Notification('Something went wrong!! Please try again.'));
    });
  }

  getMonitoringDetails() {
    forkJoin({
      monitoring: this.configSvc.getMonitoringConfig(this.itemId, this.device.deviceType).pipe(catchError(() => of(null))),
      details: this.configSvc.getDeviceDetails(this.itemId, this.device.deviceType).pipe(catchError(() => of(null))),
      snmpCredentials: this.configSvc.getSnmpCredentials().pipe(catchError(() => of([])))
    }).pipe(takeUntil(this.ngUnsubscribe)).subscribe(({ monitoring, details, snmpCredentials }) => {
      this.deviceDetails = details;
      this.snmpCredentials = snmpCredentials || [];
      this.monitoringDetails = this.applySnmpCredential(monitoring);
      if (!this.monitoringDetails && (this.device.deviceType == DeviceMapping.CONTAINER_CONTROLLER || KUBERNETES_MONITORING_SEGMENT[this.device.deviceType])) {
        this.monitoringDetails = { connection_type: 'Agent', ip_address: '' };
      }
      if (this.monitoringDetails?.mon_connection_type) {
        this.monitoringDetails.connection_type = this.monitoringDetails.mon_connection_type;
        this.monitoringDetails.ip_address = this.monitoringDetails.ip_address || this.monitoringDetails.host_ip;
      }
      this.spinnerService.stop('main');
      this.buildForm();
    }, err => {
      this.monitoringDetails = null;
      this.deviceDetails = null;
      this.snmpCredentials = [];
      if (this.device.deviceType == DeviceMapping.CONTAINER_CONTROLLER || KUBERNETES_MONITORING_SEGMENT[this.device.deviceType]) {
        this.monitoringDetails = { connection_type: 'Agent', ip_address: '' };
      }
      this.spinnerService.stop('main');
      this.buildForm();
    });
  }

  private applySnmpCredential(details: SNMPCrudType): SNMPCrudType {
    const snmpValues = this.getSnmpCredentialValues();
    if (!snmpValues || details?.mon_connection_type) {
      return details;
    }

    return {
      ...(details || { connection_type: 'SNMP' }),
      connection_type: details?.connection_type || 'SNMP',
      ip_address: snmpValues.ip_address || details?.ip_address,
      snmp_version: snmpValues.snmp_version || details?.snmp_version,
      snmp_community: snmpValues.snmp_community || details?.snmp_community,
      snmp_authlevel: snmpValues.snmp_authlevel || details?.snmp_authlevel,
      snmp_authname: snmpValues.snmp_authname || details?.snmp_authname,
      snmp_authpass: snmpValues.snmp_authpass || details?.snmp_authpass,
      snmp_authalgo: snmpValues.snmp_authalgo || details?.snmp_authalgo,
      snmp_cryptopass: snmpValues.snmp_cryptopass || details?.snmp_cryptopass,
      snmp_cryptoalgo: snmpValues.snmp_cryptoalgo || details?.snmp_cryptoalgo
    };
  }

  private getSnmpCredentialValues(): Partial<SNMPCrudType> {
    const discoveryCredentials = this.deviceDetails?.discovery_credentials;
    const configuredSnmp = discoveryCredentials?.SNMP || discoveryCredentials?.snmp;
    let credential = Array.isArray(configuredSnmp) ? configuredSnmp[0] : configuredSnmp;
    if (!credential) {
      const assignedCredentialUuids = (this.deviceDetails?.credentials_m2m || [])
        .map(assignedCredential => String(assignedCredential.uuid));
      credential = this.snmpCredentials.find(snmpCredential =>
        assignedCredentialUuids.includes(String(snmpCredential.uuid)) ||
        (snmpCredential.devices || []).some(device => String(device.uuid) === String(this.itemId))
      );
    }
    if (!credential) {
      return null;
    }
    const credentialType = String(credential.type || '').toLowerCase();
    const version = credential.snmp_version || credential.version ||
      (credentialType === 'snmpv1' ? SNMPVersionMapping.V1 :
        credentialType === 'snmpv2' || credentialType === 'snmpv2c' ? SNMPVersionMapping.V2C :
          credentialType === 'snmpv3' ? SNMPVersionMapping.V3 : undefined);
    return {
      ip_address: credential.ip_address,
      snmp_version: version,
      snmp_community: credential.snmp_community || credential.community,
      snmp_authlevel: credential.snmp_authlevel || credential.security_level,
      snmp_authname: credential.snmp_authname || credential.security_name,
      snmp_authpass: credential.snmp_authpass || credential.authentication_passphrase,
      snmp_authalgo: credential.snmp_authalgo || credential.authentication_protocol,
      snmp_cryptopass: credential.snmp_cryptopass || credential.privacy_passphrase,
      snmp_cryptoalgo: credential.snmp_cryptoalgo || credential.privacy_protocol
    };
  }

  private patchSnmpCredential(): void {
    const values = this.getSnmpCredentialValues();
    if (!values) {
      return;
    }
    if (values.snmp_version && this.form.get('snmp_version')) {
      this.form.get('snmp_version').setValue(values.snmp_version);
    }
    if (values.snmp_authlevel && this.form.get('snmp_authlevel')) {
      this.form.get('snmp_authlevel').setValue(values.snmp_authlevel);
    }
    const populatedValues = Object.keys(values).reduce((result, key) => {
      if (values[key] !== undefined && values[key] !== null) {
        result[key] = values[key];
      }
      return result;
    }, {});
    this.form.patchValue(populatedValues, { emitEvent: false });
  }

  getCollectors() {
    this.configSvc.getCollectors().pipe(takeUntil(this.ngUnsubscribe)).subscribe(res => {
      this.collectors = res;
    });
  }

  buildForm() {
    this.selectedTemplates = [];
    // DCIM-2040: also runs on Reset - clear old ticks and the search so the picker starts clean.
    this.templates.forEach(tmpl => tmpl.isSelected = false);
    this.searchValue = '';
    this.filteredTemplates = this.templates;
    this.nonFieldErr = '';
    this.showSNMPTrap = this.device.deviceType == DeviceMapping.STORAGE_DEVICES &&
      this.monitoringDetails?.is_snmptrap_enabled != null;
    this.form = this.configSvc.buildForm(this.monitoringDetails, this.device.deviceType, this.onPublicCloudVmConfig, this.device.devicePlatform);
    this.formErrors = this.configSvc.resetFormErrors();
    this.formValidationMessages = this.configSvc.switchValidationMessages;
    const connectionTypeValue = this.form.get('connection_type')?.value;
    if ((connectionTypeValue === 'SSH' || connectionTypeValue === 'WinRM') && this.isWmiSshOptionRequired) {
      this.formButtons = true;
      if (this.monitoringDetails?.mon_credential_mode === 'local') {
        const type = connectionTypeValue === 'SSH' ? 'SSH' : 'Windows';
        this.loadCredentials(type);
      }
      let templates = <number[]>this.form.get('mtp_templates')?.value || [];
      if (templates.length) {
        templates.forEach(tId => {
          let template = this.templates.find(tmpl => tmpl.template_id == tId);
          if (template) {
            template.isSelected = true;
            this.selectedTemplates.push(template);
          }
        });
      }
    } else if (this.form.get('connection_type').value == "API") {
      this.form.removeControl('ip_address');
      this.form.removeControl('mtp_templates');
      this.formButtons = [
        DeviceMapping.VIPTELA_ACCOUNT,
        DeviceMapping.MERAKI_ACCOUNT,
        DeviceMapping.HYPERVISOR,
        DeviceMapping.VMWARE_VIRTUAL_MACHINE,
        DeviceMapping.VERGEIO_VIRTUAL_MACHINE,
        DeviceMapping.VERGEIO_CLUSTER,
        DeviceMapping.VERGEIO_DATASTORE,
        DeviceMapping.VERGEIO_NETWORK,
        DeviceMapping.NUTANIX_ACCOUNT,
        DeviceMapping.NUTANIX_VIRTUAL_MACHINE,
        ...NUTANIX_RESOURCE_TYPES,
        DeviceMapping.RFID_READER]
        .includes(this.device.deviceType) || this.device.hasPureOs || this.device.devicePlatform === 'Dell Storage';
      this.showSNMPTrap = false;
    } else {
      if (!this.deviceId) {
        this.form.get('connection_type').disable({ emitEvent: false });
      }
      this.formButtons = true;
      let templates = <number[]>this.form.get('mtp_templates').value;
      if (templates.length) {
        templates.map(tId => {
          let template = this.templates.find(tmpl => tmpl.template_id == tId);
          if (template) {
            template.isSelected = true;
            this.selectedTemplates.push(template);
          }
        })
      }
    }
    this.form.get('connection_type').valueChanges.pipe(takeUntil(this.ngUnsubscribe)).subscribe((val: string) => {
      if (val == 'SNMP') {
        this.configSvc.clearSshWinRmFields();
        this.onPublicCloudVmConfig && this.addCollectorField();
        this.formButtons = true;
        this.configSvc.setSnmpFields();
        this.subscribeToSnmpVerionChanges();
        this.patchSnmpCredential();
      } else if (val == 'HTTP') {
        this.configSvc.clearSshWinRmFields();
        this.onPublicCloudVmConfig && this.form.removeControl('collector');
        this.formButtons = true;
        this.configSvc.setHTTPField();
      } else if (val == 'Agent') {
        this.configSvc.clearSshWinRmFields();
        this.onPublicCloudVmConfig && this.addCollectorField();
        this.formButtons = true;
        this.configSvc.setAgentField();
      } else if (val == 'API') {
        this.configSvc.clearSshWinRmFields();
        this.onPublicCloudVmConfig && this.form.removeControl('collector');
        this.showSNMPTrap = false;
        if (this.device.devicePlatform === 'Dell Storage') {
          this.configSvc.setStorageAPIFields();
          this.formButtons = true;
        } else {
          this.configSvc.setAPIField();
          this.formButtons = [
            DeviceMapping.VIPTELA_ACCOUNT,
            DeviceMapping.MERAKI_ACCOUNT,
            DeviceMapping.HYPERVISOR,
            DeviceMapping.VMWARE_VIRTUAL_MACHINE,
            DeviceMapping.VERGEIO_VIRTUAL_MACHINE,
            DeviceMapping.VERGEIO_CLUSTER,
            DeviceMapping.VERGEIO_DATASTORE,
            DeviceMapping.VERGEIO_NETWORK,
            DeviceMapping.NUTANIX_ACCOUNT,
            DeviceMapping.NUTANIX_VIRTUAL_MACHINE,
            ...NUTANIX_RESOURCE_TYPES,
            DeviceMapping.RFID_READER]
            .includes(this.device.deviceType) || this.device.hasPureOs;
        }
      } else if ((val === 'SSH' || val === 'WinRM') && this.isWmiSshOptionRequired) {
        this.configSvc.setSshWinRmFields(val);
        this.form.patchValue({
          host_ip: this.monitoringDetails?.ip_address || '',
          mon_credential_mode: 'local',
          mon_credential_id: '',
          mon_username: '',
          mon_password: ''
        });
        const type = val === 'SSH' ? 'SSH' : 'Windows';
        this.loadCredentials(type);
        this.formButtons = true;
      }
    });
    this.form.get('mon_credential_mode')?.valueChanges
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe((mode) => {
        if (mode === 'local') {
          const type = this.form.get('connection_type')?.value === 'SSH' ? 'SSH' : 'Windows';
          this.loadCredentials(type);
          this.form.patchValue({ mon_username: '', mon_password: '' });
        } else {
          this.form.patchValue({ mon_credential_id: '' });
        }
      });
    if (this.form.get('snmp_version')) {
      this.subscribeToSnmpVerionChanges();
    }
  }

  subscribeToSnmpVerionChanges() {
    if (this.form.get('snmp_version')) {
      this.form.get('snmp_version').valueChanges.pipe(takeUntil(this.ngUnsubscribe)).subscribe(res => {
        if (res == SNMPVersionMapping.V3) {
          this.form = this.configSvc.setV3Fields();
          this.subscr = this.form.get('snmp_authlevel').valueChanges.subscribe(res => {
            if (res == AuthLevelMapping.NoAuthNoPriv) {
              this.form = this.configSvc.setNoAuthNoPrivFields();
            } else if (res == AuthLevelMapping.AuthNoPriv) {
              this.form = this.configSvc.setAtuhNoPrivFields();
            } else {
              this.form = this.configSvc.setAuthPrivFields();
            }
            this.form.updateValueAndValidity();
          });
        } else {
          this.form = this.configSvc.setV1_V2Fields();
          if (this.subscr && !this.subscr.closed) {
            this.subscr.unsubscribe();
          }
        }
        this.form.updateValueAndValidity();
      });
    }
  }

  addCollectorField() {
    this.form.addControl('collector', this.builder.group({
      uuid: ['', [Validators.required]]
    }));
  }

  submit() {
    if (this.form.invalid) {
      this.formErrors = this.utilService.validateForm(this.form, this.formValidationMessages, this.formErrors);
      this.form.valueChanges.pipe(takeUntil(this.ngUnsubscribe))
        .subscribe((data: any) => { this.formErrors = this.utilService.validateForm(this.form, this.formValidationMessages, this.formErrors); });
    }
  }

  handleError(err: any) {
    this.formErrors = this.configSvc.resetFormErrors();
    if (err.non_field_errors) {
      this.nonFieldErr = err.non_field_errors[0];
    } else if (err.detail) {
      this.nonFieldErr = err.detail;
    } else if (err) {
      for (const field in err) {
        if (field in this.form.controls) {
          this.formErrors[field] = err[field][0];
        }
      }
    } else {
      this.notification.error(new Notification('Something went wrong!! Please try again.'));
    }
    this.spinnerService.stop('main');
  }

  resetConfig(configState: boolean) {
    this.device.configured = configState;
    this.storageService.put('device', this.device, StorageType.SESSIONSTORAGE);
    this.configSvc.monitoringEnabled();
  }

  confirmMonitoringConfig() {
    if (this.isTenantOrg) {
      let templatesSelected = this.selectedTemplates.map(t => t.template_id);
      this.form.get('mtp_templates')?.setValue(templatesSelected);
      this.form.get('mtp_templates')?.setValidators([Validators.required]);
    } else {
      this.form.removeControl('mtp_templates');
    }
    this.form.updateValueAndValidity();
    if (this.form.invalid) {
      this.formErrors = this.utilService.validateForm(this.form, this.formValidationMessages, this.formErrors);
      this.form.valueChanges.pipe(takeUntil(this.ngUnsubscribe))
        .subscribe((data: any) => { this.formErrors = this.utilService.validateForm(this.form, this.formValidationMessages, this.formErrors); });
    } else {
      const connectionType = this.form.get('connection_type')?.value;
      if ((connectionType === 'SSH' || connectionType === 'WinRM') && this.isWmiSshOptionRequired) {
        let payload: any = { ...this.form.getRawValue() };
        payload.mon_connection_type = connectionType;
        if (payload.mon_credential_mode === 'local') {
          delete payload.mon_username;
          delete payload.mon_password;
        } else {
          delete payload.mon_credential_id;
        }
        delete payload.connection_type;
        delete payload.ip_address;

        this.spinnerService.start('main');
        if (this.monitoring?.configured && this.monitoringDetails) {
          this.configSvc.updateMonitoring(this.itemId, this.device.deviceType, payload)
            .pipe(takeUntil(this.ngUnsubscribe)).subscribe(data => {
              this.spinnerService.stop('main');
              this.notification.success(new Notification('Monitoring details updated successfully.'));
              this.getTemplates();
            }, (err: HttpErrorResponse) => { this.handleError(err.error); });
        } else {
          this.configSvc.enableMonitoring(this.itemId, this.device.deviceType, payload)
            .pipe(takeUntil(this.ngUnsubscribe)).subscribe(data => {
              this.form = null;
              this.resetConfig(true);
              this.spinnerService.stop('main');
              this.notification.success(new Notification('Monitoring enabled successfully.'));
              this.getTemplates();
            }, (err: HttpErrorResponse) => { this.handleError(err.error); });
        }
        return;
      }
      let arr = [DeviceMapping.AZURE_VIRTUAL_MACHINE, DeviceMapping.VMWARE_VIRTUAL_MACHINE, DeviceMapping.VCLOUD, DeviceMapping.HYPER_V,
      DeviceMapping.ESXI, DeviceMapping.OPENSTACK_VIRTUAL_MACHINE, DeviceMapping.CUSTOM_VIRTUAL_MACHINE, DeviceMapping.HYPERVISOR,
      DeviceMapping.STORAGE_DEVICES, DeviceMapping.CONTAINER_CONTROLLER, DeviceMapping.MAC_MINI, DeviceMapping.VERGEIO_VIRTUAL_MACHINE,
      DeviceMapping.NUTANIX_VIRTUAL_MACHINE]
      if (this.form.get('connection_type').value == 'Agent' && !arr.includes(this.device.deviceType)) {
        return;
      }
      this.spinnerService.start('main');
      if (this.monitoring?.configured && this.monitoringDetails) {
        this.configSvc.updateMonitoring(this.itemId, this.device.deviceType, this.form.getRawValue()).pipe(takeUntil(this.ngUnsubscribe)).subscribe(data => {
          this.spinnerService.stop('main');
          this.notification.success(new Notification('Monitoring details updated successfully.'));
          this.getTemplates();
        }, (err: HttpErrorResponse) => {
          this.handleError(err.error);
        });
      } else {
        this.configSvc.enableMonitoring(this.itemId, this.device.deviceType, this.form.getRawValue()).pipe(takeUntil(this.ngUnsubscribe)).subscribe(data => {
          this.form = null;
          this.resetConfig(true);
          this.spinnerService.stop('main');
          this.notification.success(new Notification('Monitoring enabled successfully.'));
          this.getTemplates();
        }, (err: HttpErrorResponse) => {
          this.handleError(err.error);
        });
      }
    }
  }

  // API monitoring of a Nutanix VM or resource belongs to the Nutanix account, so it can be disabled but not deleted here.
  isMonitoredByNutanixAccount(): boolean {
    return NUTANIX_RESOURCE_TYPES.includes(this.device?.deviceType) ||
      (this.device?.deviceType == DeviceMapping.NUTANIX_VIRTUAL_MACHINE && this.monitoringDetails?.connection_type == 'API');
  }

  deleteMonitoringConfig() {
    this.confirmDeleteModalRef = this.modalService.show(this.confirmdelete, Object.assign({}, { class: '', keyboard: true, ignoreBackdropClick: true }));
  }

  confirmDeleteConfig() {
    this.spinnerService.start('main');
    this.confirmDeleteModalRef.hide();
    this.configSvc.deleteMonitoring(this.itemId, this.device.deviceType).pipe(takeUntil(this.ngUnsubscribe)).subscribe(res => {
      this.form = null;
      this.resetConfig(false);
      this.spinnerService.stop('main');
      this.notification.success(new Notification('Monitoring configuration deleted successfully.'));
      this.getTemplates();
    }, err => {
      this.confirmDeleteModalRef.hide();
      this.spinnerService.stop('main');
      this.notification.success(new Notification('Something went wrong!! Please try again'));
    });
  }

  toggleMonitoring() {
    this.spinnerService.start('main');
    this.configSvc.toggleMonitoring(this.itemId, this.device.deviceType, this.monitoring.enabled).pipe(takeUntil(this.ngUnsubscribe)).subscribe(res => {
      this.monitoring.enabled = !this.monitoring.enabled;
      this.spinnerService.stop('main');
      this.getTemplates();
    }, err => {
      this.spinnerService.stop('main');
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

  toggleSNMPTraps() {
    this.spinnerService.start('main');
    this.configSvc.toggleSNMPTraps(this.itemId, this.monitoringDetails.is_snmptrap_enabled).pipe(takeUntil(this.ngUnsubscribe)).subscribe(res => {
      this.getTemplates();
      this.notification.success(new Notification(`SNMP Trap ${this.monitoringDetails.is_snmptrap_enabled ? 'disabled' : 'enabled'} successfully.`));
      this.spinnerService.stop('main');
    }, err => {
      this.notification.error(new Notification(`Failed to ${this.monitoringDetails.is_snmptrap_enabled ? 'disable' : 'enable'} SNMP Trap`));
      this.spinnerService.stop('main');
    });
  }

  loadCredentials(type: 'SSH' | 'Windows', callback?: () => void) {
    this.configSvc.getCredentials(type)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(res => {
        this.credentialList = res?.results || res || [];
        const matchingCredential = this.credentialList.find(credential =>
          (credential.devices || []).some(device => String(device.uuid) === String(this.itemId))
        );
        if (this.form?.get('mon_credential_mode')?.value === 'local') {
          this.form.get('mon_credential_id').setValue(matchingCredential?.uuid || '');
        }
        if (callback) callback();
      }, err => {
        this.credentialList = [];
        if (this.form?.get('mon_credential_mode')?.value === 'local') {
          this.form.get('mon_credential_id').setValue('');
        }
      });
  }
}
