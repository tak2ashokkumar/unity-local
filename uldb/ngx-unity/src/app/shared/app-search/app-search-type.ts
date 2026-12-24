export interface GlobalSearchResult {
    id?: number;
    uuid: string;
    name: string;
    device_type: string;
    tags: string[];
    dc_uuid: string;
    monitoring?: GlobalSearchDeviceMonitoringDetails;
    details_url?: string;
    // account_uuid: string;
}

export interface GlobalSearchDeviceMonitoringDetails {
    configured: boolean;
    observium: boolean;
    enabled: boolean;
    zabbix: boolean;
}