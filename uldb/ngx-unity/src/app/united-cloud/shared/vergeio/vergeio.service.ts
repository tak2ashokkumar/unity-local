import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { PRIVATE_CLOUD_WIDGET_DATA, VERGEIO_MANAGED_ACCOUNT_BY_ID, VERGEIO_COMPONENT_SUMMARY } from 'src/app/shared/api-endpoint.const';
import { DeviceMonitoringType } from 'src/app/shared/SharedEntityTypes/devices-monitoring.type';
import { PrivateCloudColocationCloudType, PrivateCloudRemoteWebAccessType } from 'src/app/shared/SharedEntityTypes/private-cloud.type';
import { AppUtilityService } from 'src/app/shared/app-utility/app-utility.service';
import { UsageData } from '../entities/usage-data.type';

@Injectable()
export class VergeioService {

  constructor(private http: HttpClient,
    private utilService: AppUtilityService) { }

  getAccount(pcId: string): Observable<VergeioAccountSummary> {
    return this.http.get<VergeioAccountSummary>(VERGEIO_MANAGED_ACCOUNT_BY_ID(pcId));
  }

  // VergeIO exposes its own component counts (VMs/clusters/hosts/datastores/networks)
  // under its dedicated namespace, not the shared private_cloud entity.
  getComponentSummary(pcId: string): Observable<VergeioComponentSummary> {
    return this.http.get<VergeioComponentSummary>(VERGEIO_COMPONENT_SUMMARY(pcId));
  }

  getUsageData(pcId: string): Observable<VergeioWidgetData> {
    return this.http.get<VergeioWidgetData>(PRIVATE_CLOUD_WIDGET_DATA(pcId));
  }


  // Build the account-level monitoring-icon view model (mirrors the vCenter summary
  // getActionIconViewData); the tooltip reflects the account monitoring state.
  getActionIconViewData(data: VergeioAccountSummary): VergeioIconViewData {
    let view = new VergeioIconViewData();
    view.uuid = data.uuid;
    view.vmId = data.uuid;
    view.name = data.name;
    view.monitoring = data.monitoring;
    // Account-level Web Console: mirror the vCenter summary. The backend reports remote
    // web access availability and the launch URL is created via RemoteAccessService.
    // showRemoteWebAccessButton stays false until the backend returns remote_web_access,
    // so the button simply does not render until that contract lands.
    view.remoteWebAccess = data.remote_web_access;
    view.isNewTabEnabled = !!data.remote_web_access?.can_create_session;
    view.showRemoteWebAccessButton = view.isNewTabEnabled;
    view.newTabTooltipMessage = data.remote_web_access?.message || 'Remote web access unavailable';
    view.deviceType = 'vergeio';
    // VergeIO reports integration health as up/down/error; use the shared status labels.
    const status = { up: '1', down: '0', error: '-1', unknown: '-1' }[(data.status || '').toLowerCase()] || data.status;
    view.deviceStatus = this.utilService.getDeviceStatus(status);
    view.isStatsButtonEnabled = true;
    if (data.monitoring?.configured && data.monitoring?.enabled) {
      view.deviceStatus = view.deviceStatus || this.utilService.getDeviceStatus('-2');
      view.statsTooltipMessage = 'Statistics';
    } else if (data.monitoring?.configured && !data.monitoring?.enabled) {
      view.deviceStatus = view.deviceStatus || this.utilService.getDeviceStatus('-2');
      view.statsTooltipMessage = 'Enable monitoring';
    } else {
      view.deviceStatus = view.deviceStatus || 'Not Configured';
      view.statsTooltipMessage = 'Configure Monitoring';
    }
    return view;
  }

  convertToUsageViewData(widgetData: UsageData): VergeioUsageViewData {
    let a: VergeioUsageViewData = new VergeioUsageViewData();
    a.vCPUAllocated = widgetData.allocated_vcpu > 0 ? Number(widgetData.allocated_vcpu.toFixed(2)) : 0;
    a.vCPUConfigured = widgetData.configured_vcpu > 0 ? Number(widgetData.configured_vcpu.toFixed(2)) : 0;
    a.vCPUAvailable = widgetData.available_vcpu > 0 ? Number(widgetData.available_vcpu.toFixed(2)) : 0;
    a.vCPUUtilizationValue = widgetData.vcpu_utilization?.value > 0 ? Number(widgetData.vcpu_utilization.value.toFixed(2)) : 0;

    a.RAMAllocatedValue = widgetData.allocated_ram?.value > 0 ? Number(widgetData.allocated_ram.value.toFixed(2)) : 0;
    a.RAMAllocatedUnit = widgetData.allocated_ram?.unit ? widgetData.allocated_ram.unit : 'bytes';
    a.RAMConfiguredValue = widgetData.configured_ram?.value > 0 ? Number(widgetData.configured_ram.value.toFixed(2)) : 0;
    a.RAMConfiguredUnit = widgetData.configured_ram?.unit ? widgetData.configured_ram.unit : 'bytes';
    a.RAMAvailableValue = widgetData.available_ram?.value > 0 ? Number(widgetData.available_ram.value.toFixed(2)) : 0;
    a.RAMAvailableUnit = widgetData.available_ram?.unit ? widgetData.available_ram.unit : 'bytes';
    a.RAMUtilizationValue = widgetData.ram_utilization?.value > 0 ? Number(widgetData.ram_utilization.value.toFixed(2)) : 0;

    a.diskSpaceAllocatedValue = widgetData.allocated_storage_disk?.value > 0 ? Number(widgetData.allocated_storage_disk.value.toFixed(2)) : 0;
    a.diskSpaceAllocatedUnit = widgetData.allocated_storage_disk?.unit ? widgetData.allocated_storage_disk.unit : 'bytes';
    a.diskSpaceConfiguredValue = widgetData.configured_storage_disk?.value > 0 ? Number(widgetData.configured_storage_disk.value.toFixed(2)) : 0;
    a.diskSpaceConfiguredUnit = widgetData.configured_storage_disk?.unit ? widgetData.configured_storage_disk.unit : 'bytes';
    a.diskSpaceAvailableValue = widgetData.available_storage_disk?.value > 0 ? Number(widgetData.available_storage_disk.value.toFixed(2)) : 0;
    a.diskSpaceAvailableUnit = widgetData.available_storage_disk?.unit ? widgetData.available_storage_disk.unit : 'bytes';
    a.diskSpaceUtilizationValue = widgetData.disk_utilization?.value > 0 ? Number(widgetData.disk_utilization.value.toFixed(2)) : 0;
    return a;
  }
}

export interface VergeioAccountSummary {
  uuid: string;
  name: string;
  hostname: string;
  status: string;
  enabled: boolean;
  is_managed: boolean;
  display_platform: string;
  colocation_cloud: PrivateCloudColocationCloudType;
  total_resources: number;
  monitoring?: DeviceMonitoringType;
  remote_web_access?: PrivateCloudRemoteWebAccessType;
}

export class VergeioIconViewData {
  uuid: string;
  vmId: string;
  name: string;
  monitoring: DeviceMonitoringType;
  deviceStatus: string;
  isStatsButtonEnabled: boolean = false;
  statsTooltipMessage: string;
  isNewTabEnabled: boolean;
  showRemoteWebAccessButton: boolean = false;
  newTabTooltipMessage: string;
  remoteWebAccess: PrivateCloudRemoteWebAccessType;
  deviceType: string;
}

export interface VergeioAlertsSummary {
  total: number;
  critical: number;
  warning: number;
  information: number;
}

export interface VergeioWidgetData extends UsageData {
  alerts: VergeioAlertsSummary;
}

export interface VergeioComponentSummary {
  vm: number;
  cluster: number;
  host: number;
  datastore: number;
  network: number;
  vm_details?: VergeioVmDetails;
}

export interface VergeioVmDetails {
  vm_up: number;
  vm_down: number;
  vm_unknown: number;
  vm_count: number;
}

export class VergeioUsageViewData {
  vCPUAllocated: number = 0;
  vCPUConfigured: number = 0;
  vCPUAvailable: number = 0;
  vCPUUtilizationValue: number = 0;

  RAMAllocatedValue: number = 0;
  RAMAllocatedUnit: string;
  RAMConfiguredValue: number = 0;
  RAMConfiguredUnit: string;
  RAMAvailableValue: number = 0;
  RAMAvailableUnit: string;
  RAMUtilizationValue: number = 0;

  diskSpaceAllocatedValue: number = 0;
  diskSpaceAllocatedUnit: string;
  diskSpaceConfiguredValue: number = 0;
  diskSpaceConfiguredUnit: string;
  diskSpaceAvailableValue: number = 0;
  diskSpaceAvailableUnit: string;
  diskSpaceUtilizationValue: number = 0;

  constructor() { }
}
