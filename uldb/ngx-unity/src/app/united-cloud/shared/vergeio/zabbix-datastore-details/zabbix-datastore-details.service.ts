import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { IpVersion, RxwebValidators } from '@rxweb/reactive-form-validators';
import { Observable } from 'rxjs';
import { DEVICE_BY_ID } from 'src/app/shared/api-endpoint.const';
import { DeviceMapping, NoWhitespaceValidator } from 'src/app/shared/app-utility/app-utility.service';
import { DeviceMonitoringType } from 'src/app/shared/SharedEntityTypes/devices-monitoring.type';

@Injectable()
export class ZabbixDatastoreDetailsService {

  constructor(private http: HttpClient,
    private builder: FormBuilder) { }

  // The datastore detail is the same resource shape served by the listing; GET and PUT
  // both reuse DEVICE_BY_ID, which maps VERGEIO_DATASTORE to customer/vergeio/datastores/{id}/.
  getDeviceDetails(deviceType: DeviceMapping, deviceId: string): Observable<VergeioDatastoreDetails> {
    return this.http.get<VergeioDatastoreDetails>(DEVICE_BY_ID(deviceType, deviceId));
  }

  updateDevice(deviceType: DeviceMapping, uuid: string, data: VergeioDatastoreDetails): Observable<VergeioDatastoreDetails> {
    return this.http.put<VergeioDatastoreDetails>(DEVICE_BY_ID(deviceType, uuid), data);
  }

  // Every datastore attribute is editable so mis-discovered data can be corrected. The
  // type-specific fields live under the resource's `data` object (same as the listing).
  buildDetailForm(d: VergeioDatastoreDetails): FormGroup {
    return this.builder.group({
      'name': [d.name, [Validators.required, NoWhitespaceValidator]],
      'management_ip': [d.management_ip, [NoWhitespaceValidator, RxwebValidators.ip({ version: IpVersion.AnyOne })]],
      'tier': [d.data?.tier, [NoWhitespaceValidator]],
      'capacity': [d.data?.capacity],
      'used': [d.data?.used],
      'used_pct': [d.data?.used_pct],
      'dedupe_ratio': [d.data?.dedupe_ratio]
    });
  }

  // Merge the edited values back into the discovered resource so untouched fields
  // (uuid, resource_type, monitoring, etc.) are preserved on save.
  buildPayload(view: VergeioDatastoreDetails, formValue: any): VergeioDatastoreDetails {
    view.name = formValue.name;
    view.management_ip = formValue.management_ip;
    view.data = Object.assign({}, view.data, {
      tier: formValue.tier,
      capacity: formValue.capacity,
      used: formValue.used,
      used_pct: formValue.used_pct,
      dedupe_ratio: formValue.dedupe_ratio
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

export interface VergeioDatastoreDetails {
  uuid: string;
  name: string;
  resource_type: string;
  management_ip: string;
  data: VergeioDatastoreData;
  monitoring?: DeviceMonitoringType;
}

export interface VergeioDatastoreData {
  tier: string;
  capacity: number;
  used: number;
  used_pct: number;
  dedupe_ratio: number;
}
