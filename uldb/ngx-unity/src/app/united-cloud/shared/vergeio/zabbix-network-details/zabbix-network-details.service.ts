import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { IpVersion, RxwebValidators } from '@rxweb/reactive-form-validators';
import { Observable } from 'rxjs';
import { DEVICE_BY_ID } from 'src/app/shared/api-endpoint.const';
import { DeviceMapping, NoWhitespaceValidator } from 'src/app/shared/app-utility/app-utility.service';
import { DeviceMonitoringType } from 'src/app/shared/SharedEntityTypes/devices-monitoring.type';

@Injectable()
export class ZabbixNetworkDetailsService {

  constructor(private http: HttpClient,
    private builder: FormBuilder) { }

  // The network detail is the same resource shape served by the listing; GET and PUT
  // both reuse DEVICE_BY_ID, which maps VERGEIO_NETWORK to customer/vergeio/networks/{id}/.
  getDeviceDetails(deviceType: DeviceMapping, deviceId: string): Observable<VergeioNetworkDetails> {
    return this.http.get<VergeioNetworkDetails>(DEVICE_BY_ID(deviceType, deviceId));
  }

  updateDevice(deviceType: DeviceMapping, uuid: string, data: VergeioNetworkDetails): Observable<VergeioNetworkDetails> {
    return this.http.put<VergeioNetworkDetails>(DEVICE_BY_ID(deviceType, uuid), data);
  }

  // Every network attribute is editable so mis-discovered data can be corrected. The
  // type-specific fields live under the resource's `data` object (same as the listing).
  buildDetailForm(d: VergeioNetworkDetails): FormGroup {
    return this.builder.group({
      'name': [d.name, [Validators.required, NoWhitespaceValidator]],
      'management_ip': [d.management_ip, [NoWhitespaceValidator, RxwebValidators.ip({ version: IpVersion.AnyOne })]],
      'type': [d.data?.type, [NoWhitespaceValidator]],
      'network': [d.data?.network, [NoWhitespaceValidator]],
      'layer2_type': [d.data?.layer2_type, [NoWhitespaceValidator]],
      'layer2_id': [d.data?.layer2_id],
      'mtu': [d.data?.mtu],
      'dhcp_enabled': [d.data?.dhcp_enabled]
    });
  }

  // Merge the edited values back into the discovered resource so untouched fields
  // (uuid, resource_type, monitoring, etc.) are preserved on save.
  buildPayload(view: VergeioNetworkDetails, formValue: any): VergeioNetworkDetails {
    view.name = formValue.name;
    view.management_ip = formValue.management_ip;
    view.data = Object.assign({}, view.data, {
      type: formValue.type,
      network: formValue.network,
      layer2_type: formValue.layer2_type,
      layer2_id: formValue.layer2_id,
      mtu: formValue.mtu,
      dhcp_enabled: formValue.dhcp_enabled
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

export interface VergeioNetworkDetails {
  uuid: string;
  name: string;
  resource_type: string;
  management_ip: string;
  data: VergeioNetworkData;
  monitoring?: DeviceMonitoringType;
}

export interface VergeioNetworkData {
  type: string;
  network: string;
  layer2_type: string;
  layer2_id: number;
  mtu: number;
  dhcp_enabled: boolean;
}
