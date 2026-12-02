import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { IpVersion, RxwebValidators } from '@rxweb/reactive-form-validators';
import { Observable } from 'rxjs';
import { DEVICE_BY_ID } from 'src/app/shared/api-endpoint.const';
import { DeviceMapping, NoWhitespaceValidator } from 'src/app/shared/app-utility/app-utility.service';
import { DeviceMonitoringType } from 'src/app/shared/SharedEntityTypes/devices-monitoring.type';

@Injectable()
export class ZabbixClusterDetailsService {

  constructor(private http: HttpClient,
    private builder: FormBuilder) { }

  // The cluster detail is the same resource shape served by the listing; GET and PUT
  // both reuse DEVICE_BY_ID, which maps VERGEIO_CLUSTER to customer/vergeio/clusters/{id}/.
  getDeviceDetails(deviceType: DeviceMapping, deviceId: string): Observable<VergeioClusterDetails> {
    return this.http.get<VergeioClusterDetails>(DEVICE_BY_ID(deviceType, deviceId));
  }

  updateDevice(deviceType: DeviceMapping, uuid: string, data: VergeioClusterDetails): Observable<VergeioClusterDetails> {
    return this.http.put<VergeioClusterDetails>(DEVICE_BY_ID(deviceType, uuid), data);
  }

  // Every cluster attribute is editable so mis-discovered data can be corrected. The
  // type-specific fields live under the resource's `data` object (same as the listing).
  buildDetailForm(d: VergeioClusterDetails): FormGroup {
    return this.builder.group({
      'name': [d.name, [Validators.required, NoWhitespaceValidator]],
      'management_ip': [d.management_ip, [NoWhitespaceValidator, RxwebValidators.ip({ version: IpVersion.AnyOne })]],
      'default_cpu': [d.data?.default_cpu, [NoWhitespaceValidator]],
      'cores_per_unit': [d.data?.cores_per_unit],
      'ram_per_unit': [d.data?.ram_per_unit],
      'max_ram_per_vm': [d.data?.max_ram_per_vm],
      'enabled': [d.data?.enabled]
    });
  }

  // Merge the edited values back into the discovered resource so untouched fields
  // (uuid, resource_type, monitoring, etc.) are preserved on save.
  buildPayload(view: VergeioClusterDetails, formValue: any): VergeioClusterDetails {
    view.name = formValue.name;
    view.management_ip = formValue.management_ip;
    view.data = Object.assign({}, view.data, {
      default_cpu: formValue.default_cpu,
      cores_per_unit: formValue.cores_per_unit,
      ram_per_unit: formValue.ram_per_unit,
      max_ram_per_vm: formValue.max_ram_per_vm,
      enabled: formValue.enabled
    });
    return view;
  }

  resetDetailFormErrors() {
    return {
      'name': '',
      'management_ip': ''
    };
  }

  detailFormValidationMessages = {
    'name': {
      'required': 'Name is required'
    },
    'management_ip': {
      'ip': 'Invalid IP'
    }
  };
}

export interface VergeioClusterDetails {
  uuid: string;
  name: string;
  resource_type: string;
  management_ip: string;
  data: VergeioClusterData;
  monitoring?: DeviceMonitoringType;
}

export interface VergeioClusterData {
  default_cpu: string;
  cores_per_unit: number;
  ram_per_unit: number;
  max_ram_per_vm: number;
  enabled: boolean;
}
