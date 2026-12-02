import { UnityScheduleType } from 'src/app/shared/SharedEntityTypes/schedule.type';
import { DataCenter } from 'src/app/united-cloud/datacenter/tabs';
import { DeviceDiscoveryAgentConfigurationType } from 'src/app/unity-setup/unity-setup-on-boarding/advanced-discovery-connectivity/agent-config.type';

/**
 * VergeIO integration types.
 * Fields follow the VergeIO contract plus the vCenter field names for the
 * ones the contract does not define (collector, port, colocation_cloud).
 */
export interface VergeIOAccount {
    uuid: string;
    name: string;
    hostname: string;
    port: number;
    username: string;
    api_token: string;
    collector: DeviceDiscoveryAgentConfigurationType;
    colocation_cloud: DataCenter;
    schedule_meta: UnityScheduleType;
    status: string;
    enabled: boolean;
    is_managed: boolean;
}

export interface VergeIODiscoveryHistory {
    uuid: string;
    status: string;
    summary: VergeIODiscoverySummary;
    error: string;
    started_at: string;
    completed_at: string;
    executed_by: string;
}

export interface VergeIODiscoverySummary {
    vm: number;
    cluster: number;
    host: number;
    network: number;
    datastore: number;
}
