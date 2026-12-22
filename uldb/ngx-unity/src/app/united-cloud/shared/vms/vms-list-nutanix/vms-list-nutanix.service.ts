import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { FormBuilder } from '@angular/forms';
import { EMPTY, Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { Handle404Header } from 'src/app/app-http-interceptor';
import { MANAGEMENT_NOT_ENABLED_MESSAGE } from 'src/app/app-constants';
import { DeviceMonitoringType } from 'src/app/shared/SharedEntityTypes/devices-monitoring.type';
import { NutanixVMType } from 'src/app/shared/SharedEntityTypes/nutanix.type';
import { PaginatedResult } from 'src/app/shared/SharedEntityTypes/paginated.type';
import { TableColumnMapping } from 'src/app/shared/SharedEntityTypes/unity-utils.type';
import { GET_VM_LIST_BY_PLATFORM, NUTANIX_VIRTUAL_MACHINES, ZABBIX_DEVICE_DATA_BY_DEVICE_TYPE } from 'src/app/shared/api-endpoint.const';
import { AppUtilityService, DeviceMapping, PlatFormMapping } from 'src/app/shared/app-utility/app-utility.service';
import { SearchCriteria } from 'src/app/shared/table-functionality/search-criteria';
import { TableApiServiceService } from 'src/app/shared/table-functionality/table-api-service.service';
import { UserInfoService } from 'src/app/shared/user-info.service';
import { DevicePopoverData } from '../../devices-popover/device-popover-data';

@Injectable()
export class VmsListNutanixService {
  
  constructor(private tableService: TableApiServiceService,    
    private builder: FormBuilder,
    private user: UserInfoService,
    private http: HttpClient,
    private utilService: AppUtilityService) { }

  getVMs(pcId:string, criteria: SearchCriteria): Observable<PaginatedResult<NutanixVMType>> {
    return this.tableService.getData<PaginatedResult<NutanixVMType>>(NUTANIX_VIRTUAL_MACHINES(pcId), criteria);
  }

  getAllNutanixVms(criteria: SearchCriteria) {
    return this.tableService.getData<PaginatedResult<NutanixVMType>>(GET_VM_LIST_BY_PLATFORM(PlatFormMapping.NUTANIX), criteria);
  }

  converToViewData(data: NutanixVMType[]): NutanixVMViewData[] {
    let viewData: NutanixVMViewData[] = [];
    data.map(d => {
      let a = new NutanixVMViewData();
      a.id = d.id;
      a.uuid = d.uuid;
      a.name = d.name;
      a.hostName = d.host_name;
      a.ipAddress = d.ip_address ? d.ip_address[0]: 'NA';
      a.cores = d.cores ? d.cores.toString() : 'NA';
      a.totalStorage = d.total_storage ? d.total_storage : 'NA';
      a.usedStorage = d.used_storage ? d.used_storage : 'NA';
      a.freeStoragePct = d.free_storage_pct ? d.free_storage_pct : 'NA';
      a.cpuUsage = d.cpu_usage ? d.cpu_usage : 'NA';
      a.memoryUsage = d.memory_usage ? d.memory_usage : 'NA';

      const hasIp = d.ip_address && d.ip_address.length ? true : false;
      if (!this.user.isManagementEnabled) {
        a.fileManagerEnabled = false;
        a.fileManagerMsg = MANAGEMENT_NOT_ENABLED_MESSAGE();
      } else if (!hasIp) {
        a.fileManagerEnabled = false;
        a.fileManagerMsg = 'IP Address not Available';
      } else if (d.power_state != 'on') {
        a.fileManagerEnabled = false;
        a.fileManagerMsg = 'VM is Down';
      } else {
        a.fileManagerEnabled = true;
        a.fileManagerMsg = 'File Manager';
      }

      a.monitoring = d.monitoring;
      a.popOverDetails = new DevicePopoverData();
      a.popOverDetails.uptime = '0';
      a.popOverDetails.lastreboot = '0';
      if (!d.monitoring || !d.monitoring.configured) {
        a.deviceStatus = 'Not Configured';
        a.statsTooltipMessage = 'Configure Monitoring';
      } else if (!d.monitoring.enabled) {
        a.deviceStatus = this.utilService.getDeviceStatus('-2');
        a.statsTooltipMessage = 'Enable monitoring';
      } else {
        a.deviceStatus = this.utilService.getDeviceStatus('-1');
        a.statsTooltipMessage = 'VM Statistics';
      }
      viewData.push(a);
    });
    return viewData;
  }

  getDeviceData(view: NutanixVMViewData): Observable<NutanixVMViewData> {
    if (!view.monitoring?.configured || !view.monitoring?.enabled) {
      return EMPTY;
    }
    return this.http.get<NutanixVMDeviceData>(ZABBIX_DEVICE_DATA_BY_DEVICE_TYPE(DeviceMapping.NUTANIX_VIRTUAL_MACHINE, view.id), { headers: Handle404Header }).pipe(
      map(res => {
        const data = res?.device_data;
        if (data) {
          view.deviceStatus = this.utilService.getDeviceStatus(data.status) || 'Unknown';
          view.popOverDetails.uptime = this.utilService.getDeviceUptime({ ...data, uptime: data.uptime != null ? data.uptime.toString() : null }) || '0';
          view.popOverDetails.status = data.status;
          view.popOverDetails.lastreboot = data.last_rebooted ? (Number(data.last_rebooted) * 1000).toString() : null;
        }
        return view;
      }),
      // Monitoring data not available for this VM: keep its status as Unknown and carry on with the other VMs.
      catchError(() => of(view))
    );
  }
  
  buildColumnSelectionForm(columns: TableColumnMapping[]) {
    return this.builder.group({
      'columns': [columns],
    });
  }
}

export interface NutanixVMDeviceData {
  device_data: {
    status: string;
    uptime: number | string;
    last_rebooted: string;
  };
}

export class NutanixVMViewData {
  constructor(){}
  name: string;
  id: string;
  uuid: string;
  cluster: string;
  powerState: string;
  hostName: string;
  hostUUID: string;
  ipAddress: string;
  cores: string;
  memoryCapacity: string;
  totalStorage: string;
  usedStorage: string;
  cpuUsage: string;
  memoryUsage: string;
  controllerReadIops: string;
  controllerWriteIops: string;
  controllerBandwidth: string;
  controllerAvgLatency: string;
  flashMode: boolean;
  freeStoragePct: string;
  status?: string;
  monitoring?: DeviceMonitoringType;
  fileManagerEnabled: boolean;
  fileManagerMsg: string;
  deviceStatus: string;
  popOverDetails: DevicePopoverData;
  statsTooltipMessage: string;
}