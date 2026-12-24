import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { IpVersion, RxwebValidators } from '@rxweb/reactive-form-validators';
import { forkJoin, Observable, Subject } from 'rxjs';
import { map } from 'rxjs/operators';
import { DeviceMonitoringResponseType, DeviceMonitoringType } from 'src/app/shared/SharedEntityTypes/devices-monitoring.type';
import { MonitoringTemplate } from 'src/app/shared/SharedEntityTypes/monitoring-templates.type';
import { DEVICE_BY_ID, GET_AGENT_CONFIGURATIONS, GET_DEVICE_MONITORING_BY_DEVICE_TYPE, MONITORING_CONFIGURATION_BY_DEVICE_TYPE, TENANT_TEMPLATES, TOGGLE_MONITORING_BY_DEVICE_TYPE } from 'src/app/shared/api-endpoint.const';
import { AuthLevelMapping, DeviceMapping, NoWhitespaceValidator, SNMPVersionMapping } from 'src/app/shared/app-utility/app-utility.service';
import { SNMPCrudType } from '../entities/snmp-crud.type';
import { DeviceDiscoveryAgentConfigurationType } from 'src/app/unity-setup/unity-setup-on-boarding/advanced-discovery-connectivity/agent-config.type';

// Nutanix resources with API monitoring only: their hosts are discovered through the Nutanix account.
export const NUTANIX_RESOURCE_TYPES: DeviceMapping[] = [
  DeviceMapping.NUTANIX_CLUSTER,
  DeviceMapping.NUTANIX_HOST,
  DeviceMapping.NUTANIX_STORAGE_POOL,
  DeviceMapping.NUTANIX_STORAGE_CONTAINER,
  DeviceMapping.NUTANIX_DISK
];

@Injectable({
  providedIn: 'root'
})
export class DevicesMonitoringConfigService {
  private monitoringAnnouncedSource = new Subject<string>();
  monitoringAnnounced$ = this.monitoringAnnouncedSource.asObservable();

  form: FormGroup;
  private _preservedIpAddress: string = '';
  constructor(private builder: FormBuilder,
    private http: HttpClient) { }

  getDeviceMonitoring(deviceId: string, deviceType: DeviceMapping) {
    return this.http.get<DeviceMonitoringResponseType>(GET_DEVICE_MONITORING_BY_DEVICE_TYPE(deviceType, deviceId));
  }

  getMonitoringConfig(deviceId: string, deviceType: DeviceMapping): Observable<SNMPCrudType> {
    return this.http.get<SNMPCrudType>(MONITORING_CONFIGURATION_BY_DEVICE_TYPE(deviceType, deviceId));
  }

  getDeviceDetails(deviceId: string, deviceType: DeviceMapping): Observable<any> {
    return this.http.get<any>(DEVICE_BY_ID(deviceType, deviceId));
  }

  getCollectors() {
    const params = new HttpParams().set('page_size', '0');
    return this.http.get<DeviceDiscoveryAgentConfigurationType[]>(GET_AGENT_CONFIGURATIONS(), { params: params });
  }

  getCredentials(type: string): Observable<any> {
    return this.http.get<any>(`/customer/unity_discovery/credential/?page_size=0&type=${type}`);
  }

  getSnmpCredentials(): Observable<any[]> {
    return forkJoin([
      this.getCredentials('SNMPv1'),
      this.getCredentials('SNMPv2'),
      this.getCredentials('SNMPv3')
    ]).pipe(map(responses => responses.reduce((credentials, response) => {
      const result = response?.results || response || [];
      return credentials.concat(result);
    }, [])));
  }

  monitoringEnabled() {
    this.monitoringAnnouncedSource.next(null);
  }

  private getRawValue(obj: SNMPCrudType) {
    // let obj = <SNMPCrudType>this.form.getRawValue();
    let formData: SNMPCrudType = {
      connection_type: obj.connection_type,
      ip_address: obj.ip_address,
      snmp_version: obj.snmp_version,
      snmp_authlevel: '',
      snmp_community: '',
      snmp_authname: '',
      snmp_authpass: '',
      snmp_authalgo: '',
      snmp_cryptoalgo: '',
      snmp_cryptopass: '',
      mtp_templates: obj.mtp_templates,
      ...(obj.collector && {
        collector: {
          name: obj?.collector ? obj?.collector.name : '',
          uuid: obj?.collector ? obj?.collector.uuid : ''
        }
      })
    };
    switch (obj.snmp_version) {
      case SNMPVersionMapping.V1:
      case SNMPVersionMapping.V2C:
        formData.snmp_community = obj.snmp_community;
        break;
      case SNMPVersionMapping.V3:
        formData.snmp_authlevel = obj.snmp_authlevel;
        break;
    }
    switch (obj.snmp_authlevel) {
      case AuthLevelMapping.AuthPriv:
        formData.snmp_cryptoalgo = obj.snmp_cryptoalgo;
        formData.snmp_cryptopass = obj.snmp_cryptopass;
      case AuthLevelMapping.AuthNoPriv:
        formData.snmp_authname = obj.snmp_authname;
        formData.snmp_authpass = obj.snmp_authpass;
        formData.snmp_authalgo = obj.snmp_authalgo;
        break;
      case AuthLevelMapping.NoAuthNoPriv:
        formData.snmp_authname = obj.snmp_authname;
        break;
      default:
        break;
    }
    return formData;
  }

  buildForm(obj: SNMPCrudType, deviceType?: string, onPublicCloudVmConfig?: boolean, devicePlatform?: string) {
    if (deviceType === DeviceMapping.VERGEIO_VIRTUAL_MACHINE || deviceType === DeviceMapping.VERGEIO_CLUSTER || deviceType === DeviceMapping.VERGEIO_DATASTORE || deviceType === DeviceMapping.VERGEIO_NETWORK || NUTANIX_RESOURCE_TYPES.includes(deviceType as DeviceMapping)) {
      this.form = this.builder.group({
        connection_type: ['API', [Validators.required, NoWhitespaceValidator]]
      });
      return this.form;
    }
    //TODO:Remove after server side fixed
    if (obj?.mon_connection_type === 'SSH' || obj?.mon_connection_type === 'WinRM') {
      this.form = this.builder.group({
        connection_type: [{ value: obj.mon_connection_type, disabled: false }, Validators.required],
        host_ip: [obj.ip_address || '', [Validators.required, NoWhitespaceValidator, RxwebValidators.ip({ version: IpVersion.AnyOne })]],
        mon_port: [obj.mon_port || (obj.mon_connection_type === 'SSH' ? 22 : 5985)],
        mon_credential_mode: [obj.mon_credential_mode || 'local', Validators.required],
        mon_credential_id: [obj.mon_credential_id || ''],
        mon_username: [obj.mon_username || ''],
        mon_password: [''],
        mtp_templates: [obj.mtp_templates || []]
      });
      return this.form;
    }
    if (obj) {
      obj = this.getRawValue(obj);
    }
    this.form = this.builder.group({});
    if (deviceType == 'Azure VM' || deviceType == 'Viptela' || deviceType == 'Meraki' || deviceType == 'RFID Reader') {
      this.form.addControl('connection_type', new FormControl({ value: (obj && obj.connection_type) ? obj.connection_type : 'API', disabled: false }, [Validators.required, NoWhitespaceValidator]));
    } else {
      this.form.addControl('connection_type', new FormControl({ value: (obj && obj.connection_type) ? obj.connection_type : 'SNMP', disabled: false }, [Validators.required, NoWhitespaceValidator]));
    }
    if (this.form.get('connection_type').value == 'SNMP') {
      this.form.addControl('mtp_templates', new FormControl(obj && obj.mtp_templates ? obj.mtp_templates : [], [Validators.required]));
      this.form.addControl('ip_address', new FormControl({ value: (obj && obj.ip_address) ? obj.ip_address : '', disabled: false }, [Validators.required, NoWhitespaceValidator, RxwebValidators.ip({ version: IpVersion.AnyOne })]))
      if (obj && obj.ip_address) {
        switch (obj.snmp_version) {
          case SNMPVersionMapping.V1:
          case SNMPVersionMapping.V2C:
            this.addV1_V2Field(obj);
          case SNMPVersionMapping.V3:
          default:
            this.addSnmpField(obj);
            break;
        }

        if (obj.snmp_authlevel) {
          this.addAuthLevelField(obj);
        }
        switch (obj.snmp_authlevel) {
          /**
           * NOTE: No need of `break` here, AuthPriv requires the next 2 case controls
           */
          case AuthLevelMapping.AuthPriv:
            this.addCryptoFields(obj);
          case AuthLevelMapping.AuthNoPriv:
            this.addAuthFields(obj);
            break;
          case AuthLevelMapping.NoAuthNoPriv:
            this.addAuthNameField(obj);
            break;
          default:
            break;
        }
      } else {
        this.addSnmpField();
      }
    } else if (this.form.get('connection_type').value == 'Agent') {
      this.form.addControl('ip_address', new FormControl({ value: (obj && obj.ip_address) ? obj.ip_address : '', disabled: false }, [Validators.required, NoWhitespaceValidator, RxwebValidators.ip({ version: IpVersion.AnyOne })]));
      this.form.addControl('mtp_templates', new FormControl(obj && obj.mtp_templates ? obj.mtp_templates : [], [Validators.required]));
    } else if (this.form.get('connection_type').value == 'API' && devicePlatform === 'Dell Storage') {
      this.form.addControl('host_url', new FormControl({ value: (obj && obj.host_url) ? obj.host_url : '', disabled: false }, [Validators.required, NoWhitespaceValidator]));
      this.form.addControl('username', new FormControl({ value: (obj && obj.username) ? obj.username : '', disabled: false }, [Validators.required, NoWhitespaceValidator]));
      this.form.addControl('password', new FormControl({ value: (obj && obj.password) ? obj.password : '', disabled: false }, [Validators.required, NoWhitespaceValidator]));
      this.form.addControl('port', new FormControl({ value: (obj && obj.port) ? obj.port : '', disabled: false }, [NoWhitespaceValidator]));
    }
    if (onPublicCloudVmConfig && (this.form.get('connection_type').value == 'SNMP' || this.form.get('connection_type').value == 'Agent')) {
      this.form.addControl('collector', this.builder.group({
        uuid: [obj?.collector ? obj.collector.uuid : '', [Validators.required]]
      }));
    }
    return this.form;
  }

  private addSnmpField(val?: SNMPCrudType) {
    this.form.addControl('snmp_version', new FormControl(val && val.snmp_version ? val.snmp_version : '',
      [NoWhitespaceValidator, Validators.required]));
  }

  private removeSnmpField() {
    this.form.get('snmp_version') ? this.form.removeControl('snmp_version') : null;
  }

  private addV1_V2Field(val?: SNMPCrudType) {
    this.form.get('snmp_community') ? null : this.form.addControl('snmp_community', new FormControl(val && val.snmp_community ? val.snmp_community : '',
      [NoWhitespaceValidator, Validators.required]));
  }

  private removeV1_V2Field() {
    this.form.get('snmp_community') ? this.form.removeControl('snmp_community') : null;
  }

  private addAuthLevelField(val?: SNMPCrudType) {
    this.form.get('snmp_authlevel') ? null : this.form.addControl('snmp_authlevel', new FormControl(val && val.snmp_authlevel ? val.snmp_authlevel : '',
      [NoWhitespaceValidator, Validators.required]));
  }

  private removeAuthLevelField() {
    this.form.get('snmp_authlevel') ? this.form.removeControl('snmp_authlevel') : null;
    this.removeAuthFields();
    this.removeCryptoFields();
  }

  private addAuthNameField(val?: SNMPCrudType) {
    this.form.get('snmp_authname') ? null :
      this.form.addControl('snmp_authname', new FormControl(val && val.snmp_authname ? val.snmp_authname : '', [NoWhitespaceValidator, Validators.required]));
  }

  private removeAuthNameField() {
    this.form.get('snmp_authname') ? this.form.removeControl('snmp_authname') : null;
  }

  private addAuthFields(val?: SNMPCrudType) {
    this.form.get('snmp_authalgo') ? null :
      this.form.addControl('snmp_authalgo', new FormControl(val && val.snmp_authalgo ? val.snmp_authalgo : '', [NoWhitespaceValidator, Validators.required]));
    this.form.get('snmp_authpass') ? null :
      this.form.addControl('snmp_authpass', new FormControl('', [NoWhitespaceValidator, Validators.required]));
    this.form.get('snmp_authname') ? null :
      this.form.addControl('snmp_authname', new FormControl(val && val.snmp_authname ? val.snmp_authname : '', [NoWhitespaceValidator, Validators.required]));
  }

  private removeAuthFields() {
    this.form.get('snmp_authalgo') ? this.form.removeControl('snmp_authalgo') : null;
    this.form.get('snmp_authpass') ? this.form.removeControl('snmp_authpass') : null;
    this.form.get('snmp_authname') ? this.form.removeControl('snmp_authname') : null;
  }

  private addCryptoFields(val?: SNMPCrudType) {
    this.form.get('snmp_cryptoalgo') ? null : this.form.addControl('snmp_cryptoalgo', new FormControl(val && val.snmp_cryptoalgo ? val.snmp_cryptoalgo : '',
      [NoWhitespaceValidator, Validators.required]));
    this.form.get('snmp_cryptopass') ? null : this.form.addControl('snmp_cryptopass', new FormControl('',
      [NoWhitespaceValidator, Validators.required]));
  }

  private removeCryptoFields() {
    this.form.get('snmp_cryptoalgo') ? this.form.removeControl('snmp_cryptoalgo') : null;
    this.form.get('snmp_cryptopass') ? this.form.removeControl('snmp_cryptopass') : null;
  }

  private addStorageAPIFields(val?: SNMPCrudType) {
    this.form.get('host_url') ? null : this.form.addControl('host_url', new FormControl(val && val.host_url ? val.host_url : '',
      [NoWhitespaceValidator, Validators.required]));
    this.form.get('username') ? null : this.form.addControl('username', new FormControl(val && val.username ? val.username : '',
      [NoWhitespaceValidator, Validators.required]));
    this.form.get('password') ? null : this.form.addControl('password', new FormControl(val && val.password ? val.password : '',
      [NoWhitespaceValidator, Validators.required]));
    this.form.get('port') ? null : this.form.addControl('port', new FormControl(val && val.port ? val.port : '',
      [NoWhitespaceValidator]));
  }

  setSnmpFields() {
    this.removeStorageAPIFields();
    this.addIpandtemplateField();
    this.addSnmpField();
  }

  setV3Fields() {
    this.removeV1_V2Field();
    this.addAuthLevelField();
    return this.form;
  }

  setV1_V2Fields() {
    this.addV1_V2Field();
    this.removeAuthLevelField();
    this.removeAuthNameField();
    this.removeAuthFields();
    this.removeCryptoFields();
    return this.form;
  }

  setNoAuthNoPrivFields() {
    this.removeAuthFields();
    this.removeCryptoFields();
    this.addAuthNameField();
    return this.form;
  }

  setAtuhNoPrivFields() {
    this.removeAuthNameField();
    this.removeCryptoFields();
    this.addAuthFields();
    return this.form;
  }

  setAuthPrivFields() {
    this.removeAuthNameField();
    this.addAuthFields();
    this.addCryptoFields();
    return this.form;
  }

  setAgentField() {
    this.addIpandtemplateField();
    this.removeSnmpField();
    this.removeV1_V2Field();
    this.removeAuthLevelField();
    this.removeStorageAPIFields();
    return this.form;
  }

  setHTTPField() {
    this.addIpandtemplateField();
    this.removeSnmpField();
    this.removeV1_V2Field();
    this.removeAuthLevelField();
    this.removeStorageAPIFields();
    return this.form;
  }

  setAPIField() {
    this.removeIpAndTemplateField();
    this.removeSnmpField();
    this.removeV1_V2Field();
    this.removeAuthLevelField();
    this.removeStorageAPIFields();
    return this.form;
  }

  setStorageAPIFields() {
    this.addStorageAPIFields();
    this.removeIpAndTemplateField();
    this.removeSnmpField();
    this.removeV1_V2Field();
    this.removeAuthLevelField();
    return this.form;
  }

  removeStorageAPIFields() {
    this.form.get('host_url') ? this.form.removeControl('host_url') : null;
    this.form.get('username') ? this.form.removeControl('username') : null;
    this.form.get('password') ? this.form.removeControl('password') : null;
    this.form.get('port') ? this.form.removeControl('port') : null;
  }

  setSshWinRmFields(connectionType: 'SSH' | 'WinRM') {
    this.removeSnmpField();
    this.removeV1_V2Field();
    this.removeAuthLevelField();
    this.removeAuthNameField();
    this.removeAuthFields();
    this.removeCryptoFields();
    this.removeStorageAPIFields();
    this._preservedIpAddress = this.form.get('ip_address')?.value || '';
    this.form.get('ip_address') ? this.form.removeControl('ip_address') : null;
    // this.form.get('mtp_templates') ? this.form.removeControl('mtp_templates') : null;

    this.form.get('connection_type')?.setValue(connectionType, { emitEvent: false });

    if (!this.form.get('host_ip')) {
      this.form.addControl('host_ip', new FormControl('', [
        Validators.required,
        NoWhitespaceValidator,
        RxwebValidators.ip({ version: IpVersion.AnyOne })
      ]));
    }
    if (!this.form.get('mon_port')) {
      this.form.addControl('mon_port', new FormControl(connectionType === 'SSH' ? 22 : 5985));
    } else {
      this.form.get('mon_port').setValue(connectionType === 'SSH' ? 22 : 5985);
    }
    if (!this.form.get('mon_credential_mode')) {
      this.form.addControl('mon_credential_mode', new FormControl('local', [Validators.required]));
    }
    if (!this.form.get('mon_credential_id')) {
      this.form.addControl('mon_credential_id', new FormControl(''));
    }
    if (!this.form.get('mon_username')) {
      this.form.addControl('mon_username', new FormControl(''));
    }
    if (!this.form.get('mon_password')) {
      this.form.addControl('mon_password', new FormControl(''));
    }
    return this.form;
  }

  clearSshWinRmFields() {
    ['host_ip', 'mon_port', 'mon_credential_mode', 'mon_credential_id', 'mon_username', 'mon_password']
      .forEach(ctrl => {
        this.form.get(ctrl) ? this.form.removeControl(ctrl) : null;
      });

    if (!this.form.get('ip_address')) {
      this.form.addControl('ip_address', new FormControl(this._preservedIpAddress || '', [
        Validators.required,
        NoWhitespaceValidator,
        RxwebValidators.ip({ version: IpVersion.AnyOne })
      ]));
    }
    // if (!this.form.get('mtp_templates')) {
    //   this.form.addControl('mtp_templates', new FormControl([], [Validators.required]));
    // }
  }

  addIpandtemplateField() {
    if (!this.form.get('ip_address')) {
      this.form.addControl('ip_address', new FormControl({ value: '', disabled: false }, [Validators.required, NoWhitespaceValidator, RxwebValidators.ip({ version: IpVersion.AnyOne })]));
    }
    if (!this.form.get('mtp_templates')) {
      this.form.addControl('mtp_templates', new FormControl([], [Validators.required]));
    }
  }

  removeIpAndTemplateField() {
    this.form.removeControl('ip_address');
    this.form.removeControl('mtp_templates');
  }

  resetFormErrors() {
    return {
      'ip_address': '',
      'snmp_version': '',
      'snmp_community': '',
      'snmp_authlevel': '',
      'snmp_authname': '',
      'snmp_authpass': '',
      'snmp_authalgo': '',
      'snmp_cryptopass': '',
      'snmp_cryptoalgo': '',
      'mtp_templates': '',
      'collector': {
        'uuid': ''
      },
      'host_ip': '',
      'mon_port': '',
      'mon_credential_mode': '',
      'mon_credential_id': '',
      'mon_username': '',
      'mon_password': '',
      'host_url': '',
      'username': '',
      'password': '',
      'port': '',
    }
  }

  switchValidationMessages = {
    'ip_address': {
      'required': 'IP is required',
      'ip': 'Invalid IP'
    },
    'snmp_version': {
      'required': 'SNMP Protocol Version is required',
    },
    'snmp_community': {
      'required': 'SNMP String is required',
    },
    'snmp_authlevel': {
      'required': 'Auth Level is required'
    },
    'snmp_authname': {
      'required': 'Auth Username is required'
    },
    'snmp_authpass': {
      'required': 'Auth Password is required'
    },
    'snmp_authalgo': {
      'required': 'Auth Algorithm is required'
    },
    'snmp_cryptopass': {
      'required': 'Crypto Password is required'
    },
    'snmp_cryptoalgo': {
      'required': 'Crypto Algorithm is required'
    },
    'mtp_templates': {
      'required': 'Templates are required'
    },
    'collector': {
      'uuid': {
        'required': 'Collector is required'
      }
    },
    'host_ip': {
      'required': 'Host IP is required',
      'ip': 'Invalid IP'
    },
    'mon_credential_id': {
      'required': 'Please select a credential'
    },
    'mon_username': {
      'required': 'Username is required'
    },
    'mon_password': {
      'required': 'Password is required'
    },
    'host_url': {
      'required': 'Host URL is required',
    },
    'username': {
      'required': 'Username is required'
    },
    'password': {
      'required': 'Password is required'
    },
    'port': {
      'required': 'Port should be a valid'
    },
  }

  enableMonitoring(deviceId: string, deviceType: DeviceMapping, data: SNMPCrudType): Observable<SNMPCrudType> {
    return this.http.post<SNMPCrudType>(MONITORING_CONFIGURATION_BY_DEVICE_TYPE(deviceType, deviceId), data);
  }

  updateMonitoring(deviceId: string, deviceType: DeviceMapping, data: SNMPCrudType): Observable<SNMPCrudType> {
    return this.http.put<SNMPCrudType>(MONITORING_CONFIGURATION_BY_DEVICE_TYPE(deviceType, deviceId), data);
  }

  deleteMonitoring(deviceId: string, deviceType: DeviceMapping): Observable<SNMPCrudType> {
    return this.http.delete<SNMPCrudType>(MONITORING_CONFIGURATION_BY_DEVICE_TYPE(deviceType, deviceId));
  }

  toggleMonitoring(deviceId: string, deviceType: DeviceMapping, enabled: boolean) {
    return this.http.request<SNMPCrudType>('put', TOGGLE_MONITORING_BY_DEVICE_TYPE(deviceType, deviceId, enabled));
  }

  getTemplates() {
    return this.http.get<MonitoringTemplate[]>(TENANT_TEMPLATES());
  }

  toggleSNMPTraps(deviceId: string, enabled: boolean) {
    let action = enabled ? 'disable' : 'enable';
    return this.http.request<SNMPCrudType>('put', `customer/storagedevices/${deviceId}/snmptrap/${action}/`);
  }
}
