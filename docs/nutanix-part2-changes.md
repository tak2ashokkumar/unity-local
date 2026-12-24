# Nutanix UI changes, part 2

Goal: finish the Nutanix support in the ngx-unity Angular app.

- Statistics (monitoring) button and pages for Nutanix Clusters, Hosts, Storage Pools, Storage Containers and Disks (DCIM-1574).
- Remote web console button on the Nutanix private cloud summary page (DCIM-2018).
- Nutanix Hosts and Clusters open from the normal global search (DCIM-2011).
- Nutanix resources in Unity Topology: type, icon and link to the details page (DCIM-2013).
- "Nutanix Host" in Device Mapping (DCIM-1576, DCIM-2036).
- Nutanix and VergeIO virtual machines in the Device Type filter of Configure Monitoring (DCIM-2010).

This is part 2. Part 1 (file `nutanix-ui-changes.md`, Nutanix VM monitoring) must already be applied. Step 1 lists what part 2 needs from it.

Values that are assumed until the server developer confirms them:

- Topology `device_type` values `nutanix_storage_pool`, `nutanix_storage_container` and `nutanix_disk`. They match the server models, but no topology sample with them was seen.
- `resource_type` falls back to `nutanix` when `remote_web_access` does not send one. `resource_id` has no fallback on purpose: it is the Nutanix account id, not the private cloud uuid.
- The web console was not tried with an online collector.

## How to use this file

You are an AI coding agent working in the real code base. The changes below were made in another
copy of the same project. Apply all of them here: 34 files, of which 0 are new and
0 are deleted.

This code base may be newer than the copy the changes came from. Line numbers are left out on
purpose. Find each place by the class, function and surrounding code.

## Rules

1. Read the current version of each file before editing it.
2. In the diff blocks: a line starting with `-` is removed, `+` is added, and a line starting with
   a space is existing code shown only to help you find the place. Do not type the markers.
   The `@@ near: ... @@` line names the class or function around the change.
3. If the surrounding code is different here, keep the code that is here and add only the change
   described. Never restore old code because it appears in a context line, and never remove code
   that is not marked with `-`.
4. If a `-` line looks different here, do not overwrite it blindly. Read the "Purpose" of that file
   and make the same change in the current code.
5. If a change is already present, skip it and say so. Do not add it twice.
6. If a file was moved or renamed, search for its class name and use the new location.
7. If you cannot tell how a change fits, leave that place alone, continue with the rest and report it.
8. Do not refactor, reformat, rename or fix anything else. Keep each file's line endings. Apply the
   code as written even where it differs from this project's style rules. Mention it in the report.
9. Use plain ASCII in comments.
10. Do not commit or push. Do not call any live API. Follow this project's own rules on running
    commands and builds.

## Step 1: check these exist before editing

The changes depend on them. If one is missing, look for its new name. If there is none, stop and
report it.

From part 1:

- In api-endpoint.const.ts, the 15 functions named in its section already have a `DeviceMapping.NUTANIX_VIRTUAL_MACHINE` case
- `isMonitoredByNutanixAccount()` in devices-monitoring-config.component.ts, and `DeviceMapping.NUTANIX_VIRTUAL_MACHINE` in its device type lists
- `case 'nutanix'` in `getURL()` of app-search.service.ts (shared/app-search)
- `{ label: 'Nutanix Virtual Machine', value: 'nutanix' }` in usf-device-mapping.service.ts

Already in the project:

- `isAPIOnly` in devices-monitoring-config.component.ts, and `DeviceMapping.VERGEIO_VIRTUAL_MACHINE`, `VERGEIO_CLUSTER`, `VERGEIO_DATASTORE` and `VERGEIO_NETWORK`
- `DeviceMapping.CLUSTER`, and `FaIconMapping.CLUSTER`, `HOST`, `DISK`, `STORAGE_POOLS` and `STORAGE_CONTAINERS` (app-utility.service.ts)
- `PlatFormMapping.NUTANIX` (app-utility.service.ts)
- `DeviceMonitoringType` (shared/SharedEntityTypes/devices-monitoring.type.ts), already imported in nutanix.type.ts
- `PrivateCloudRemoteWebAccessType` and the `remote_web_access` field of `PrivateCloudType` (shared/SharedEntityTypes/private-cloud.type.ts)
- `RemoteAccessService` with `createWebLaunch(resourceId, resourceType)`, which returns an object with `viewerUrl` (shared/remote-access/remote-access.service.ts)
- `AppLevelService` with `updateActivityLog(deviceType, deviceId)` (app/app-level.service.ts)
- `NutanixZabbixComponent` (declared in united-cloud-shared.module.ts) and `NUTANIX_ZABBIX_ROUTES`, both already imported in united-cloud/shared/shared-route.ts, with child routes `monitoring-graphs` and `configure`
- The routes `clusters`, `hosts`, `disks`, `storagepools` and `storagecontainers` in `NUTANIX_ROUTES`, with their details routes
- `HYPERVISOR_SVG_ICON`, `DATABASE_SVG_ICON`, `CABINET_SVG_ICON`, `STORAGE_SVG_ICON`, `BMS_SVG_ICON` and `ALERT_BADGE` in shared/device-icon.service.ts
- The CSS class `action-icons-disabled` (src/styles/scss/style.scss)
- `accessControl` directive and the ngx-bootstrap `[tooltip]` directive, both already used in other lists
- `Notification`, `DeviceMapping`, `StorageType`, `notification` and `storageService` already available in app-search.component.ts

## Step 2: apply the changes

### 1. network-topology.type.ts

File: `uldb/ngx-unity/src/app/shared/SharedEntityTypes/network-topology.type.ts`
Change: edit

Purpose: Two optional fields the server sends on topology nodes. Used by unity-topologydata.service.ts and unity-topology-view.service.ts.

`````diff
@@ near: export interface UnityViewNetworkTopologyNode { @@
     snmp_cred_index?: number;
     Memory?: string;
     unique_id?: string;
     icon?: string;
+    resource_label?: string;
+    details_url?: string;
 
     //custom added from ui
     fa_icon?: string;
     is_device?: boolean;
`````

### 2. nutanix.type.ts

File: `uldb/ngx-unity/src/app/shared/SharedEntityTypes/nutanix.type.ts`
Change: edit

Purpose: Add optional `id` and `monitoring` to five interfaces: NutanixClusterType, NutanixHostDetailsType, NutanixDiskType, NutanixStorageContainerType and NutanixStoragePoolType. Look-alikes that must stay as they are: NutanixHostType and the other *DetailsType interfaces. The host list really uses NutanixHostDetailsType.

`````diff
@@ near: export interface NutanixClusterType { @@
     name: string
 }
 
 export interface NutanixClusterType {
+    id?: number; // sent by the list API only, used in the statistics URLs
+    monitoring?: DeviceMonitoringType;
     name: string;
     uuid: string;
     aos_version: string;
     host_count: number;
@@ near: export interface NutanixHostDetailsType { @@
     cpu_capacity_hz: string;
 }
 
 export interface NutanixHostDetailsType {
+    id?: number; // sent by the list API only, used in the statistics URLs
+    monitoring?: DeviceMonitoringType;
     name: string;
     uuid: string;
     host_ip: string;
     cvm_ip: string;
@@ near: export interface NutanixDiskType { @@
 }
 
 //Need to Check the list and details API resp( Now both uses same model ) -  if both same no need for details API.
 export interface NutanixDiskType {
+    id?: number; // sent by the list API only, used in the statistics URLs
+    monitoring?: DeviceMonitoringType;
     disk_id: string;
     uuid: string;
     serial_number: string;
     host_name: string;
@@ near: export interface NutanixStorageContainerType { @@
     model_name: string;
 }
 
 export interface NutanixStorageContainerType {
+    id?: number; // sent by the list API only, used in the statistics URLs
+    monitoring?: DeviceMonitoringType;
     name: string;
     uuid: string;
     replication_factor: number;
     node_uuid: null;
@@ near: export interface NutanixStoragePoolType { @@
 }
 
 //Need to reverify the API resp with model
 export interface NutanixStoragePoolType {
+    id?: number; // sent by the list API only, used in the statistics URLs
+    monitoring?: DeviceMonitoringType;
     uuid: string;
     name: string;
     disks: number;
     free_space: string;
`````

### 3. api-endpoint.const.ts

File: `uldb/ngx-unity/src/app/shared/api-endpoint.const.ts`
Change: edit

Purpose: Monitoring URLs for the five new Nutanix types. The same five cases go into 15 functions, right after the VERGEIO_NETWORK case, but the end of the URL differs in each function. Find each function by name: the VERGEIO_NETWORK line is identical in GET_DEVICE_MONITORING_BY_DEVICE_TYPE and DEVICE_BY_ID. Do not add cases to GET_SCRIPT or DEVICES_LIST_BY_DEVICE_TYPE.

`````diff
@@ near: export const MONITORING_CONFIGURATION_BY_DEVICE_TYPE = (deviceType: DeviceMapping, deviceId: string) => { @@
         case DeviceMapping.VERGEIO_VIRTUAL_MACHINE: return `customer/vergeio/virtual_machines/${deviceId}/monitoring/`;
         case DeviceMapping.VERGEIO_CLUSTER: return `customer/vergeio/clusters/${deviceId}/monitoring/`;
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/`;
+        case DeviceMapping.NUTANIX_CLUSTER: return `customer/nutanix-devices/clusters/${deviceId}/monitoring/`;
+        case DeviceMapping.NUTANIX_HOST: return `customer/nutanix-devices/hosts/${deviceId}/monitoring/`;
+        case DeviceMapping.NUTANIX_STORAGE_POOL: return `customer/nutanix-devices/storage_pools/${deviceId}/monitoring/`;
+        case DeviceMapping.NUTANIX_STORAGE_CONTAINER: return `customer/nutanix-devices/storage_containers/${deviceId}/monitoring/`;
+        case DeviceMapping.NUTANIX_DISK: return `customer/nutanix-devices/disks/${deviceId}/monitoring/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/`;
         case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/`;
@@ near: export const TOGGLE_MONITORING_BY_DEVICE_TYPE = (deviceType: DeviceMapping, deviceId: string, enabled: boolean) => { @@
         case DeviceMapping.VERGEIO_VIRTUAL_MACHINE: return `customer/vergeio/virtual_machines/${deviceId}/monitoring/${action}/`;
         case DeviceMapping.VERGEIO_CLUSTER: return `customer/vergeio/clusters/${deviceId}/monitoring/${action}/`;
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/${action}/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/${action}/`;
+        case DeviceMapping.NUTANIX_CLUSTER: return `customer/nutanix-devices/clusters/${deviceId}/monitoring/${action}/`;
+        case DeviceMapping.NUTANIX_HOST: return `customer/nutanix-devices/hosts/${deviceId}/monitoring/${action}/`;
+        case DeviceMapping.NUTANIX_STORAGE_POOL: return `customer/nutanix-devices/storage_pools/${deviceId}/monitoring/${action}/`;
+        case DeviceMapping.NUTANIX_STORAGE_CONTAINER: return `customer/nutanix-devices/storage_containers/${deviceId}/monitoring/${action}/`;
+        case DeviceMapping.NUTANIX_DISK: return `customer/nutanix-devices/disks/${deviceId}/monitoring/${action}/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/${action}/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/${action}/`;
         case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/${action}/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/${action}/`;
@@ near: export const GET_DEVICE_MONITORING_BY_DEVICE_TYPE = (deviceType: DeviceMapping, deviceId: string) => { @@
         case DeviceMapping.VERGEIO_VIRTUAL_MACHINE: return `customer/vergeio/virtual_machines/${deviceId}/`;
         case DeviceMapping.VERGEIO_CLUSTER: return `customer/vergeio/clusters/${deviceId}/`;
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/`;
+        case DeviceMapping.NUTANIX_CLUSTER: return `customer/nutanix-devices/clusters/${deviceId}/`;
+        case DeviceMapping.NUTANIX_HOST: return `customer/nutanix-devices/hosts/${deviceId}/`;
+        case DeviceMapping.NUTANIX_STORAGE_POOL: return `customer/nutanix-devices/storage_pools/${deviceId}/`;
+        case DeviceMapping.NUTANIX_STORAGE_CONTAINER: return `customer/nutanix-devices/storage_containers/${deviceId}/`;
+        case DeviceMapping.NUTANIX_DISK: return `customer/nutanix-devices/disks/${deviceId}/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/`;
         case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/`;
@@ near: export const ZABBIX_DEVICE_DATA_BY_DEVICE_TYPE = (deviceType: DeviceMapping, deviceId: string) => { @@
         case DeviceMapping.VERGEIO_VIRTUAL_MACHINE: return `customer/vergeio/virtual_machines/${deviceId}/monitoring/device_data/`;
         case DeviceMapping.VERGEIO_CLUSTER: return `customer/vergeio/clusters/${deviceId}/monitoring/device_data/`;
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/device_data/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/device_data/`;
+        case DeviceMapping.NUTANIX_CLUSTER: return `customer/nutanix-devices/clusters/${deviceId}/monitoring/device_data/`;
+        case DeviceMapping.NUTANIX_HOST: return `customer/nutanix-devices/hosts/${deviceId}/monitoring/device_data/`;
+        case DeviceMapping.NUTANIX_STORAGE_POOL: return `customer/nutanix-devices/storage_pools/${deviceId}/monitoring/device_data/`;
+        case DeviceMapping.NUTANIX_STORAGE_CONTAINER: return `customer/nutanix-devices/storage_containers/${deviceId}/monitoring/device_data/`;
+        case DeviceMapping.NUTANIX_DISK: return `customer/nutanix-devices/disks/${deviceId}/monitoring/device_data/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/device_data/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/device_data/`;
         case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/device_data/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/device_data/`;
@@ near: export const ZABBIX_DEVICE_ALERTS_BY_DEVICE_TYPE_AND_DEVICE_ID = (deviceType: DeviceMapping, deviceId: string) => { @@
         case DeviceMapping.VERGEIO_VIRTUAL_MACHINE: return `customer/vergeio/virtual_machines/${deviceId}/monitoring/alerts/`;
         case DeviceMapping.VERGEIO_CLUSTER: return `customer/vergeio/clusters/${deviceId}/monitoring/alerts/`;
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/alerts/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/alerts/`;
+        case DeviceMapping.NUTANIX_CLUSTER: return `customer/nutanix-devices/clusters/${deviceId}/monitoring/alerts/`;
+        case DeviceMapping.NUTANIX_HOST: return `customer/nutanix-devices/hosts/${deviceId}/monitoring/alerts/`;
+        case DeviceMapping.NUTANIX_STORAGE_POOL: return `customer/nutanix-devices/storage_pools/${deviceId}/monitoring/alerts/`;
+        case DeviceMapping.NUTANIX_STORAGE_CONTAINER: return `customer/nutanix-devices/storage_containers/${deviceId}/monitoring/alerts/`;
+        case DeviceMapping.NUTANIX_DISK: return `customer/nutanix-devices/disks/${deviceId}/monitoring/alerts/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/alerts/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/alerts/`;
         case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/alerts/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/alerts/`;
@@ near: export const ZABBIX_DEVICE_GRAPHS = (deviceType: DeviceMapping, deviceId: string) => { @@
         case DeviceMapping.VERGEIO_VIRTUAL_MACHINE: return `customer/vergeio/virtual_machines/${deviceId}/monitoring/graphs/`;
         case DeviceMapping.VERGEIO_CLUSTER: return `customer/vergeio/clusters/${deviceId}/monitoring/graphs/`;
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/graphs/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/graphs/`;
+        case DeviceMapping.NUTANIX_CLUSTER: return `customer/nutanix-devices/clusters/${deviceId}/monitoring/graphs/`;
+        case DeviceMapping.NUTANIX_HOST: return `customer/nutanix-devices/hosts/${deviceId}/monitoring/graphs/`;
+        case DeviceMapping.NUTANIX_STORAGE_POOL: return `customer/nutanix-devices/storage_pools/${deviceId}/monitoring/graphs/`;
+        case DeviceMapping.NUTANIX_STORAGE_CONTAINER: return `customer/nutanix-devices/storage_containers/${deviceId}/monitoring/graphs/`;
+        case DeviceMapping.NUTANIX_DISK: return `customer/nutanix-devices/disks/${deviceId}/monitoring/graphs/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/graphs/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/graphs/`;
         case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/graphs/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/graphs/`;
@@ near: export const MANAGE_ZABBIX_DEVICE_GRAPH = (deviceType: DeviceMapping, deviceId: string, graphId: string) => { @@
         case DeviceMapping.VERGEIO_VIRTUAL_MACHINE: return `customer/vergeio/virtual_machines/${deviceId}/monitoring/graphs/${graphId}/`;
         case DeviceMapping.VERGEIO_CLUSTER: return `customer/vergeio/clusters/${deviceId}/monitoring/graphs/${graphId}/`;
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/graphs/${graphId}/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/graphs/${graphId}/`;
+        case DeviceMapping.NUTANIX_CLUSTER: return `customer/nutanix-devices/clusters/${deviceId}/monitoring/graphs/${graphId}/`;
+        case DeviceMapping.NUTANIX_HOST: return `customer/nutanix-devices/hosts/${deviceId}/monitoring/graphs/${graphId}/`;
+        case DeviceMapping.NUTANIX_STORAGE_POOL: return `customer/nutanix-devices/storage_pools/${deviceId}/monitoring/graphs/${graphId}/`;
+        case DeviceMapping.NUTANIX_STORAGE_CONTAINER: return `customer/nutanix-devices/storage_containers/${deviceId}/monitoring/graphs/${graphId}/`;
+        case DeviceMapping.NUTANIX_DISK: return `customer/nutanix-devices/disks/${deviceId}/monitoring/graphs/${graphId}/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/graphs/${graphId}/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/graphs/${graphId}/`;
         case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/graphs/${graphId}/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/graphs/${graphId}/`;
@@ near: export const ZABBIX_DEVICE_GRAPH_IMAGE = (deviceType: DeviceMapping, deviceId: string, graphId: string) => { @@
         case DeviceMapping.VERGEIO_VIRTUAL_MACHINE: return `customer/vergeio/virtual_machines/${deviceId}/monitoring/graph_image/${graphId}/`;
         case DeviceMapping.VERGEIO_CLUSTER: return `customer/vergeio/clusters/${deviceId}/monitoring/graph_image/${graphId}/`;
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/graph_image/${graphId}/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/graph_image/${graphId}/`;
+        case DeviceMapping.NUTANIX_CLUSTER: return `customer/nutanix-devices/clusters/${deviceId}/monitoring/graph_image/${graphId}/`;
+        case DeviceMapping.NUTANIX_HOST: return `customer/nutanix-devices/hosts/${deviceId}/monitoring/graph_image/${graphId}/`;
+        case DeviceMapping.NUTANIX_STORAGE_POOL: return `customer/nutanix-devices/storage_pools/${deviceId}/monitoring/graph_image/${graphId}/`;
+        case DeviceMapping.NUTANIX_STORAGE_CONTAINER: return `customer/nutanix-devices/storage_containers/${deviceId}/monitoring/graph_image/${graphId}/`;
+        case DeviceMapping.NUTANIX_DISK: return `customer/nutanix-devices/disks/${deviceId}/monitoring/graph_image/${graphId}/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/graph_image/${graphId}/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/graph_image/${graphId}/`;
         case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/graph_image/${graphId}/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/graph_image/${graphId}/`;
@@ near: export const ZABBIX_DEVICE_GRAPH_ITEMS = (deviceType: DeviceMapping, deviceId: string) => { @@
         case DeviceMapping.VERGEIO_VIRTUAL_MACHINE: return `customer/vergeio/virtual_machines/${deviceId}/monitoring/items/`;
         case DeviceMapping.VERGEIO_CLUSTER: return `customer/vergeio/clusters/${deviceId}/monitoring/items/`;
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/items/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/items/`;
+        case DeviceMapping.NUTANIX_CLUSTER: return `customer/nutanix-devices/clusters/${deviceId}/monitoring/items/`;
+        case DeviceMapping.NUTANIX_HOST: return `customer/nutanix-devices/hosts/${deviceId}/monitoring/items/`;
+        case DeviceMapping.NUTANIX_STORAGE_POOL: return `customer/nutanix-devices/storage_pools/${deviceId}/monitoring/items/`;
+        case DeviceMapping.NUTANIX_STORAGE_CONTAINER: return `customer/nutanix-devices/storage_containers/${deviceId}/monitoring/items/`;
+        case DeviceMapping.NUTANIX_DISK: return `customer/nutanix-devices/disks/${deviceId}/monitoring/items/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/items/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/items/`;
         case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/items/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/items/`;
@@ near: export const ZABBIX_DEVICE_GRAPH_NUMBERIC_ITEMS = (deviceType: DeviceMapping, deviceId: string) => { @@
         case DeviceMapping.VERGEIO_VIRTUAL_MACHINE: return `customer/vergeio/virtual_machines/${deviceId}/monitoring/numeric_items/`;
         case DeviceMapping.VERGEIO_CLUSTER: return `customer/vergeio/clusters/${deviceId}/monitoring/numeric_items/`;
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/numeric_items/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/numeric_items/`;
+        case DeviceMapping.NUTANIX_CLUSTER: return `customer/nutanix-devices/clusters/${deviceId}/monitoring/numeric_items/`;
+        case DeviceMapping.NUTANIX_HOST: return `customer/nutanix-devices/hosts/${deviceId}/monitoring/numeric_items/`;
+        case DeviceMapping.NUTANIX_STORAGE_POOL: return `customer/nutanix-devices/storage_pools/${deviceId}/monitoring/numeric_items/`;
+        case DeviceMapping.NUTANIX_STORAGE_CONTAINER: return `customer/nutanix-devices/storage_containers/${deviceId}/monitoring/numeric_items/`;
+        case DeviceMapping.NUTANIX_DISK: return `customer/nutanix-devices/disks/${deviceId}/monitoring/numeric_items/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/numeric_items/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/numeric_items/`;
         case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/numeric_items/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/numeric_items/`;
@@ near: export const ZABBIX_SENSOR_DATA_BY_DEVICE_TYPE = (deviceType: DeviceMapping, deviceId: string) => { @@
         case DeviceMapping.VERGEIO_VIRTUAL_MACHINE: return `customer/vergeio/virtual_machines/${deviceId}/monitoring/sensor_data/`;
         case DeviceMapping.VERGEIO_CLUSTER: return `customer/vergeio/clusters/${deviceId}/monitoring/sensor_data/`;
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/sensor_data/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/sensor_data/`;
+        case DeviceMapping.NUTANIX_CLUSTER: return `customer/nutanix-devices/clusters/${deviceId}/monitoring/sensor_data/`;
+        case DeviceMapping.NUTANIX_HOST: return `customer/nutanix-devices/hosts/${deviceId}/monitoring/sensor_data/`;
+        case DeviceMapping.NUTANIX_STORAGE_POOL: return `customer/nutanix-devices/storage_pools/${deviceId}/monitoring/sensor_data/`;
+        case DeviceMapping.NUTANIX_STORAGE_CONTAINER: return `customer/nutanix-devices/storage_containers/${deviceId}/monitoring/sensor_data/`;
+        case DeviceMapping.NUTANIX_DISK: return `customer/nutanix-devices/disks/${deviceId}/monitoring/sensor_data/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/sensor_data/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/sensor_data/`;
         case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/sensor_data/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/sensor_data/`;
@@ near: export const TRIGGERS_BY_DEVICE_TYPE = (deviceType: DeviceMapping, deviceId: string, triggerId?: string) => { @@
         case DeviceMapping.VERGEIO_VIRTUAL_MACHINE: return `customer/vergeio/virtual_machines/${deviceId}/monitoring/triggers/${triggerId ? triggerId.concat('/') : ''}`;
         case DeviceMapping.VERGEIO_CLUSTER: return `customer/vergeio/clusters/${deviceId}/monitoring/triggers/${triggerId ? triggerId.concat('/') : ''}`;
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/triggers/${triggerId ? triggerId.concat('/') : ''}`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/triggers/${triggerId ? triggerId.concat('/') : ''}`;
+        case DeviceMapping.NUTANIX_CLUSTER: return `customer/nutanix-devices/clusters/${deviceId}/monitoring/triggers/${triggerId ? triggerId.concat('/') : ''}`;
+        case DeviceMapping.NUTANIX_HOST: return `customer/nutanix-devices/hosts/${deviceId}/monitoring/triggers/${triggerId ? triggerId.concat('/') : ''}`;
+        case DeviceMapping.NUTANIX_STORAGE_POOL: return `customer/nutanix-devices/storage_pools/${deviceId}/monitoring/triggers/${triggerId ? triggerId.concat('/') : ''}`;
+        case DeviceMapping.NUTANIX_STORAGE_CONTAINER: return `customer/nutanix-devices/storage_containers/${deviceId}/monitoring/triggers/${triggerId ? triggerId.concat('/') : ''}`;
+        case DeviceMapping.NUTANIX_DISK: return `customer/nutanix-devices/disks/${deviceId}/monitoring/triggers/${triggerId ? triggerId.concat('/') : ''}`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/triggers/${triggerId ? triggerId.concat('/') : ''}`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/triggers/${triggerId ? triggerId.concat('/') : ''}`;
         case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/triggers/${triggerId ? triggerId.concat('/') : ''}`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/triggers/${triggerId ? triggerId.concat('/') : ''}`;
@@ near: export const ZABBIX_DEVICE_GRAPH_BY_DEVICE_TYPE = (deviceType: DeviceMapping, deviceId: string, graphId: number) => { @@
         case DeviceMapping.VERGEIO_VIRTUAL_MACHINE: return `customer/vergeio/virtual_machines/${deviceId}/monitoring/preview_graph_image/${graphId}/`;
         case DeviceMapping.VERGEIO_CLUSTER: return `customer/vergeio/clusters/${deviceId}/monitoring/preview_graph_image/${graphId}/`;
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/preview_graph_image/${graphId}/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/preview_graph_image/${graphId}/`;
+        case DeviceMapping.NUTANIX_CLUSTER: return `customer/nutanix-devices/clusters/${deviceId}/monitoring/preview_graph_image/${graphId}/`;
+        case DeviceMapping.NUTANIX_HOST: return `customer/nutanix-devices/hosts/${deviceId}/monitoring/preview_graph_image/${graphId}/`;
+        case DeviceMapping.NUTANIX_STORAGE_POOL: return `customer/nutanix-devices/storage_pools/${deviceId}/monitoring/preview_graph_image/${graphId}/`;
+        case DeviceMapping.NUTANIX_STORAGE_CONTAINER: return `customer/nutanix-devices/storage_containers/${deviceId}/monitoring/preview_graph_image/${graphId}/`;
+        case DeviceMapping.NUTANIX_DISK: return `customer/nutanix-devices/disks/${deviceId}/monitoring/preview_graph_image/${graphId}/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/preview_graph_image/${graphId}/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/preview_graph_image/${graphId}/`;
         case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/preview_graph_image/${graphId}/`;
         case DeviceMapping.ESXI: return `customer/vmware/esxi_vms/${deviceId}/monitoring/preview_graph_image/${graphId}/`;
@@ near: export const DEVICE_BY_ID = (deviceType: DeviceMapping, deviceId: string) => { @@
         case DeviceMapping.VERGEIO_VIRTUAL_MACHINE: return `customer/vergeio/virtual_machines/${deviceId}/`;
         case DeviceMapping.VERGEIO_CLUSTER: return `customer/vergeio/clusters/${deviceId}/`;
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/`;
+        case DeviceMapping.NUTANIX_CLUSTER: return `customer/nutanix-devices/clusters/${deviceId}/`;
+        case DeviceMapping.NUTANIX_HOST: return `customer/nutanix-devices/hosts/${deviceId}/`;
+        case DeviceMapping.NUTANIX_STORAGE_POOL: return `customer/nutanix-devices/storage_pools/${deviceId}/`;
+        case DeviceMapping.NUTANIX_STORAGE_CONTAINER: return `customer/nutanix-devices/storage_containers/${deviceId}/`;
+        case DeviceMapping.NUTANIX_DISK: return `customer/nutanix-devices/disks/${deviceId}/`;
         case DeviceMapping.OPENSTACK_VIRTUAL_MACHINE: return `rest/openstack/migration/${deviceId}/`;
         case DeviceMapping.VCLOUD: return `rest/openstack/migration/${deviceId}/`;
         case DeviceMapping.HYPER_V: return `/customer/hyperv/vms/${deviceId}/`;
         case DeviceMapping.ESXI: return `/rest/vmware/esxi_vms/${deviceId}/`;
@@ near: export const ZABBIX_DEVICE_EVENTS_BY_DEVICE_TYPE_AND_DEVICE_ID = (deviceType: DeviceMapping, deviceId: string) => { @@
         case DeviceMapping.VERGEIO_VIRTUAL_MACHINE: return `customer/vergeio/virtual_machines/${deviceId}/monitoring/events/`;
         case DeviceMapping.VERGEIO_CLUSTER: return `customer/vergeio/clusters/${deviceId}/monitoring/events/`;
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/events/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/events/`;
+        case DeviceMapping.NUTANIX_CLUSTER: return `customer/nutanix-devices/clusters/${deviceId}/monitoring/events/`;
+        case DeviceMapping.NUTANIX_HOST: return `customer/nutanix-devices/hosts/${deviceId}/monitoring/events/`;
+        case DeviceMapping.NUTANIX_STORAGE_POOL: return `customer/nutanix-devices/storage_pools/${deviceId}/monitoring/events/`;
+        case DeviceMapping.NUTANIX_STORAGE_CONTAINER: return `customer/nutanix-devices/storage_containers/${deviceId}/monitoring/events/`;
+        case DeviceMapping.NUTANIX_DISK: return `customer/nutanix-devices/disks/${deviceId}/monitoring/events/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/events/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/events/`;
         case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/events/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/events/`;
`````

### 4. app-search-type.ts

File: `uldb/ngx-unity/src/app/shared/app-search/app-search-type.ts`
Change: edit

Purpose: The server sends the details page link for Nutanix hosts and clusters.

`````diff
@@ near: export interface GlobalSearchResult { @@
     device_type: string;
     tags: string[];
     dc_uuid: string;
     monitoring?: GlobalSearchDeviceMonitoringDetails;
+    details_url?: string;
     // account_uuid: string;
 }
 
 export interface GlobalSearchDeviceMonitoringDetails {
`````

### 5. app-search.component.ts

File: `uldb/ngx-unity/src/app/shared/app-search/app-search.component.ts`
Change: edit

Purpose: In goToSelectedRecord(), only in the else branch: save the device in session storage before opening a Nutanix host or cluster, because the cluster details page reads it, and show an error when there is no link. The existing navigate line stays.

`````diff
@@ near: goToSelectedRecord() in export class AppSearchComponent implements OnInit, OnDestroy { @@
         }
         this.router.navigate([`${view.url}${url}`]);
       });
     } else {
+      if (view.deviceMapping == DeviceMapping.NUTANIX_HOST || view.deviceMapping == DeviceMapping.NUTANIX_CLUSTER) {
+        if (!view.url) {
+          this.notification.error(new Notification('Details page is not available for the selected device.'));
+          return;
+        }
+        this.storageService.put('device', { name: view.name, deviceType: view.deviceMapping, configured: view.monitoring?.configured }, StorageType.SESSIONSTORAGE);
+      }
       this.router.navigate([view.url]);
     }
   }
 
`````

### 6. app-search.service.ts

File: `uldb/ngx-unity/src/app/shared/app-search/app-search.service.ts`
Change: edit

Purpose: Nutanix hosts and clusters open on the link sent by the server. The early return in getMonitoringPath() must come before the monitoring checks, else a monitoring path is added to the link.

`````diff
@@ near: getMonitoringPath() in export class AppSearchService { @@
     return this.http.get<GlobalSearchResult[]>(`customer/global_search/?page_size=0&&search=${keyword}`);
   }
 
   getMonitoringPath(device: GlobalSearchResultViewData) {
+    // Nutanix Hosts and Clusters open directly on the details link sent by the server.
+    if (device.type == 'nutanix_host' || device.type == 'nutanix_cluster') {
+      return;
+    }
     if (device.monitoring) {
       // Nutanix VM pages open by numeric id. Without the id, the Nutanix VM list is opened instead.
       if (device.type == 'nutanix') {
         return device.id ? `/${device.id}/zbx/nutanix-details` : undefined;
@@ near: getURL() in export class AppSearchService { @@
       case 'esxi': return `/unitycloud/devices/vms/esxi`;
       case 'hyperv': return `/unitycloud/devices/vms/hyperv`;
       case 'proxmox': return `/unitycloud/devices/vms/proxmox/`;
       case 'nutanix': return `/unitycloud/devices/vms/nutanix`;
+      case 'nutanix_host':
+      case 'nutanix_cluster': return device.details_url;
       case 'g3_kvm': return `/unitycloud/devices/vms/g3kvm/`;
       case 'virtual_machine': return `/unitycloud/devices/vms/custom`;
       case 'aws_vm': return `/unitycloud/devices/vms/aws`;
       case 'azure_vm': return `/unitycloud/devices/vms/azure`;
`````

### 7. app-utility.service.ts

File: `uldb/ngx-unity/src/app/shared/app-utility/app-utility.service.ts`
Change: edit

Purpose: Five new DeviceMapping values, and their server names in getDeviceMappingByDeviceType(). Existing CLUSTER, HOST and DISK values are different and stay.

`````diff
@@ near: getDeviceMappingByDeviceType() in export class AppUtilityService { @@
       case 'ocivirtualmachines': return DeviceMapping.ORACLE_VIRTUAL_MACHINE;
       case 'United_private_cloud_vcenter': return DeviceMapping.UNITED_PRIVATE_CLOUD_VCENTER;
       case 'custom': return DeviceMapping.OTHER_DEVICES;
       case 'nutanix': return DeviceMapping.NUTANIX_VIRTUAL_MACHINE;
+      case 'nutanix_host': return DeviceMapping.NUTANIX_HOST;
+      case 'nutanix_cluster': return DeviceMapping.NUTANIX_CLUSTER;
+      case 'nutanix_storage_pool': return DeviceMapping.NUTANIX_STORAGE_POOL;
+      case 'nutanix_storage_container': return DeviceMapping.NUTANIX_STORAGE_CONTAINER;
+      case 'nutanix_disk': return DeviceMapping.NUTANIX_DISK;
       case 'vergeio': return DeviceMapping.VERGEIO_VIRTUAL_MACHINE;
       case 'sdwan': return DeviceMapping.SDWAN_ACCOUNTS;
       case 'sdwan_device': return DeviceMapping.SDWAN_DEVICES;
       case 'viptela': return DeviceMapping.VIPTELA_ACCOUNT;
@@ near: export enum DeviceMapping { @@
   PROXMOX = 'Proxmox VM',
   G3_KVM = 'UnitedPrivateCloud - KVM',
   NUTANIX_ACCOUNT = 'Nutanix',
   NUTANIX_VIRTUAL_MACHINE = 'Nutanix VM',
+  NUTANIX_CLUSTER = 'Nutanix Cluster',
+  NUTANIX_HOST = 'Nutanix Host',
+  NUTANIX_STORAGE_POOL = 'Nutanix Storage Pool',
+  NUTANIX_STORAGE_CONTAINER = 'Nutanix Storage Container',
+  NUTANIX_DISK = 'Nutanix Disk',
   VERGEIO_ACCOUNT = 'VergeIO',
   VERGEIO_VIRTUAL_MACHINE = 'VergeIO VM',
   VERGEIO_CLUSTER = 'VergeIO Cluster',
   VERGEIO_DATASTORE = 'VergeIO Datastore',
`````

### 8. device-icon.service.ts

File: `uldb/ngx-unity/src/app/shared/device-icon.service.ts`
Change: edit

Purpose: Icons for the five new types: font icons in getIconByDeviceType(), SVG icons in the topology icon switch, and one new SVG constant CLUSTER_SVG_ICON. The two switches look alike. The first returns FaIconMapping values, the second returns *_SVG_ICON calls.

`````diff
@@ near: getIconByDeviceType() in export class DeviceIconService { @@
       case DeviceMapping.G3_KVM:
       case DeviceMapping.CUSTOM_VIRTUAL_MACHINE:
       case DeviceMapping.VIRTUAL_MACHINE: return FaIconMapping.VIRTUAL_MACHINE;
       case DeviceMapping.SDWAN_DEVICES: return FaIconMapping.SDWAN;
+      case DeviceMapping.NUTANIX_CLUSTER: return FaIconMapping.CLUSTER;
+      case DeviceMapping.NUTANIX_HOST: return FaIconMapping.HOST;
+      case DeviceMapping.NUTANIX_STORAGE_POOL: return FaIconMapping.STORAGE_POOLS;
+      case DeviceMapping.NUTANIX_STORAGE_CONTAINER: return FaIconMapping.STORAGE_CONTAINERS;
+      case DeviceMapping.NUTANIX_DISK: return FaIconMapping.DISK;
       default: return FaIconMapping.DEFAULT;
     }
   }
 
@@ near: getTopologyIconByDeviceType() in export class DeviceIconService { @@
       case DeviceMapping.NUTANIX_VIRTUAL_MACHINE:
       case DeviceMapping.G3_KVM:
       case DeviceMapping.CUSTOM_VIRTUAL_MACHINE:
       case DeviceMapping.VIRTUAL_MACHINE: return VM_SVG_ICON(nodeColors, badgeColors);
+      case DeviceMapping.NUTANIX_CLUSTER: return CLUSTER_SVG_ICON(nodeColors, badgeColors);
+      case DeviceMapping.NUTANIX_HOST: return HYPERVISOR_SVG_ICON(nodeColors, badgeColors);
+      case DeviceMapping.NUTANIX_STORAGE_POOL: return DATABASE_SVG_ICON(nodeColors, badgeColors);
+      case DeviceMapping.NUTANIX_STORAGE_CONTAINER: return CABINET_SVG_ICON(nodeColors, badgeColors);
+      case DeviceMapping.NUTANIX_DISK: return STORAGE_SVG_ICON(nodeColors, badgeColors);
       case DeviceMapping.APPLICATION_HOST: return APPLICATION_HOST_ICON(nodeColors, badgeColors);
       case DeviceMapping.APPLICATION: return APPLICATION_SVG_ICON(nodeColors, badgeColors);
       case DeviceMapping.APPLICATION_SERVICE: return APPLICATION_SERVICE_SVG_ICON(nodeColors, badgeColors);
       case DeviceMapping.APPLICATION_COMPONENT: return APPLICATION_COMPONENT_SVG_ICON(nodeColors, badgeColors);
@@ near: const ALERT_BADGE = (badgeColors?: UnityAttributeColors) => { @@
 <path fill="${nodeColors.ICON}" d="M24.0625 19.271H10.9375C10.4213 19.271 10 19.6923 10 20.2085V23.9585C10 24.4748 10.4213 24.896 10.9375 24.896H24.0625C24.5787 24.896 25 24.4748 25 23.9585V20.2085C25 19.6929 24.5781 19.271 24.0625 19.271ZM20.3125 22.7867C19.9243 22.7867 19.6094 22.4717 19.6094 22.0835C19.6094 21.6954 19.9243 21.3804 20.3125 21.3804C20.7007 21.3804 21.0156 21.6954 21.0156 22.0835C21.0156 22.4717 20.7021 22.7867 20.3125 22.7867ZM22.1875 22.7867C21.7993 22.7867 21.4844 22.4717 21.4844 22.0835C21.4844 21.6954 21.7993 21.3804 22.1875 21.3804C22.5757 21.3804 22.8906 21.6954 22.8906 22.0835C22.8906 22.4717 22.5771 22.7867 22.1875 22.7867ZM24.0625 11.771H10.9375C10.4213 11.771 10 12.1923 10 12.7085V16.4585C10 16.9747 10.4213 17.396 10.9375 17.396H24.0625C24.5787 17.396 25 16.9747 25 16.4585V12.7085C25 12.1923 24.5781 11.771 24.0625 11.771ZM20.3125 15.2866C19.9243 15.2866 19.6094 14.9717 19.6094 14.5835C19.6094 14.1953 19.9258 13.8804 20.3125 13.8804C20.6992 13.8804 21.0156 14.1968 21.0156 14.5835C21.0156 14.9702 20.7021 15.2866 20.3125 15.2866ZM22.1875 15.2866C21.7993 15.2866 21.4844 14.9717 21.4844 14.5835C21.4844 14.1953 21.8008 13.8804 22.1875 13.8804C22.5742 13.8804 22.8906 14.1968 22.8906 14.5835C22.8906 14.9702 22.5771 15.2866 22.1875 15.2866Z"/>
 ${ALERT_BADGE(badgeColors)}
 </svg>`;
 
+export const CLUSTER_SVG_ICON = (nodeColors: UnityAttributeColors, badgeColors: UnityAttributeColors) => `<svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
+<circle cx="17.5" cy="17.5" r="17" fill="${nodeColors.BG}" stroke="${nodeColors.BORDER}"/>
+<path stroke="${nodeColors.ICON}" stroke-width="1.5" d="M17.5 14V18M12 21V18H23V21"/>
+<path fill="${nodeColors.ICON}" d="M14.5 9H20.5V14H14.5V9ZM9 21H15V26H9V21ZM20 21H26V26H20V21Z"/>
+${ALERT_BADGE(badgeColors)}
+</svg>`;
+
 export const BMS_SVG_ICON = (nodeColors: UnityAttributeColors, badgeColors: UnityAttributeColors) => `<svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
 <defs>
   <clipPath id="clip0_6566_314508">
     <rect width="18.3333" height="15" fill="white" transform="translate(8 10)"/>
`````

### 9. devices-monitoring-config.component.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/devices-monitoring-config/devices-monitoring-config.component.ts`
Change: edit

Purpose: Treat the five new types as API-only devices. NUTANIX_RESOURCE_TYPES is spread into three separate device type lists in this file. They sit next to NUTANIX_VIRTUAL_MACHINE. API monitoring belongs to the Nutanix account, so isMonitoredByNutanixAccount() is also true for them and Delete is not offered.

`````diff
@@ near: use the code lines below to find the place @@
 import { ClientSideSearchPipe } from 'src/app/app-filters/client-side-search.pipe';
 import { UserInfoService } from 'src/app/shared/user-info.service';
 import { DeviceTabData } from '../device-tab/device-tab.component';
 import { SNMPCrudType } from '../entities/snmp-crud.type';
-import { DevicesMonitoringConfigService } from './devices-monitoring-config.service';
+import { DevicesMonitoringConfigService, NUTANIX_RESOURCE_TYPES } from './devices-monitoring-config.service';
 import { AUTH_ALGOS, CRYPTO_ALGOS } from '../../../app-constants'
 import { DeviceDiscoveryAgentConfigurationType } from 'src/app/unity-setup/unity-setup-on-boarding/advanced-discovery-connectivity/agent-config.type';
 
 @Component({
@@ near: ngOnInit() in export class DevicesMonitoringConfigComponent implements OnInit, OnDestroy { @@
       DeviceMapping.VERGEIO_DATASTORE,
       DeviceMapping.VERGEIO_NETWORK,
       DeviceMapping.NUTANIX_ACCOUNT,
       DeviceMapping.NUTANIX_VIRTUAL_MACHINE,
+      ...NUTANIX_RESOURCE_TYPES,
       DeviceMapping.RFID_READER
     ]);
     this.isAPIOptionRequired = apiDeviceTypes.has(this.device?.deviceType) || this.device?.hasPureOs || this.device?.devicePlatform === 'Dell Storage';
     this.isAgentOptionRequired = !(this.device?.deviceType == DeviceMapping.STORAGE_DEVICES || this.device?.deviceType == DeviceMapping.VIPTELA_ACCOUNT || this.device?.deviceType == DeviceMapping.MERAKI_ACCOUNT || this.device?.deviceType == DeviceMapping.SENSOR || this.device?.deviceType == DeviceMapping.SMART_PDU || this.device?.deviceType == DeviceMapping.RFID_READER);
     this.isSNMPOptionRequired = !(this.device?.deviceType == DeviceMapping.VIPTELA_ACCOUNT || this.device?.deviceType == DeviceMapping.MERAKI_ACCOUNT);
     this.isWmiSshOptionRequired = (this.device?.deviceType == DeviceMapping.VMWARE_VIRTUAL_MACHINE || this.device?.deviceType == DeviceMapping.CUSTOM_VIRTUAL_MACHINE || this.device?.deviceType == DeviceMapping.HYPER_V || this.device?.deviceType == DeviceMapping.VCLOUD || this.device?.deviceType == DeviceMapping.AWS_VIRTUAL_MACHINE || this.device?.deviceType == DeviceMapping.AZURE_VIRTUAL_MACHINE || this.device?.deviceType == DeviceMapping.GCP_VIRTUAL_MACHINE || this.device?.deviceType == DeviceMapping.NUTANIX_VIRTUAL_MACHINE || this.device?.deviceType == DeviceMapping.CONTAINER_CONTROLLER);
-    this.isAPIOnly = this.device?.deviceType === DeviceMapping.VERGEIO_VIRTUAL_MACHINE;
+    this.isAPIOnly = this.device?.deviceType === DeviceMapping.VERGEIO_VIRTUAL_MACHINE || NUTANIX_RESOURCE_TYPES.includes(this.device?.deviceType);
     if (this.isAPIOnly) {
       this.isAgentOptionRequired = false;
       this.isSNMPOptionRequired = false;
       this.isWmiSshOptionRequired = false;
@@ near: buildForm() in export class DevicesMonitoringConfigComponent implements OnInit, OnDestroy { @@
         DeviceMapping.VERGEIO_DATASTORE,
         DeviceMapping.VERGEIO_NETWORK,
         DeviceMapping.NUTANIX_ACCOUNT,
         DeviceMapping.NUTANIX_VIRTUAL_MACHINE,
+        ...NUTANIX_RESOURCE_TYPES,
         DeviceMapping.RFID_READER]
         .includes(this.device.deviceType) || this.device.hasPureOs || this.device.devicePlatform === 'Dell Storage';
       this.showSNMPTrap = false;
     } else {
@@ near: buildForm() in export class DevicesMonitoringConfigComponent implements OnInit, OnDestroy { @@
             DeviceMapping.VERGEIO_DATASTORE,
             DeviceMapping.VERGEIO_NETWORK,
             DeviceMapping.NUTANIX_ACCOUNT,
             DeviceMapping.NUTANIX_VIRTUAL_MACHINE,
+            ...NUTANIX_RESOURCE_TYPES,
             DeviceMapping.RFID_READER]
             .includes(this.device.deviceType) || this.device.hasPureOs;
         }
       } else if ((val === 'SSH' || val === 'WinRM') && this.isWmiSshOptionRequired) {
@@ near: confirmMonitoringConfig() in export class DevicesMonitoringConfigComponent implements OnInit, OnDestroy { @@
       }
     }
   }
 
-  // API monitoring of a Nutanix VM belongs to the Nutanix account, so it can be disabled but not deleted here.
+  // API monitoring of a Nutanix VM or resource belongs to the Nutanix account, so it can be disabled but not deleted here.
   isMonitoredByNutanixAccount(): boolean {
-    return this.device?.deviceType == DeviceMapping.NUTANIX_VIRTUAL_MACHINE && this.monitoringDetails?.connection_type == 'API';
+    return NUTANIX_RESOURCE_TYPES.includes(this.device?.deviceType) ||
+      (this.device?.deviceType == DeviceMapping.NUTANIX_VIRTUAL_MACHINE && this.monitoringDetails?.connection_type == 'API');
   }
 
   deleteMonitoringConfig() {
     this.confirmDeleteModalRef = this.modalService.show(this.confirmdelete, Object.assign({}, { class: '', keyboard: true, ignoreBackdropClick: true }));
`````

### 10. devices-monitoring-config.service.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/devices-monitoring-config/devices-monitoring-config.service.ts`
Change: edit

Purpose: New exported list NUTANIX_RESOURCE_TYPES, and the API-only form for these types in buildForm(). Keep all VergeIO conditions that are there.

`````diff
@@ near: use the code lines below to find the place @@
 import { AuthLevelMapping, DeviceMapping, NoWhitespaceValidator, SNMPVersionMapping } from 'src/app/shared/app-utility/app-utility.service';
 import { SNMPCrudType } from '../entities/snmp-crud.type';
 import { DeviceDiscoveryAgentConfigurationType } from 'src/app/unity-setup/unity-setup-on-boarding/advanced-discovery-connectivity/agent-config.type';
 
+// Nutanix resources with API monitoring only: their hosts are discovered through the Nutanix account.
+export const NUTANIX_RESOURCE_TYPES: DeviceMapping[] = [
+  DeviceMapping.NUTANIX_CLUSTER,
+  DeviceMapping.NUTANIX_HOST,
+  DeviceMapping.NUTANIX_STORAGE_POOL,
+  DeviceMapping.NUTANIX_STORAGE_CONTAINER,
+  DeviceMapping.NUTANIX_DISK
+];
+
 @Injectable({
   providedIn: 'root'
 })
 export class DevicesMonitoringConfigService {
@@ near: buildForm() in export class DevicesMonitoringConfigService { @@
     return formData;
   }
 
   buildForm(obj: SNMPCrudType, deviceType?: string, onPublicCloudVmConfig?: boolean, devicePlatform?: string) {
-    if (deviceType === DeviceMapping.VERGEIO_VIRTUAL_MACHINE || deviceType === DeviceMapping.VERGEIO_CLUSTER || deviceType === DeviceMapping.VERGEIO_DATASTORE || deviceType === DeviceMapping.VERGEIO_NETWORK) {
+    if (deviceType === DeviceMapping.VERGEIO_VIRTUAL_MACHINE || deviceType === DeviceMapping.VERGEIO_CLUSTER || deviceType === DeviceMapping.VERGEIO_DATASTORE || deviceType === DeviceMapping.VERGEIO_NETWORK || NUTANIX_RESOURCE_TYPES.includes(deviceType as DeviceMapping)) {
       this.form = this.builder.group({
         connection_type: ['API', [Validators.required, NoWhitespaceValidator]]
       });
       return this.form;
`````

### 11. nutanix-cluster-details.component.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/nutanix/nutanix-clusters/nutanix-cluster-details/nutanix-cluster-details.component.ts`
Change: edit

Purpose: Global search and topology can open this page without a device in session storage. Fall back to an empty device and take the name from the response. DeviceMapping.CLUSTER in the fallback is intended: the cluster list stores the same value. The host details page does not read session storage, so it needs no such change.

`````diff
@@ near: use the code lines below to find the place @@
 import { StorageService, StorageType } from 'src/app/shared/app-storage/storage.service';
 import { HttpErrorResponse } from '@angular/common/http';
 import { takeUntil } from 'rxjs/operators';
 import { AppSpinnerService } from 'src/app/shared/app-spinner/app-spinner.service';
+import { DeviceMapping } from 'src/app/shared/app-utility/app-utility.service';
 import { cloneDeep as _clone } from 'lodash-es';
 import { DeviceTabData } from '../../../device-tab/device-tab.component';
 import { NutanixClusterDetailsType } from 'src/app/shared/SharedEntityTypes/nutanix.type';
 
@@ near: ngOnInit() in export class NutanixClusterDetailsComponent implements OnInit, OnDestroy { @@
     });
   }
 
   ngOnInit(): void {
-    this.device = <DeviceTabData>this.storageService.getByKey('device', StorageType.SESSIONSTORAGE);
+    this.device = <DeviceTabData>this.storageService.getByKey('device', StorageType.SESSIONSTORAGE) || { name: '', deviceType: DeviceMapping.CLUSTER };
     this.route.paramMap.subscribe((params: ParamMap) => this.device.uuid = params.get('clusterId'));
     this.getClusterDetails();
     this.getClusterGraphs();
   }
@@ near: getClusterDetails() in export class NutanixClusterDetailsComponent implements OnInit, OnDestroy { @@
     this.spinner.start(this.clusterUsageViewData.loader);
     this.clusterUsageViewData.form = _clone(this.svc.getForm('CPU'));
     this.svc.getClusterDetails(this.pcId, this.clusterId).pipe(takeUntil(this.ngUnsubscribe)).subscribe(res => {
       this.clusterDetails = res;
+      this.device.name = res?.name || this.device.name;
       this.vmSummaryViewData.chartData = this.svc.convertToVMSummaryChartData(res);
       this.componentSummaryViewData.chartData = this.svc.convertToComponentSummaryChartData(res);
       this.clusterUsageViewData.chartData = this.svc.convertToClusterUsageChartData(this.clusterUsageViewData.options[0], res);
       this.spinner.stop(this.vmSummaryViewData.loader);
`````

### 12. nutanix-clusters.component.html

File: `uldb/ngx-unity/src/app/united-cloud/shared/nutanix/nutanix-clusters/nutanix-clusters.component.html`
Change: edit

Purpose: Statistics button in the actions column, before the ticket button.

`````diff
@@ near: use the code lines below to find the place @@
                             <td class="tdw-10">
                                 <div [tooltip]="view.memoryUsage">{{view.memoryUsage}}</div>
                             </td>
                             <td class="action-icons-column">
+                                <button class="action-icons mb-0 fas fa-chart-line font-sm ml-1" container="body"
+                                    [tooltip]="view.statsTooltipMessage" (click)="goToStats(view)" accessControl
+                                    moduleName="Monitoring" accessType="View Monitoring"
+                                    elementType="actionbtn"></button>
                                 <button class="action-icons mb-0 fas fa-ticket-alt font-sm ml-1"
                                     tooltip="Manage by creating support ticket" (click)="createTicket(view)"></button>
                             </td>
                         </tr>
`````

### 13. nutanix-clusters.component.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/nutanix/nutanix-clusters/nutanix-clusters.component.ts`
Change: edit

Purpose: New goToStats(). It navigates with `view.id`, because the monitoring API uses the numeric id. goToDetails() keeps `view.uuid`.

`````diff
@@ near: goToDetails() in export class NutanixClustersComponent implements OnInit, OnDestroy { @@
     this.storageService.put('device', { name: view.name, deviceType: DeviceMapping.CLUSTER}, StorageType.SESSIONSTORAGE);
     this.router.navigate([view.uuid, 'details'], { relativeTo: this.route });
   }
 
+  goToStats(view: NutanixClusterViewData) {
+    this.storageService.put('device', { name: view.name, deviceType: DeviceMapping.NUTANIX_CLUSTER, configured: view.monitoring?.configured }, StorageType.SESSIONSTORAGE);
+    if (view.monitoring?.configured && view.monitoring?.enabled) {
+      this.router.navigate([view.id, 'zbx', 'monitoring-graphs'], { relativeTo: this.route });
+    } else {
+      this.router.navigate([view.id, 'zbx', 'configure'], { relativeTo: this.route });
+    }
+  }
+
   createTicket(data: NutanixClusterViewData) {
     this.ticketService.createTicket({
       subject: TICKET_SUBJECT(DeviceMapping.CLUSTER, data.name), 
       metadata: CLUSTER_TICKET_METADATA(DeviceMapping.CLUSTER, data.name)
`````

### 14. nutanix-clusters.service.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/nutanix/nutanix-clusters/nutanix-clusters.service.ts`
Change: edit

Purpose: Fill id, monitoring and the button tooltip in the view data, and declare them on NutanixClusterViewData.

`````diff
@@ near: top of file @@
 import { HttpClient, HttpParams } from '@angular/common/http';
 import { Injectable } from '@angular/core';
 import { Observable } from 'rxjs';
+import { DeviceMonitoringType } from 'src/app/shared/SharedEntityTypes/devices-monitoring.type';
 import { NutanixClusterType } from 'src/app/shared/SharedEntityTypes/nutanix.type';
 import { PaginatedResult } from 'src/app/shared/SharedEntityTypes/paginated.type';
 import { NUTANIX_CLUSTER } from 'src/app/shared/api-endpoint.const';
 import { SearchCriteria } from 'src/app/shared/table-functionality/search-criteria';
@@ near: converToViewData() in export class NutanixClustersService { @@
   converToViewData(data: NutanixClusterType[]): NutanixClusterViewData[] {
     let viewData: NutanixClusterViewData[] = [];
     data.map(d => {
       let a = new NutanixClusterViewData();
+      a.id = d.id;
       a.uuid = d.uuid;
       a.name = d.name;
       a.aosVersion = d.aos_version ? d.aos_version : 'NA';
       a.ipAddress = d.ip_address ? d.ip_address : 'NA';
@@ near: converToViewData() in export class NutanixClustersService { @@
       a.hypervisors = d.hypervisors;
       a.upgradeStatus = d.upgrade_status;
       a.clusterRunway = d.cluster_runway;
       a.inefficientVms = d.inefficient_vms;
+      a.monitoring = d.monitoring;
+      a.statsTooltipMessage = !d.monitoring?.configured ? 'Configure Monitoring' : !d.monitoring.enabled ? 'Enable monitoring' : 'Statistics';
       viewData.push(a);
     });
     return viewData;
   }
 }
 
 export class NutanixClusterViewData {
   constructor() { }
+  id: number;
   uuid: string;
   name: string;
   aosVersion: string;
   hostCount: number;
@@ near: export class NutanixClusterViewData { @@
   hypervisors: string;
   upgradeStatus: string;
   clusterRunway: string;
   inefficientVms: number;
+  monitoring: DeviceMonitoringType;
+  statsTooltipMessage: string;
 }
`````

### 15. nutanix-disks.component.html

File: `uldb/ngx-unity/src/app/united-cloud/shared/nutanix/nutanix-disks/nutanix-disks.component.html`
Change: edit

Purpose: Statistics button in the actions column, before the ticket button.

`````diff
@@ near: use the code lines below to find the place @@
                                 <ng-container [ngTemplateOutlet]='storageCapacity'
                                     [ngTemplateOutletContext]="{view:view}"></ng-container>
                             </td>
                             <td class="action-icons-column">
+                                <button class="action-icons mb-0 fas fa-chart-line font-sm ml-1" container="body"
+                                    [tooltip]="view.statsTooltipMessage" (click)="goToStats(view)" accessControl
+                                    moduleName="Monitoring" accessType="View Monitoring"
+                                    elementType="actionbtn"></button>
                                 <button class="action-icons mb-0 fas fa-ticket-alt font-sm ml-1"
                                     tooltip="Manage by creating support ticket" (click)="createTicket(view)"></button>
                             </td>
                         </tr>
`````

### 16. nutanix-disks.component.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/nutanix/nutanix-disks/nutanix-disks.component.ts`
Change: edit

Purpose: New goToStats(). It navigates with `view.id`, because the monitoring API uses the numeric id. goToDetails() keeps `view.uuid`. Disks have no name, so the title uses the disk id.

`````diff
@@ near: goToDetails() in export class NutanixDisksComponent implements OnInit, OnDestroy { @@
     this.storageService.put('device', { name: view.hostName, deviceType: DeviceMapping.DISK}, StorageType.SESSIONSTORAGE);
     this.router.navigate([view.uuid, 'details'], { relativeTo: this.route });
   }
 
+  goToStats(view: NutanixDiskViewData) {
+    this.storageService.put('device', { name: `Disk ${view.diskId}`, deviceType: DeviceMapping.NUTANIX_DISK, configured: view.monitoring?.configured }, StorageType.SESSIONSTORAGE);
+    if (view.monitoring?.configured && view.monitoring?.enabled) {
+      this.router.navigate([view.id, 'zbx', 'monitoring-graphs'], { relativeTo: this.route });
+    } else {
+      this.router.navigate([view.id, 'zbx', 'configure'], { relativeTo: this.route });
+    }
+  }
+
   createTicket(data: NutanixDiskViewData) {
     this.ticketService.createTicket({
       subject: TICKET_SUBJECT(DeviceMapping.DISK, data.hostName), metadata: DISK_TICKET_METADATA(DeviceMapping.DISK, data.hostName, data.storageUsage.toString())
     }, DeviceMapping.DISK);
`````

### 17. nutanix-disks.service.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/nutanix/nutanix-disks/nutanix-disks.service.ts`
Change: edit

Purpose: Fill id, monitoring and the button tooltip in the view data, and declare them on NutanixDiskViewData.

`````diff
@@ near: top of file @@
 import { HttpClient, HttpParams } from '@angular/common/http';
 import { Injectable } from '@angular/core';
 import { Observable } from 'rxjs';
+import { DeviceMonitoringType } from 'src/app/shared/SharedEntityTypes/devices-monitoring.type';
 import { NutanixDiskType } from 'src/app/shared/SharedEntityTypes/nutanix.type';
 import { PaginatedResult } from 'src/app/shared/SharedEntityTypes/paginated.type';
 import { SearchCriteria } from 'src/app/shared/table-functionality/search-criteria';
 import { TableApiServiceService } from 'src/app/shared/table-functionality/table-api-service.service';
@@ near: converToViewData() in export class NutanixDisksService { @@
   converToViewData(data: NutanixDiskType[]): NutanixDiskViewData[] {
     let viewData: NutanixDiskViewData[] = [];
     data.map(d => {
       let a = new NutanixDiskViewData();
+      a.id = d.id;
       a.uuid = d.uuid;
       a.diskId = d.disk_id;
       a.hostName = d.host_name ? d.host_name : 'NA';
       a.serialNumber = d.serial_number ? d.serial_number : 'NA';
@@ near: converToViewData() in export class NutanixDisksService { @@
       a.storageUsage = d.storage_usage ? d.storage_usage : 'NA';
       a.storageUsagePct = d.storage_usage_pct ? d.storage_usage_pct : 'NA';
       a.storageFreePct = d.free_storage_pct ? d.free_storage_pct : 'NA';
       a.diskAvgIOLatency = d.disk_avg_io_latency ? d.disk_avg_io_latency : 'NA';
+      a.monitoring = d.monitoring;
+      a.statsTooltipMessage = !d.monitoring?.configured ? 'Configure Monitoring' : !d.monitoring.enabled ? 'Enable monitoring' : 'Statistics';
       viewData.push(a);
     });
     return viewData;
   }
 }
 
 export class NutanixDiskViewData {
   constructor(){}
+  id: number;
   diskId: string;
   uuid: string;
   serialNumber: string;
   hostName: string;
@@ near: export class NutanixDiskViewData { @@
   storageUsagePct: string;
   diskIOBandwidth: string;
   diskAvgIOLatency: string;
   diskIOPS: string;
+  monitoring: DeviceMonitoringType;
+  statsTooltipMessage: string;
 }
`````

### 18. nutanix-hosts.component.html

File: `uldb/ngx-unity/src/app/united-cloud/shared/nutanix/nutanix-hosts/nutanix-hosts.component.html`
Change: edit

Purpose: Statistics button in the actions column, before the ticket button.

`````diff
@@ near: use the code lines below to find the place @@
                             <td class="tdw-8">
                                 <div [tooltip]="view.memoryUsage">{{view.memoryUsage}}</div>
                             </td>
                             <td class="action-icons-column">
+                                <button class="action-icons mb-0 fas fa-chart-line font-sm ml-1" container="body"
+                                    [tooltip]="view.statsTooltipMessage" (click)="goToStats(view)" accessControl
+                                    moduleName="Monitoring" accessType="View Monitoring"
+                                    elementType="actionbtn"></button>
                                 <button class="action-icons mb-0 fas fa-ticket-alt font-sm ml-1"
                                     tooltip="Manage by creating support ticket" (click)="createTicket(view)"></button>
                             </td>
                         </tr>
`````

### 19. nutanix-hosts.component.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/nutanix/nutanix-hosts/nutanix-hosts.component.ts`
Change: edit

Purpose: New goToStats(). It navigates with `view.id`, because the monitoring API uses the numeric id. goToDetails() keeps `view.uuid`.

`````diff
@@ near: goToDetails() in export class NutanixHostsComponent implements OnInit, OnDestroy { @@
     this.storageService.put('device', { name: view.name, deviceType: DeviceMapping.HOST}, StorageType.SESSIONSTORAGE);
     this.router.navigate([view.uuid, 'details'], { relativeTo: this.route });
   }
 
+  goToStats(view: NutanixHostViewData) {
+    this.storageService.put('device', { name: view.name, deviceType: DeviceMapping.NUTANIX_HOST, configured: view.monitoring?.configured }, StorageType.SESSIONSTORAGE);
+    if (view.monitoring?.configured && view.monitoring?.enabled) {
+      this.router.navigate([view.id, 'zbx', 'monitoring-graphs'], { relativeTo: this.route });
+    } else {
+      this.router.navigate([view.id, 'zbx', 'configure'], { relativeTo: this.route });
+    }
+  }
+
   createTicket(data: NutanixHostViewData) {
     this.ticketService.createTicket({
       subject: TICKET_SUBJECT(DeviceMapping.HOST, data.name), metadata: HOST_TICKET_METADATA(DeviceMapping.HOST, data.name, data.memoryUsage.toString())
     }, DeviceMapping.HOST);
`````

### 20. nutanix-hosts.service.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/nutanix/nutanix-hosts/nutanix-hosts.service.ts`
Change: edit

Purpose: Fill id, monitoring and the button tooltip in the view data, and declare them on NutanixHostViewData. The last removed and added lines only add a line break at the end of the file.

`````diff
@@ near: top of file @@
 import { HttpClient, HttpParams } from '@angular/common/http';
 import { Injectable } from '@angular/core';
 import { Observable } from 'rxjs';
+import { DeviceMonitoringType } from 'src/app/shared/SharedEntityTypes/devices-monitoring.type';
 import { NutanixHostDetailsType } from 'src/app/shared/SharedEntityTypes/nutanix.type';
 import { PaginatedResult } from 'src/app/shared/SharedEntityTypes/paginated.type';
 import { SearchCriteria } from 'src/app/shared/table-functionality/search-criteria';
 import { TableApiServiceService } from 'src/app/shared/table-functionality/table-api-service.service';
@@ near: converToViewData() in export class NutanixHostsService { @@
   converToViewData(data: NutanixHostDetailsType[]): NutanixHostViewData[] {
     let viewData: NutanixHostViewData[] = [];
     data.map(d => {
       let a = new NutanixHostViewData();
+      a.id = d.id;
       a.uuid = d.uuid;
       a.name = d.name;
       a.hostIp = d.host_ip;
       a.cvmIp = d.cvm_ip;
@@ near: converToViewData() in export class NutanixHostsService { @@
       a.diskIoLatency = d.disk_io_latency;
       a.diskIops = d.disk_iops;
       a.diskIoBandwidth = d.disk_io_bandwidth;
       
+      a.monitoring = d.monitoring;
+      a.statsTooltipMessage = !d.monitoring?.configured ? 'Configure Monitoring' : !d.monitoring.enabled ? 'Enable monitoring' : 'Statistics';
       viewData.push(a);
     });
     return viewData;
   }
 }
 export class NutanixHostViewData {
   constructor() { }
+  id: number;
   name: string;
   uuid: string;
   hostIp: string;
   cvmIp: string;
@@ near: export class NutanixHostViewData { @@
   totalStorage: string;
   memoryCapacityBytes: string;
   totalStorageBytes: string;
   cpuCapacityHz: string;
-}
+  monitoring: DeviceMonitoringType;
+  statsTooltipMessage: string;
+}
`````

### 21. nutanix-storage-containers.component.html

File: `uldb/ngx-unity/src/app/united-cloud/shared/nutanix/nutanix-storage-containers/nutanix-storage-containers.component.html`
Change: edit

Purpose: Statistics button in the actions column, before the ticket button.

`````diff
@@ near: use the code lines below to find the place @@
                                 <ng-container [ngTemplateOutlet]='storageCapacity'
                                     [ngTemplateOutletContext]="{view:view}"></ng-container>
                             </td>
                             <td class="action-icons-column">
+                                <button class="action-icons mb-0 fas fa-chart-line font-sm ml-1" container="body"
+                                    [tooltip]="view.statsTooltipMessage" (click)="goToStats(view)" accessControl
+                                    moduleName="Monitoring" accessType="View Monitoring"
+                                    elementType="actionbtn"></button>
                                 <button class="action-icons mb-0 fas fa-ticket-alt font-sm ml-1"
                                     tooltip="Manage by creating support ticket" (click)="createTicket(view)"></button>
                             </td>
                         </tr>
`````

### 22. nutanix-storage-containers.component.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/nutanix/nutanix-storage-containers/nutanix-storage-containers.component.ts`
Change: edit

Purpose: New goToStats(). It navigates with `view.id`, because the monitoring API uses the numeric id. goToDetails() keeps `view.uuid`.

`````diff
@@ near: goToDetails() in export class NutanixStorageContainersComponent implements OnInit,OnDestroy { @@
     this.storageService.put('device', { name: view.name, deviceType: DeviceMapping.HOST}, StorageType.SESSIONSTORAGE);
     this.router.navigate([view.uuid, 'details'], { relativeTo: this.route });
   }
 
+  goToStats(view: NutanixStorageContainersViewData) {
+    this.storageService.put('device', { name: view.name, deviceType: DeviceMapping.NUTANIX_STORAGE_CONTAINER, configured: view.monitoring?.configured }, StorageType.SESSIONSTORAGE);
+    if (view.monitoring?.configured && view.monitoring?.enabled) {
+      this.router.navigate([view.id, 'zbx', 'monitoring-graphs'], { relativeTo: this.route });
+    } else {
+      this.router.navigate([view.id, 'zbx', 'configure'], { relativeTo: this.route });
+    }
+  }
+
   createTicket(data: NutanixStorageContainersViewData) {
     this.ticketService.createTicket({
       subject: TICKET_SUBJECT(DeviceMapping.STORAGE_CONTAINERS, data.name), metadata: STORAGE_CONTAINERS_TICKET_METADATA(DeviceMapping.STORAGE_CONTAINERS, data.name)
     }, DeviceMapping.STORAGE_CONTAINERS);
`````

### 23. nutanix-storage-containers.service.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/nutanix/nutanix-storage-containers/nutanix-storage-containers.service.ts`
Change: edit

Purpose: Fill id, monitoring and the button tooltip in the view data, and declare them on NutanixStorageContainersViewData.

`````diff
@@ near: top of file @@
 import { HttpClient, HttpParams } from '@angular/common/http';
 import { Injectable } from '@angular/core';
 import { Observable } from 'rxjs';
+import { DeviceMonitoringType } from 'src/app/shared/SharedEntityTypes/devices-monitoring.type';
 import { NutanixStorageContainerType } from 'src/app/shared/SharedEntityTypes/nutanix.type';
 import { PaginatedResult } from 'src/app/shared/SharedEntityTypes/paginated.type';
 import { SearchCriteria } from 'src/app/shared/table-functionality/search-criteria';
 import { TableApiServiceService } from 'src/app/shared/table-functionality/table-api-service.service';
@@ near: converToViewData() in export class NutanixStorageContainersService { @@
   converToViewData(data: NutanixStorageContainerType[]): NutanixStorageContainersViewData[] {
     let viewData: NutanixStorageContainersViewData[] = [];
     data.map(d => {
       let a = new NutanixStorageContainersViewData();
+      a.id = d.id;
       a.uuid = d.uuid;
       a.name = d.name;
       a.replicationFactor = d.replication_factor;
       // a.nodes = d.nodes;
@@ near: converToViewData() in export class NutanixStorageContainersService { @@
       a.controllerLatency = d.controller_latency;
       // a.status = d.status == 'Enabled' ? true : false;
       // a.statusIcon = a.status ? 'fa-toggle-on' : 'fa-toggle-off';
       // a.statusTooltip = a.status ? 'Enable' : 'Disable';
+      a.monitoring = d.monitoring;
+      a.statsTooltipMessage = !d.monitoring?.configured ? 'Configure Monitoring' : !d.monitoring.enabled ? 'Enable monitoring' : 'Statistics';
       viewData.push(a);
     });
     return viewData;
   }
 }
 
 export class NutanixStorageContainersViewData {
   constructor(){}
+  id: number;
   name: string;
   uuid: string;
   replicationFactor: number;
   nodeUUID: null;
@@ near: export class NutanixStorageContainersViewData { @@
   controllerBandWidth: string;
   controllerLatency: string;
   freeSpaceBytes: string;
   usedSpaceBytes: string;
+  monitoring: DeviceMonitoringType;
+  statsTooltipMessage: string;
 }
`````

### 24. nutanix-storage-pools.component.html

File: `uldb/ngx-unity/src/app/united-cloud/shared/nutanix/nutanix-storage-pools/nutanix-storage-pools.component.html`
Change: edit

Purpose: Statistics button in the actions column, before the ticket button.

`````diff
@@ near: use the code lines below to find the place @@
                             <td class="tdw-10">
                                 <div [tooltip]="view.controllerLatency">{{view.controllerLatency}}</div>
                             </td>
                             <td class="action-icons-column">
+                                <button class="action-icons mb-0 fas fa-chart-line font-sm ml-1" container="body"
+                                    [tooltip]="view.statsTooltipMessage" (click)="goToStats(view)" accessControl
+                                    moduleName="Monitoring" accessType="View Monitoring"
+                                    elementType="actionbtn"></button>
                                 <button class="action-icons mb-0 fas fa-ticket-alt font-sm ml-1"
                                     tooltip="Manage by creating support ticket" (click)="createTicket(view)"></button>
                             </td>
                         </tr>
`````

### 25. nutanix-storage-pools.component.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/nutanix/nutanix-storage-pools/nutanix-storage-pools.component.ts`
Change: edit

Purpose: New goToStats(). It navigates with `view.id`, because the monitoring API uses the numeric id. goToDetails() keeps `view.uuid`.

`````diff
@@ near: goToDetails() in export class NutanixStoragePoolsComponent implements OnInit, OnDestroy { @@
     this.storageService.put('device', { name: view.name, deviceType: DeviceMapping.STORAGE_POOLS}, StorageType.SESSIONSTORAGE);
     this.router.navigate([view.uuid, 'details'], { relativeTo: this.route });
   }
 
+  goToStats(view: NutanixStoragePoolViewData) {
+    this.storageService.put('device', { name: view.name, deviceType: DeviceMapping.NUTANIX_STORAGE_POOL, configured: view.monitoring?.configured }, StorageType.SESSIONSTORAGE);
+    if (view.monitoring?.configured && view.monitoring?.enabled) {
+      this.router.navigate([view.id, 'zbx', 'monitoring-graphs'], { relativeTo: this.route });
+    } else {
+      this.router.navigate([view.id, 'zbx', 'configure'], { relativeTo: this.route });
+    }
+  }
+
   createTicket(data: NutanixStoragePoolViewData) {
     this.ticketService.createTicket({
       subject: TICKET_SUBJECT(DeviceMapping.STORAGE_POOLS, data.name), metadata: STORAGE_POOLS_TICKET_METADATA(DeviceMapping.STORAGE_POOLS, data.name)
     }, DeviceMapping.STORAGE_POOLS);
`````

### 26. nutanix-storage-pools.service.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/nutanix/nutanix-storage-pools/nutanix-storage-pools.service.ts`
Change: edit

Purpose: Fill id, monitoring and the button tooltip in the view data, and declare them on NutanixStoragePoolViewData.

`````diff
@@ near: top of file @@
 import { HttpClient, HttpParams } from '@angular/common/http';
 import { Injectable } from '@angular/core';
 import { Observable } from 'rxjs';
+import { DeviceMonitoringType } from 'src/app/shared/SharedEntityTypes/devices-monitoring.type';
 import { NutanixStoragePoolType } from 'src/app/shared/SharedEntityTypes/nutanix.type';
 import { PaginatedResult } from 'src/app/shared/SharedEntityTypes/paginated.type';
 import { SearchCriteria } from 'src/app/shared/table-functionality/search-criteria';
 import { TableApiServiceService } from 'src/app/shared/table-functionality/table-api-service.service';
@@ near: converToViewData() in export class NutanixStoragePoolsService { @@
   converToViewData(data: NutanixStoragePoolType[]): NutanixStoragePoolViewData[] {
     let viewData: NutanixStoragePoolViewData[] = [];
     data.map(d => {
       let a = new NutanixStoragePoolViewData();
+      a.id = d.id;
       a.uuid = d.uuid;
       a.name = d.name;
       a.disks = d.disks;
       a.totalstorage = d.total_storage;
@@ near: converToViewData() in export class NutanixStoragePoolsService { @@
       a.freeStoragePct = d.free_storage_pct;
       a.controllerIOPS = d.controller_iops;
       a.controllerBW = d.controller_bw;
       a.controllerLatency = d.controller_latency
+      a.monitoring = d.monitoring;
+      a.statsTooltipMessage = !d.monitoring?.configured ? 'Configure Monitoring' : !d.monitoring.enabled ? 'Enable monitoring' : 'Statistics';
       viewData.push(a);
     });
     return viewData;
   }
 }
 
 export class NutanixStoragePoolViewData {
   constructor(){}
+  id: number;
   uuid: string;
   name: string;
   disks: number;
   freeSpace: string;
@@ near: export class NutanixStoragePoolViewData { @@
   controllerIOPS: string;
   controllerBW: string;
   controllerLatency: string;
   freeStoragePct: string;
+  monitoring: DeviceMonitoringType;
+  statsTooltipMessage: string;
 }
`````

### 27. nutanix.component.html

File: `uldb/ngx-unity/src/app/united-cloud/shared/nutanix/nutanix.component.html`
Change: edit

Purpose: Web console button between the statistics and ticket buttons. It shows only when the server allows a session.

`````diff
@@ near: use the code lines below to find the place @@
                                                     accessControl moduleName="Private Cloud"
                                                     accessType="Remote Management" elementType="actionbtn">
                                                 </button>
 
+                                                <button *ngIf="view?.showRemoteWebAccessButton"
+                                                    class="action-icons mb-0 fas fa-external-link-alt font-sm ml-1"
+                                                    [tooltip]="remoteWebLaunching ? 'Opening Remote Web Viewer' : view.newTabTooltipMessage"
+                                                    [disabled]="remoteWebLaunching"
+                                                    [ngClass]="{'action-icons-disabled': remoteWebLaunching || !view.isNewTabEnabled}"
+                                                    (click)="webAccessNewTab(view)"></button>
+
                                                 <button class="action-icons mb-0 fas fa-ticket-alt font-sm ml-1"
                                                     tooltip="Manage by creating support ticket"
                                                     (click)="createTicket()"></button>
                                             </td>
`````

### 28. nutanix.component.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/nutanix/nutanix.component.ts`
Change: edit

Purpose: Open the Nutanix web console through RemoteAccessService in a new tab. The tab is opened before the API call, else the browser blocks it as a popup. Do not fall back to the private cloud uuid when resource_id is missing. The `this.view = ...` line must come after platformType is set. The new methods go inside the class, after the last existing method. The removed and added closing brace is the same class brace: the file only gains a line break at the end.

`````diff
@@ near: top of file @@
 import { HttpErrorResponse } from '@angular/common/http';
 import { Component, OnDestroy, OnInit } from '@angular/core';
 import { ActivatedRoute, Router, ParamMap } from '@angular/router';
 import { Subject } from 'rxjs';
-import { takeUntil } from 'rxjs/operators';
+import { finalize, takeUntil } from 'rxjs/operators';
+import { AppLevelService } from 'src/app/app-level.service';
 import { PrivateCloudType } from 'src/app/shared/SharedEntityTypes/private-cloud.type';
 import { AppNotificationService } from 'src/app/shared/app-notification/app-notification.service';
 import { Notification } from 'src/app/shared/app-notification/notification.type';
 import { AppSpinnerService } from 'src/app/shared/app-spinner/app-spinner.service';
@@ near: use the code lines below to find the place @@
 import { StorageService } from 'src/app/shared/app-storage/storage.service';
 import { FaIconMapping, PlatFormMapping, AppUtilityService, DeviceMapping } from 'src/app/shared/app-utility/app-utility.service';
 import { TICKET_SUBJECT, SUMMARY_TICKET_METADATA } from 'src/app/shared/create-ticket.const';
 import { PcCrudService } from 'src/app/app-shared-crud/pc-crud/pc-crud.service';
+import { RemoteAccessService } from 'src/app/shared/remote-access/remote-access.service';
 import { SharedCreateTicketService } from 'src/app/shared/shared-create-ticket/shared-create-ticket.service';
 import { environment } from 'src/environments/environment';
 import { NutanixDataStore } from '../entities/nutanix.type';
 import { UsageStatsPercent, UsageData } from '../entities/usage-data.type';
@@ near: export class NutanixComponent implements OnInit, OnDestroy { @@
   summaryData: SummaryViewData;
   statsPercent: UsageStatsPercent = { vcpuPercent: 0, ramPercent: 0, storageDiskPercent: 0 };
   isNutanix: boolean = false;
   nutanixDatastores: NutanixDataStore[] = [];
+  remoteWebLaunching: boolean = false;
 
   constructor(private svc: NutanixService,
     private crudSvc: PcCrudService,
     private route: ActivatedRoute,
@@ near: export class NutanixComponent implements OnInit, OnDestroy { @@
     private utilSvc: AppUtilityService,
     private spinnerService: AppSpinnerService,
     private storageSvc: StorageService,
     private ticketSvc: SharedCreateTicketService,
-    private notificationSvc: AppNotificationService,) {
+    private notificationSvc: AppNotificationService,
+    private appSvc: AppLevelService,
+    private remoteAccessSvc: RemoteAccessService) {
     this.route.parent.paramMap.pipe(takeUntil(this.ngUnsubscribe)).subscribe((params: ParamMap) => {
       this.pcId = params.get('pcId');
     });
   }
@@ near: getPrivateCloud() in export class NutanixComponent implements OnInit, OnDestroy { @@
     this.spinnerService.start('main');
     this.svc.getPrivateCloud(this.pcId).pipe(takeUntil(this.ngUnsubscribe)).subscribe((data: PrivateCloudType) => {
       this.privateCloud = data;
       this.platformType = this.utilSvc.getCloudTypeByPlatformType(this.privateCloud.platform_type);
+      this.view = this.svc.getActionIconViewData(this.privateCloud, this.platformType);
       this.summaryData = this.svc.getSummaryComponentViewData(this.privateCloud);
       this.getUsageData();
       this.pollForUsageDataUpdate();
       this.getNutanixDataStoreDetails();
@@ near: goToStats() in export class NutanixComponent implements OnInit, OnDestroy { @@
     } else {
       this.router.navigate(['zbx', 'configure'], { relativeTo: this.route });
     }
   }
-}
+
+  webAccessNewTab(view: IconViewData) {
+    if (!view?.isNewTabEnabled || this.remoteWebLaunching) {
+      return;
+    }
+    const resourceId = view.remoteWebAccess?.resource_id;
+    if (!resourceId) {
+      this.notificationSvc.error(new Notification('Unable to open Nutanix web console. Resource identifier is missing.'));
+      return;
+    }
+    const viewerWindow = this.openIsolatedViewerTab();
+    if (!viewerWindow) {
+      this.notificationSvc.error(new Notification('Popup blocked. Allow popups for UnityOne and try opening the web console again.'));
+      return;
+    }
+
+    this.remoteWebLaunching = true;
+    const resourceType = view.remoteWebAccess?.resource_type || 'nutanix';
+    this.remoteAccessSvc.createWebLaunch(resourceId, resourceType)
+      .pipe(
+        takeUntil(this.ngUnsubscribe),
+        finalize(() => this.remoteWebLaunching = false)
+      )
+      .subscribe(launch => {
+        if (!launch.viewerUrl) {
+          viewerWindow.close();
+          this.notificationSvc.error(new Notification('Remote web viewer URL was not returned by UnityOne.'));
+          return;
+        }
+        this.appSvc.updateActivityLog(view.deviceType, view.vmId);
+        viewerWindow.location.replace(launch.viewerUrl);
+      }, err => {
+        viewerWindow.close();
+        this.notificationSvc.error(new Notification(this.remoteWebErrorMessage(err)));
+      });
+  }
+
+  private openIsolatedViewerTab(): Window | null {
+    const viewerWindow = window.open('about:blank', '_blank');
+    if (viewerWindow) {
+      viewerWindow.opener = null;
+      try {
+        viewerWindow.document.title = 'Opening UnityOne Remote Web Viewer';
+        viewerWindow.document.body.innerHTML = '<div style="font-family:Arial,sans-serif;padding:24px;">Opening UnityOne Remote Web Viewer...</div>';
+      } catch (e) { }
+    }
+    return viewerWindow;
+  }
+
+  private remoteWebErrorMessage(err: any): string {
+    return err?.error?.error || err?.error?.detail || err?.message || 'Unable to create remote web session. Please try again or contact support.';
+  }
+}
`````

### 29. nutanix.service.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/nutanix/nutanix.service.ts`
Change: edit

Purpose: New NUTANIX branch in getActionIconViewData(), inside the isManagementEnabled block after the VCLOUD branch, and two optional fields on IconViewData.

`````diff
@@ near: use the code lines below to find the place @@
 import { AppLevelService } from 'src/app/app-level.service';
 import { CeleryTask } from 'src/app/shared/SharedEntityTypes/celery-task.type';
 import { KubernetesPodType } from 'src/app/shared/SharedEntityTypes/kubernetes.type';
 import { PaginatedResult } from 'src/app/shared/SharedEntityTypes/paginated.type';
-import { PrivateCloudType } from 'src/app/shared/SharedEntityTypes/private-cloud.type';
+import { PrivateCloudRemoteWebAccessType, PrivateCloudType } from 'src/app/shared/SharedEntityTypes/private-cloud.type';
 import { TaskStatus } from 'src/app/shared/SharedEntityTypes/task-status.type';
 import { PRIVATE_CLOUD_BY_ID, VM_LIST_BY_PLATFORM, PRIVATE_CLOUD_WIDGET_DATA, PRIVATE_CLOUD_ESXI_WIDGET_DATA, PRIVATE_CLOUD_CUSTOM_DEVICES, PRIVATE_CLOUD_CONTAINERS_PODS, POLL_PRIVATE_CLOUD_UPDATE } from 'src/app/shared/api-endpoint.const';
 import { PlatFormMapping } from 'src/app/shared/app-utility/app-utility.service';
 import { UserInfoService } from 'src/app/shared/user-info.service';
@@ near: getActionIconViewData() in export class NutanixService { @@
         view.isNewTabEnabled = (data.proxy.proxy_fqdn ? true : false);
         view.newTabWebAccessUrl = data.proxy.proxy_fqdn;
         view.newTabTooltipMessage = view.isNewTabEnabled ? 'Manage In New Tab' : 'Device Not Configured';
         view.deviceType = 'vclouds/instance';
+      } else if (platFormType == PlatFormMapping.NUTANIX) {
+        view.remoteWebAccess = data.remote_web_access;
+        view.isSameTabEnabled = false;
+        view.sameTabWebAccessUrl = null;
+        view.sameTabTooltipMessage = 'Remote web access opens in a new viewer tab';
+        view.isNewTabEnabled = !!data.remote_web_access?.can_create_session;
+        view.showRemoteWebAccessButton = view.isNewTabEnabled;
+        view.newTabWebAccessUrl = null;
+        view.newTabTooltipMessage = data.remote_web_access?.message || 'Remote web access unavailable';
+        view.deviceType = 'private_cloud';
       }
     } else {
       view.isSameTabEnabled = false;
       view.sameTabTooltipMessage = MANAGEMENT_NOT_ENABLED_MESSAGE();
@@ near: export class IconViewData { @@
   sameTabWebAccessUrl: string;
   isNewTabEnabled: boolean;
   newTabTooltipMessage: string;
   newTabWebAccessUrl: string;
+  remoteWebAccess?: PrivateCloudRemoteWebAccessType;
+  showRemoteWebAccessButton?: boolean;
 
   canChangePassword: boolean;
   deviceType: string;
   constructor() { }
`````

### 30. shared-route.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/shared-route.ts`
Change: edit

Purpose: Statistics routes for the five lists, all in NUTANIX_ROUTES. Each one goes between the list route and its details route. The parameter must be `deviceid` in lower case, because NutanixZabbixComponent reads that name.

`````diff
@@ near: const NUTANIX_ROUTES: Routes = [ @@
                 stepbackCount: 0
             }
         }
     },
+    {
+        path: 'clusters/:deviceid/zbx',
+        component: NutanixZabbixComponent,
+        data: {
+            breadcrumb: {
+                title: 'Clusters',
+                stepbackCount: 2
+            }
+        },
+        children: NUTANIX_ZABBIX_ROUTES
+    },
     {
         path: 'clusters/:clusterId/details',
         component: NutanixClusterDetailsComponent,
         data: {
@@ near: const NUTANIX_ROUTES: Routes = [ @@
                 stepbackCount: 0
             }
         }
     },
+    {
+        path: 'hosts/:deviceid/zbx',
+        component: NutanixZabbixComponent,
+        data: {
+            breadcrumb: {
+                title: 'Hosts',
+                stepbackCount: 2
+            }
+        },
+        children: NUTANIX_ZABBIX_ROUTES
+    },
     {
         path: 'hosts/:hostId/details',
         component: NutanixHostDetailsComponent,
         data: {
@@ near: const NUTANIX_ROUTES: Routes = [ @@
                 stepbackCount: 0
             }
         }
     },
+    {
+        path: 'disks/:deviceid/zbx',
+        component: NutanixZabbixComponent,
+        data: {
+            breadcrumb: {
+                title: 'Disks',
+                stepbackCount: 2
+            }
+        },
+        children: NUTANIX_ZABBIX_ROUTES
+    },
     {
         path: 'disks/:deviceId/details',
         component: NutanixDiskDetailsComponent,
         data: {
@@ near: const NUTANIX_ROUTES: Routes = [ @@
                 stepbackCount: 0
             }
         }
     },
+    {
+        path: 'storagecontainers/:deviceid/zbx',
+        component: NutanixZabbixComponent,
+        data: {
+            breadcrumb: {
+                title: 'Storage Containers',
+                stepbackCount: 2
+            }
+        },
+        children: NUTANIX_ZABBIX_ROUTES
+    },
     {
         path: 'storagecontainers/:scId/details',
         component: NutanixStorageContainersDetailsComponent,
         data: {
@@ near: const NUTANIX_ROUTES: Routes = [ @@
                 stepbackCount: 0
             }
         }
     },
+    {
+        path: 'storagepools/:deviceid/zbx',
+        component: NutanixZabbixComponent,
+        data: {
+            breadcrumb: {
+                title: 'Storage Pools',
+                stepbackCount: 2
+            }
+        },
+        children: NUTANIX_ZABBIX_ROUTES
+    },
     {
         path: 'storagepools/:spId/details',
         component: NutanixStoragePoolsDetailsComponent,
         data: {
`````

### 31. monitoring-configuration.component.html

File: `uldb/ngx-unity/src/app/united-view/monitoring/monitoring-configuration/monitoring-configuration.component.html`
Change: edit

Purpose: Two new options in the Device Type filter. The server already accepts these values.

`````diff
@@ near: use the code lines below to find the place @@
                                 <option [value]="'vcloud'">Vcloud Virtual Machine</option>
                                 <option [value]="'open_stack'">Openstack Virtual Machine</option>
                                 <option [value]="'hyperv'">Hyper-v Virtual Machine</option>
                                 <option [value]="'esxi'">ESXI Virtual Machine</option>
+                                <option [value]="'nutanix'">Nutanix Virtual Machine</option>
+                                <option [value]="'vergeio'">VergeIO Virtual Machine</option>
                                 <option [value]="'virtual_machine'">Custom Virtual Machine</option>
                             </select>
                         </div>
                     </div>
`````

### 32. unity-topology-view.service.ts

File: `uldb/ngx-unity/src/app/united-view/unity-topology/unity-topology-view/unity-topology-view.service.ts`
Change: edit

Purpose: Show the label sent by the server when the type is not known in the UI.

`````diff
@@ near: getNodesandEdges() in export class UnityTopologyViewService { @@
     let nodes = data.nodes.filter((value, index, self) =>
       index === self.findIndex((t) => (t.uuid === value.uuid))
     )
     nodes.map(n => {
-      n.displayType = this.util.getDeviceMappingByDeviceType(n.device_type);
+      n.displayType = this.util.getDeviceMappingByDeviceType(n.device_type) || n.resource_label;
       n.deviceMapping = this.util.getDeviceMappingByDeviceType(n.device_type);
       n.redirectLink = this.dataSvc.getNodeRedirectLink(n);
       n.fa_icon = this.iconService.getIconByDeviceType(this.util.getDeviceMappingByDeviceType(n.device_type));
       if (n.fa_icon == FaIconMapping.VIRTUAL_MACHINE) {
`````

### 33. unity-topologydata.service.ts

File: `uldb/ngx-unity/src/app/united-view/unity-topology/unity-topologydata.service.ts`
Change: edit

Purpose: All Nutanix nodes open the details link sent by the server. If a `nutanix` case already exists in getNodeRedirectLink(), replace it instead of adding a second one.

`````diff
@@ near: getNodeRedirectLink() in export class UnityTopologydataService { @@
       case 'esxi': return `/unitycloud/devices/vms/esxi/${node.uuid}/zbx/details`;
       case 'open_stack': return `/unitycloud/devices/vms/openstack/`;
       case 'g3_kvm': return `/unitycloud/devices/vms/g3kvm/`;
       case 'proxmox': return `/unitycloud/devices/vms/proxmox/`;
+      // The server sends the details page link for all Nutanix resources.
+      case 'nutanix':
+      case 'nutanix_cluster':
+      case 'nutanix_host':
+      case 'nutanix_storage_pool':
+      case 'nutanix_storage_container':
+      case 'nutanix_disk': return node.details_url || null;
       case 'vm':
       case 'virtual_machine': return `/unitycloud/devices/vms/custom/${node.uuid}/zbx/details`;
       case 'instance': return `/unitycloud/devices/vms/aws/`;
       case 'azurevirtualmachine': return `/unitycloud/devices/vms/azure/`;
`````

### 34. usf-device-mapping.service.ts

File: `uldb/ngx-unity/src/app/unity-setup/unity-setup-finops/usf-device-mapping/usf-device-mapping.service.ts`
Change: edit

Purpose: Nutanix Host in the Device Mapping types. Another branch (Nutanix-story) may have added it already, maybe with another label. If an option with value `nutanix_host` is there, skip this. Other files export a list with the same name `deviceTypes`. They stay as they are.

`````diff
@@ near: export const deviceTypes: { label: string, value: string }[] = [ @@
   { label: 'vCloud Virtual Machine', value: 'vcloud' },
   { label: 'ESXI Virtual Machine', value: 'esxi' },
   { label: 'Hyper-V Virtual Machine', value: 'hyperv' },
   { label: 'Nutanix Virtual Machine', value: 'nutanix' },
+  { label: 'Nutanix Host', value: 'nutanix_host' },
   { label: 'OpenStack Virtual Machine', value: 'open_stack' },
   { label: 'Custom Virtual Machine', value: 'virtual_machine' },
 ];
`````


## Step 3: check your work

- All 34 files are changed, already had the change, or are listed as a problem.
- No duplicate `case`, import, route or option was added.
- Every new symbol is imported, and no import is left unused by these changes.
- The final diff has nothing unrelated. If the code here matched the other copy it is 397 added
  and 12 removed lines. A small difference is fine if you can explain it.
  If you cannot run a git diff, say that this point was not checked.
- In api-endpoint.const.ts, each of these 15 functions has exactly one case for each of the five new types (75 lines): `MONITORING_CONFIGURATION_BY_DEVICE_TYPE`, `TOGGLE_MONITORING_BY_DEVICE_TYPE`, `GET_DEVICE_MONITORING_BY_DEVICE_TYPE`, `ZABBIX_DEVICE_DATA_BY_DEVICE_TYPE`, `ZABBIX_DEVICE_ALERTS_BY_DEVICE_TYPE_AND_DEVICE_ID`, `ZABBIX_DEVICE_GRAPHS`, `MANAGE_ZABBIX_DEVICE_GRAPH`, `ZABBIX_DEVICE_GRAPH_IMAGE`, `ZABBIX_DEVICE_GRAPH_ITEMS`, `ZABBIX_DEVICE_GRAPH_NUMBERIC_ITEMS`, `ZABBIX_SENSOR_DATA_BY_DEVICE_TYPE`, `TRIGGERS_BY_DEVICE_TYPE`, `ZABBIX_DEVICE_GRAPH_BY_DEVICE_TYPE`, `DEVICE_BY_ID`, `ZABBIX_DEVICE_EVENTS_BY_DEVICE_TYPE_AND_DEVICE_ID`.
- In each of those functions, the five cases end the same way as the `NUTANIX_VIRTUAL_MACHINE` case in that function.
- `GET_SCRIPT` and `DEVICES_LIST_BY_DEVICE_TYPE` in the same file have no new case.
- shared-route.ts has five new `:deviceid/zbx` routes: clusters, hosts, disks, storagecontainers and storagepools. Virtual disks have none.
- The five list pages navigate with `view.id` for statistics and still with `view.uuid` for details.
- `getMonitoringPath()` in app-search.service.ts returns before the monitoring checks for `nutanix_host` and `nutanix_cluster`.
- In `goToSelectedRecord()` of app-search.component.ts, `this.router.navigate([view.url])` is still there once in the `else` branch.
- `getActionIconViewData()` in nutanix.service.ts still sets the VMware, OpenStack and vCloud values as before.

## Step 4: report back

- Files applied as written.
- Files where the code was different, and how you adapted the change.
- Changes that were already present.
- Anything not applied, and why.

Then ask the user to run Step 5 in a new session, and to build and test:

- Nutanix private cloud: the Statistics icon on Clusters, Hosts, Storage Pools, Storage Containers and Disks. It opens the graphs when monitoring is on, else the Configuration tab with only API.
- The back button from those statistics pages returns to the list, and opening details by name still works.
- Nutanix VM statistics and configuration still work, and so do VergeIO ones.
- Nutanix private cloud summary: the web console icon shows only when the server allows a session, and opens the console in a new tab.
- Summary pages of other private clouds, such as vCenter, look the same as before.
- Global search: a Nutanix VM, Host and Cluster each open the right page. Switch and vCenter VM results still open as before.
- Unity Topology for a Nutanix private cloud: names, icons and the links to details pages.
- Device Mapping: "Nutanix Host" lists the hosts and can be saved.
- Unity View > Monitoring > Configure Monitoring: filter by Nutanix and by VergeIO virtual machines. Activate works for both. Edit offers only Agent and SNMP, so the server is expected to reject it for VergeIO, which supports only API.

## Step 5: independent check, in a NEW session

Do this step only if the user asked you to CHECK the changes, not to apply them. It must be a
session that did not apply them.

You are read-only: do not edit, commit or call any API. Do not trust the report of the session that
applied the changes. Look at the code yourself.

1. For each of the 34 files in Step 2, open the current file and look for every `+` and `-` line.
2. Give each file one result:
   - PASS: every change is there as written, in the right class and function.
   - ADAPTED: the text differs, but the code does what "Purpose" says. Show the difference.
   - MISSING: all or part of a change is not there.
   - WRONG: it is in the wrong place, is duplicated, or does not do what "Purpose" says.
3. Read the uncommitted diff of the repo. Report each removed line that is not marked `-` in Step 2,
   and each changed file that is not in Step 2. These may be newer code lost by mistake.
4. Go through the Step 1 and Step 3 lists again.
5. Report the count of each result out of 34, then details for everything that is not PASS. If you
   could not check something, say so. Never mark it PASS.
