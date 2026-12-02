import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { EMPTY, Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { VERGEIO_VMS, ZABBIX_DEVICE_DATA_BY_DEVICE_TYPE } from 'src/app/shared/api-endpoint.const';
import { AppUtilityService, DeviceMapping } from 'src/app/shared/app-utility/app-utility.service';
import { Handle404Header } from 'src/app/app-http-interceptor';
import { DeviceMonitoringType } from 'src/app/shared/SharedEntityTypes/devices-monitoring.type';
import { PaginatedResult } from 'src/app/shared/SharedEntityTypes/paginated.type';
import { SearchCriteria } from 'src/app/shared/table-functionality/search-criteria';
import { TableApiServiceService } from 'src/app/shared/table-functionality/table-api-service.service';
import { DevicePopoverData } from '../../devices-popover/device-popover-data';

@Injectable()
export class VmsListVergeioService {

  constructor(private tableService: TableApiServiceService,
    private http: HttpClient,
    private utilService: AppUtilityService) { }

  getVMs(pcId: string, criteria: SearchCriteria): Observable<PaginatedResult<VergeioVmType>> {
    // Devices-level tab (no pcId) lists every VergeIO VM; the private-cloud tab scopes by cloud_uuid.
    const url = pcId ? `${VERGEIO_VMS()}?cloud_uuid=${pcId}` : VERGEIO_VMS();
    return this.tableService.getData<PaginatedResult<VergeioVmType>>(url, criteria);
  }

  convertToViewData(data: VergeioVmType[]): VergeioVmViewData[] {
    let viewData: VergeioVmViewData[] = [];
    data.forEach(d => {
      let a = new VergeioVmViewData();
      a.uuid = d.uuid;
      a.name = d.name ? d.name : 'NA';
      a.powerState = d.power_state ? d.power_state : 'NA';
      a.powerStateClass = this.getPowerStateClass(d.power_state);
      a.powerStatus = this.getPowerStatus(d.power_state);
      a.clusterId = d.cluster_id ? d.cluster_id : 'NA';
      a.hostId = d.host_id ? d.host_id : 'NA';
      a.cpuCores = d.data && d.data.cpu_cores != null ? d.data.cpu_cores.toString() : 'NA';
      a.ram = d.data && d.data.ram != null ? d.data.ram.toString() : 'NA';
      a.monitoring = d.monitoring;
      a.popOverDetails = new DevicePopoverData();
      a.popOverDetails.uptime = '0';
      a.popOverDetails.lastreboot = '0';
      // Mirror the VMware VM list monitoring-icon convention: a dynamic tooltip that
      // reflects the monitoring state (Configure / Enable / VM Statistics).
      a.isStatsButtonEnabled = true;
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

  getDeviceData(view: VergeioVmViewData): Observable<VergeioVmViewData> {
    if (!view.monitoring?.configured || !view.monitoring?.enabled) {
      return EMPTY;
    }
    return this.http.get<VergeioVmDeviceData>(ZABBIX_DEVICE_DATA_BY_DEVICE_TYPE(DeviceMapping.VERGEIO_VIRTUAL_MACHINE, view.uuid), { headers: Handle404Header }).pipe(
      map(res => {
        const data = res.device_data;
        view.deviceStatus = this.utilService.getDeviceStatus(data.status) || 'Unknown';
        const uptime = this.utilService.getDeviceUptime({ ...data, uptime: data.uptime != null ? data.uptime.toString() : null });
        view.popOverDetails.uptime = uptime || '0';
        view.popOverDetails.status = data.status;
        view.popOverDetails.lastreboot = data.last_rebooted ? (Number(data.last_rebooted) * 1000).toString() : null;
        return view;
      })
    );
  }

  private getPowerStateClass(state: string): string {
    switch ((state || '').toLowerCase()) {
      case 'running': return 'text-success';
      case 'stopped': return 'text-danger';
      default: return 'text-muted';
    }
  }

  // Map the raw power state to the shared Up/Down/Unknown status so the Power State
  // column renders the same green/red/grey dot as the other cloud VM lists.
  private getPowerStatus(state: string): string {
    switch ((state || '').toLowerCase()) {
      case 'running': return 'Up';
      case 'stopped': return 'Down';
      default: return 'Unknown';
    }
  }
}

export interface VergeioVmType {
  uuid: string;
  name: string;
  resource_type: string;
  power_state: string;
  cluster_id: string;
  host_id: string;
  data: VergeioVmData;
  monitoring: DeviceMonitoringType;
}

export interface VergeioVmData {
  cpu_cores: number;
  ram: number;
}

export interface VergeioVmDeviceData {
  device_data: {
    status: string;
    uptime: number | string;
    last_rebooted: string;
  };
}

export class VergeioVmViewData {
  uuid: string;
  name: string;
  powerState: string;
  powerStateClass: string;
  powerStatus: string;
  clusterId: string;
  hostId: string;
  cpuCores: string;
  ram: string;
  monitoring: DeviceMonitoringType;
  deviceStatus: string;
  popOverDetails: DevicePopoverData;
  statsTooltipMessage: string;
  isStatsButtonEnabled: boolean = false;
}
