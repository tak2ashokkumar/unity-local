# Nutanix UI changes

- Goal: monitoring support for Nutanix VMs, the same way other VM types have it, and Nutanix in the
  search, device mapping, hypervisor and monitoring setup pages.
- Project: ngx-unity (Angular 12, TypeScript 4.3, RxJS 6.6).
- Tickets: DCIM-1570 (epic), 1572, 1573, 1574, 1575, 1576, 2015, 2016, 2017.
- Nutanix VM APIs use the NUMERIC id: `customer/nutanix-devices/virtual_machines/<id>/`.
  Do not replace it with the uuid.
- `DeviceMapping.NUTANIX_VIRTUAL_MACHINE` is the VM. `DeviceMapping.NUTANIX_ACCOUNT` is the account.

These values are assumed until the server developer confirms them. Use them exactly as written:

| Assumption | Used in |
|---|---|
| Device type of a Nutanix VM is `nutanix` | search, device mapping, anomaly, forecast, auto remediation |
| Search results include a numeric `id` for Nutanix VMs | global search, app search |
| Anomaly device list includes a numeric `device_id` for Nutanix VMs | anomaly detection |
| Virtualization type value is `Nutanix AHV` | hypervisor forms |

Known limit: editing an anomaly for a Nutanix VM still passes the uuid, as for other devices. This is
not confirmed with the server yet. Do not change it. The rule about the numeric id is for the URLs above.

## How to use this file

You are an AI coding agent working in the real code base. The changes below were made in another
copy of the same project. Apply all of them here: 29 files, of which 0 are new and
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

- `DeviceMapping.NUTANIX_ACCOUNT` and `DeviceMapping.NUTANIX_VIRTUAL_MACHINE`, `getDeviceStatus()`,
  `getDeviceUptime()`, and `case 'nutanix'` returning `NUTANIX_VIRTUAL_MACHINE` in
  `getDeviceMappingByDeviceType()` (app-utility.service.ts)
- `Handle404Header` (app-http-interceptor.ts)
- `refreshAnnounced$` in `DataRefreshBtnService`
- `DevicePopoverData` (united-cloud/shared/devices-popover/device-popover-data.ts)
- components `shared-device-status` and `devices-popover`
- `ZABBIX_VMS_ROUTES` and `VmsZabbixComponent`, both imported in assets-routing.module.ts
- `DeviceMonitoringType` imported in nutanix.type.ts, and `EMPTY` imported in all-devices-vms.service.ts
- the `vms/:deviceid/zbx` route in united-cloud/shared/vms/vms-routing.const.ts. The Nutanix VM list uses it
  when opened inside a private cloud
- `StorageService` and `StorageType` (shared/app-storage/storage.service)
- component `search-box` and the ngx-bootstrap `[popover]` directive, both already used by other VM lists

## Step 2: apply the changes

### 1. global-search.service.ts

File: `uldb/ngx-unity/src/app/global-search/global-search.service.ts`
Change: edit

Purpose: Nutanix VMs in global search: icon type entry, VM list URL, and opening the VM's monitoring Details page by numeric id. Without an id, the VM list opens instead. The Nutanix check must come before the "monitoring not configured" check.

`````diff
@@ near: getMonitoringPath() in export class GlobalSearchService { @@
   }
 
   getMonitoringPath(device: GlobalAdvancedSearchViewData) {
     if (device.monitoring) {
+      // Nutanix VM pages open by numeric id. Without the id, the Nutanix VM list is opened instead.
+      if (device.deviceType == 'nutanix') {
+        return device.deviceId ? `/${device.deviceId}/zbx/nutanix-details` : undefined;
+      }
       if (!device.monitoring.configured && !device.monitoring.enabled && !device.monitoring.observium && !device.monitoring.zabbix) {
         return;
       }
       if (device.deviceType == 'database') {
@@ near: getURL() in export class GlobalSearchService { @@
       case 'open_stack': return `/unitycloud/devices/vms/openstack`;
       case 'esxi': return `/unitycloud/devices/vms/esxi`;
       case 'hyperv': return `/unitycloud/devices/vms/hyperv`;
       case 'proxmox': return `/unitycloud/devices/vms/proxmox/`;
+      case 'nutanix': return `/unitycloud/devices/vms/nutanix`;
       case 'g3_kvm': return `/unitycloud/devices/vms/g3kvm/`;
       case 'virtual_machine': return `/unitycloud/devices/vms/custom`;
       case 'aws_vm': return `/unitycloud/devices/vms/aws`;
       case 'azure_vm': return `/unitycloud/devices/vms/azure`;
@@ near: convertToViewData() in export class GlobalSearchService { @@
   convertToViewData(inventory: GlobalAdvancedSearchResult[]): GlobalAdvancedSearchViewData[] {
     let viewData: GlobalAdvancedSearchViewData[] = [];
     inventory.map(iv => {
       let a: GlobalAdvancedSearchViewData = new GlobalAdvancedSearchViewData();
-      a.deviceId = iv.uuid;
+      a.deviceId = iv.device_type == 'nutanix' ? iv.id?.toString() : iv.uuid;
       a.deviceName = iv.name;
       a.deviceType = iv.device_type;
       a.managementIp = iv.ip_address ? iv.ip_address : 'N/A';
       a.os = iv.os ? iv.os : 'N/A';
@@ near: export const deviceTypes: SharedDOMObjectType[] = [ @@
     name: "proxmox",
     displayName: "Proxmox Virtual Machine",
     mapping: DeviceMapping.PROXMOX
   },
+  {
+    name: "nutanix",
+    displayName: "Nutanix Virtual Machine",
+    mapping: DeviceMapping.NUTANIX_VIRTUAL_MACHINE
+  },
   {
     name: "g3_kvm",
     displayName: "G3 Virtual Machine",
     mapping: DeviceMapping.G3_KVM
`````

### 2. global-search.type.ts

File: `uldb/ngx-unity/src/app/global-search/global-search.type.ts`
Change: edit

Purpose: Optional numeric id in the search result.

`````diff
@@ near: top of file @@
 export interface GlobalAdvancedSearchResult {
+    id?: number;
     uuid: string;
     name: string;
     device_type: string;
     os: string;
`````

### 3. nutanix.type.ts

File: `uldb/ngx-unity/src/app/shared/SharedEntityTypes/nutanix.type.ts`
Change: edit

Purpose: Two optional fields on `NutanixVMDetailsType` only. The closing brace appears as removed and added only because the old file had no newline at the end.

`````diff
@@ near: export interface NutanixVMDetailsType { @@
     vm_id: string;
     protection_status: string;
     network_adapters: number;
     cluster_uuid: string;
-}
+    os_type?: string;
+    monitoring?: DeviceMonitoringType;
+}
`````

### 4. api-endpoint.const.ts

File: `uldb/ngx-unity/src/app/shared/api-endpoint.const.ts`
Change: edit

Purpose: Add one `NUTANIX_VIRTUAL_MACHINE` case to each of these 15 functions, next to the `HYPER_V` case: MONITORING_CONFIGURATION_BY_DEVICE_TYPE, TOGGLE_MONITORING_BY_DEVICE_TYPE, GET_DEVICE_MONITORING_BY_DEVICE_TYPE, ZABBIX_DEVICE_DATA_BY_DEVICE_TYPE, ZABBIX_DEVICE_ALERTS_BY_DEVICE_TYPE_AND_DEVICE_ID, ZABBIX_DEVICE_GRAPHS, MANAGE_ZABBIX_DEVICE_GRAPH, ZABBIX_DEVICE_GRAPH_IMAGE, ZABBIX_DEVICE_GRAPH_ITEMS, ZABBIX_DEVICE_GRAPH_NUMBERIC_ITEMS, ZABBIX_SENSOR_DATA_BY_DEVICE_TYPE, TRIGGERS_BY_DEVICE_TYPE, GET_SCRIPT, ZABBIX_DEVICE_GRAPH_BY_DEVICE_TYPE, ZABBIX_DEVICE_EVENTS_BY_DEVICE_TYPE_AND_DEVICE_ID. The cases look alike, so match the function name, not only the nearby lines. The VERGEIO lines are context only: if they are missing here, do not add them. Do not add a case to TOGGLE_SNMP_TRAP_BY_DEVICE_TYPE, which looks very similar. DEVICE_BY_ID and DEVICES_LIST_BY_DEVICE_TYPE already have a Nutanix VM case, which does not count as one of the 15.

`````diff
@@ near: export const MONITORING_CONFIGURATION_BY_DEVICE_TYPE = (deviceType: DeviceMapping, deviceId: string) => { @@
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/`;
+        case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/`;
         case DeviceMapping.OPENSTACK_VIRTUAL_MACHINE: return `rest/openstack/migration/${deviceId}/monitoring/`;
         case DeviceMapping.MAC_MINI: return `/customer/macdevices/${deviceId}/monitoring/`;
         case DeviceMapping.CUSTOM_VIRTUAL_MACHINE: return `rest/customer/virtual_machines/${deviceId}/monitoring/`;
@@ near: export const TOGGLE_MONITORING_BY_DEVICE_TYPE = (deviceType: DeviceMapping, deviceId: string, enabled: boolean) => { @@
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/${action}/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/${action}/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/${action}/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/${action}/`;
+        case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/${action}/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/${action}/`;
         case DeviceMapping.OPENSTACK_VIRTUAL_MACHINE: return `rest/openstack/migration/${deviceId}/monitoring/${action}/`;
         case DeviceMapping.MAC_MINI: return `/customer/macdevices/${deviceId}/monitoring/${action}/`;
         case DeviceMapping.CUSTOM_VIRTUAL_MACHINE: return `rest/customer/virtual_machines/${deviceId}/monitoring/${action}/`;
@@ near: export const GET_DEVICE_MONITORING_BY_DEVICE_TYPE = (deviceType: DeviceMapping, deviceId: string) => { @@
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/`;
+        case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/`;
         case DeviceMapping.OPENSTACK_VIRTUAL_MACHINE: return `rest/openstack/migration/${deviceId}/`;
         case DeviceMapping.MAC_MINI: return MAC_UPDATE(deviceId);
         case DeviceMapping.CUSTOM_VIRTUAL_MACHINE: return `rest/customer/virtual_machines/${deviceId}/`;
@@ near: export const ZABBIX_DEVICE_DATA_BY_DEVICE_TYPE = (deviceType: DeviceMapping, deviceId: string) => { @@
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/device_data/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/device_data/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/device_data/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/device_data/`;
+        case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/device_data/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/device_data/`;
         case DeviceMapping.OPENSTACK_VIRTUAL_MACHINE: return `rest/openstack/migration/${deviceId}/monitoring/device_data/`;
         case DeviceMapping.CUSTOM_VIRTUAL_MACHINE: return `rest/customer/virtual_machines/${deviceId}/monitoring/device_data/`;
         case DeviceMapping.NUTANIX_ACCOUNT: return `customer/nutanix/${deviceId}/monitoring/device_data/`;
@@ near: export const ZABBIX_DEVICE_ALERTS_BY_DEVICE_TYPE_AND_DEVICE_ID = (deviceType: DeviceMapping, deviceId: string) => { @@
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/alerts/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/alerts/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/alerts/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/alerts/`;
+        case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/alerts/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/alerts/`;
         case DeviceMapping.OPENSTACK_VIRTUAL_MACHINE: return `rest/openstack/migration/${deviceId}/monitoring/alerts/`;
         case DeviceMapping.MAC_MINI: return `customer/macdevices/${deviceId}/monitoring/alerts/`;
         case DeviceMapping.CUSTOM_VIRTUAL_MACHINE: return `rest/customer/virtual_machines/${deviceId}/monitoring/alerts/`;
@@ near: export const ZABBIX_DEVICE_GRAPHS = (deviceType: DeviceMapping, deviceId: string) => { @@
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/graphs/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/graphs/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/graphs/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/graphs/`;
+        case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/graphs/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/graphs/`;
         case DeviceMapping.OPENSTACK_VIRTUAL_MACHINE: return `rest/openstack/migration/${deviceId}/monitoring/graphs/`;
         case DeviceMapping.MAC_MINI: return `customer/macdevices/${deviceId}/monitoring/graphs/`;
         case DeviceMapping.CUSTOM_VIRTUAL_MACHINE: return `rest/customer/virtual_machines/${deviceId}/monitoring/graphs/`;
@@ near: export const MANAGE_ZABBIX_DEVICE_GRAPH = (deviceType: DeviceMapping, deviceId: string, graphId: string) => { @@
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/graphs/${graphId}/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/graphs/${graphId}/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/graphs/${graphId}/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/graphs/${graphId}/`;
+        case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/graphs/${graphId}/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/graphs/${graphId}/`;
         case DeviceMapping.OPENSTACK_VIRTUAL_MACHINE: return `rest/openstack/migration/${deviceId}/monitoring/graphs/${graphId}/`;
         case DeviceMapping.MAC_MINI: return `customer/macdevices/${deviceId}/monitoring/graphs/${graphId}/`;
         case DeviceMapping.CUSTOM_VIRTUAL_MACHINE: return `rest/customer/virtual_machines/${deviceId}/monitoring/graphs/${graphId}/`;
@@ near: export const ZABBIX_DEVICE_GRAPH_IMAGE = (deviceType: DeviceMapping, deviceId: string, graphId: string) => { @@
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/graph_image/${graphId}/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/graph_image/${graphId}/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/graph_image/${graphId}/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/graph_image/${graphId}/`;
+        case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/graph_image/${graphId}/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/graph_image/${graphId}/`;
         case DeviceMapping.OPENSTACK_VIRTUAL_MACHINE: return `rest/openstack/migration/${deviceId}/monitoring/graph_image/${graphId}/`;
         case DeviceMapping.MAC_MINI: return `customer/macdevices/${deviceId}/monitoring/graph_image/${graphId}/`;
         case DeviceMapping.CUSTOM_VIRTUAL_MACHINE: return `rest/customer/virtual_machines/${deviceId}/monitoring/graph_image/${graphId}/`;
@@ near: export const ZABBIX_DEVICE_GRAPH_ITEMS = (deviceType: DeviceMapping, deviceId: string) => { @@
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/items/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/items/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/items/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/items/`;
+        case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/items/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/items/`;
         case DeviceMapping.OPENSTACK_VIRTUAL_MACHINE: return `rest/openstack/migration/${deviceId}/monitoring/items/`;
         case DeviceMapping.MAC_MINI: return `customer/macdevices/${deviceId}/monitoring/items/`;
         case DeviceMapping.CUSTOM_VIRTUAL_MACHINE: return `rest/customer/virtual_machines/${deviceId}/monitoring/items/`;
@@ near: export const ZABBIX_DEVICE_GRAPH_NUMBERIC_ITEMS = (deviceType: DeviceMapping, deviceId: string) => { @@
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/numeric_items/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/numeric_items/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/numeric_items/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/numeric_items/`;
+        case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/numeric_items/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/numeric_items/`;
         case DeviceMapping.OPENSTACK_VIRTUAL_MACHINE: return `rest/openstack/migration/${deviceId}/monitoring/numeric_items/`;
         case DeviceMapping.MAC_MINI: return `customer/macdevices/${deviceId}/monitoring/numeric_items/`;
         case DeviceMapping.CUSTOM_VIRTUAL_MACHINE: return `rest/customer/virtual_machines/${deviceId}/monitoring/numeric_items/`;
@@ near: export const ZABBIX_SENSOR_DATA_BY_DEVICE_TYPE = (deviceType: DeviceMapping, deviceId: string) => { @@
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/sensor_data/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/sensor_data/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/sensor_data/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/sensor_data/`;
+        case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/sensor_data/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/sensor_data/`;
         case DeviceMapping.OPENSTACK_VIRTUAL_MACHINE: return `rest/openstack/migration/${deviceId}/monitoring/sensor_data/`;
         case DeviceMapping.MAC_MINI: return `customer/macdevices/${deviceId}/monitoring/sensor_data/`;
         case DeviceMapping.CUSTOM_VIRTUAL_MACHINE: return `rest/customer/virtual_machines/${deviceId}/monitoring/sensor_data/`;
@@ near: export const TRIGGERS_BY_DEVICE_TYPE = (deviceType: DeviceMapping, deviceId: string, triggerId?: string) => { @@
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/triggers/${triggerId ? triggerId.concat('/') : ''}`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/triggers/${triggerId ? triggerId.concat('/') : ''}`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/triggers/${triggerId ? triggerId.concat('/') : ''}`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/triggers/${triggerId ? triggerId.concat('/') : ''}`;
+        case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/triggers/${triggerId ? triggerId.concat('/') : ''}`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/triggers/${triggerId ? triggerId.concat('/') : ''}`;
         case DeviceMapping.OPENSTACK_VIRTUAL_MACHINE: return `rest/openstack/migration/${deviceId}/monitoring/triggers/${triggerId ? triggerId.concat('/') : ''}`;
         case DeviceMapping.MAC_MINI: return `customer/macdevices/${deviceId}/monitoring/triggers/${triggerId ? triggerId.concat('/') : ''}`;
         case DeviceMapping.CUSTOM_VIRTUAL_MACHINE: return `rest/customer/virtual_machines/${deviceId}/monitoring/triggers/${triggerId ? triggerId.concat('/') : ''}`;
@@ near: export const GET_SCRIPT = (deviceType?: DeviceMapping) => { @@
         case DeviceMapping.CUSTOM_VIRTUAL_MACHINE: return `ssr/scripts/?device=Virtual%20Machines`;
         case DeviceMapping.PROXMOX: return `ssr/scripts/?device=Virtual%20Machines`;
         case DeviceMapping.VMWARE_VIRTUAL_MACHINE: return `ssr/scripts/?device=Virtual%20Machines`;
         case DeviceMapping.HYPER_V: return `ssr/scripts/?device=Virtual%20Machines`;
+        case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `ssr/scripts/?device=Virtual%20Machines`;
         case DeviceMapping.G3_KVM: return `ssr/scripts/?device=Virtual%20Machines`;
         case DeviceMapping.OPENSTACK_VIRTUAL_MACHINE: return `ssr/scripts/?device=Virtual%20Machines`;
         default: return `ssr/scripts/`;
     }
@@ near: export const ZABBIX_DEVICE_GRAPH_BY_DEVICE_TYPE = (deviceType: DeviceMapping, deviceId: string, graphId: number) => { @@
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/preview_graph_image/${graphId}/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/preview_graph_image/${graphId}/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/preview_graph_image/${graphId}/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/preview_graph_image/${graphId}/`;
+        case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/preview_graph_image/${graphId}/`;
         case DeviceMapping.ESXI: return `customer/vmware/esxi_vms/${deviceId}/monitoring/preview_graph_image/${graphId}/`;
         case DeviceMapping.OPENSTACK_VIRTUAL_MACHINE: return `customer/openstack/migration/${deviceId}/monitoring/preview_graph_image/${graphId}/`;
         case DeviceMapping.CUSTOM_VIRTUAL_MACHINE: return `/customer/virtual_machines/${deviceId}/monitoring/preview_graph_image/${graphId}/`;
         case DeviceMapping.VMWARE_ACCOUNT: return `customer/integration/vcenter/accounts/${deviceId}/monitoring/preview_graph_image/${graphId}/`;
@@ near: export const ZABBIX_DEVICE_EVENTS_BY_DEVICE_TYPE_AND_DEVICE_ID = (deviceType: DeviceMapping, deviceId: string) => { @@
         case DeviceMapping.VERGEIO_DATASTORE: return `customer/vergeio/datastores/${deviceId}/monitoring/events/`;
         case DeviceMapping.VERGEIO_NETWORK: return `customer/vergeio/networks/${deviceId}/monitoring/events/`;
         case DeviceMapping.VCLOUD: return `customer/vclouds/virtual_machines/${deviceId}/monitoring/events/`;
         case DeviceMapping.HYPER_V: return `customer/hyperv/vms/${deviceId}/monitoring/events/`;
+        case DeviceMapping.NUTANIX_VIRTUAL_MACHINE: return `customer/nutanix-devices/virtual_machines/${deviceId}/monitoring/events/`;
         case DeviceMapping.ESXI: return `rest/vmware/esxi_vms/${deviceId}/monitoring/events/`;
         case DeviceMapping.OPENSTACK_VIRTUAL_MACHINE: return `rest/openstack/migration/${deviceId}/monitoring/events/`;
         case DeviceMapping.MAC_MINI: return `customer/macdevices/${deviceId}/monitoring/events/`;
         case DeviceMapping.CUSTOM_VIRTUAL_MACHINE: return `rest/customer/virtual_machines/${deviceId}/monitoring/events/`;
`````

### 5. app-search-type.ts

File: `uldb/ngx-unity/src/app/shared/app-search/app-search-type.ts`
Change: edit

Purpose: Optional numeric id in the search result.

`````diff
@@ near: top of file @@
 export interface GlobalSearchResult {
+    id?: number;
     uuid: string;
     name: string;
     device_type: string;
     tags: string[];
`````

### 6. app-search.service.ts

File: `uldb/ngx-unity/src/app/shared/app-search/app-search.service.ts`
Change: edit

Purpose: Same change as global search, for the search box in the header.

`````diff
@@ near: getMonitoringPath() in export class AppSearchService { @@
   }
 
   getMonitoringPath(device: GlobalSearchResultViewData) {
     if (device.monitoring) {
+      // Nutanix VM pages open by numeric id. Without the id, the Nutanix VM list is opened instead.
+      if (device.type == 'nutanix') {
+        return device.id ? `/${device.id}/zbx/nutanix-details` : undefined;
+      }
       if (!device.monitoring.configured && !device.monitoring.enabled && !device.monitoring.observium && !device.monitoring.zabbix) {
         return;
       }
       if (device.type == 'database') {
@@ near: getURL() in export class AppSearchService { @@
       case 'open_stack': return `/unitycloud/devices/vms/openstack`;
       case 'esxi': return `/unitycloud/devices/vms/esxi`;
       case 'hyperv': return `/unitycloud/devices/vms/hyperv`;
       case 'proxmox': return `/unitycloud/devices/vms/proxmox/`;
+      case 'nutanix': return `/unitycloud/devices/vms/nutanix`;
       case 'g3_kvm': return `/unitycloud/devices/vms/g3kvm/`;
       case 'virtual_machine': return `/unitycloud/devices/vms/custom`;
       case 'aws_vm': return `/unitycloud/devices/vms/aws`;
       case 'azure_vm': return `/unitycloud/devices/vms/azure`;
@@ near: convertToViewdata() in export class AppSearchService { @@
   convertToViewdata(results: GlobalSearchResult[]): GlobalSearchResultViewData[] {
     let viewData: GlobalSearchResultViewData[] = [];
     results.map(res => {
       let a: GlobalSearchResultViewData = new GlobalSearchResultViewData();
-      a.id = res.uuid;
+      a.id = res.device_type == 'nutanix' ? res.id?.toString() : res.uuid;
       a.name = res.name;
       a.type = res.device_type;
       a.tags = res.tags;
       a.dcId = res.dc_uuid;
`````

### 7. device-icon.service.ts

File: `uldb/ngx-unity/src/app/shared/device-icon.service.ts`
Change: edit

Purpose: Nutanix VMs use the normal VM icon, in both icon functions.

`````diff
@@ near: getIconByDeviceType() in export class DeviceIconService { @@
       case DeviceMapping.OPENSTACK_VIRTUAL_MACHINE:
       case DeviceMapping.ESXI:
       case DeviceMapping.HYPER_V:
       case DeviceMapping.PROXMOX:
+      case DeviceMapping.NUTANIX_VIRTUAL_MACHINE:
       case DeviceMapping.G3_KVM:
       case DeviceMapping.CUSTOM_VIRTUAL_MACHINE:
       case DeviceMapping.VIRTUAL_MACHINE: return FaIconMapping.VIRTUAL_MACHINE;
       case DeviceMapping.SDWAN_DEVICES: return FaIconMapping.SDWAN;
@@ near: getTopologyIconByDeviceType() in export class DeviceIconService { @@
       case DeviceMapping.OPENSTACK_VIRTUAL_MACHINE:
       case DeviceMapping.ESXI:
       case DeviceMapping.HYPER_V:
       case DeviceMapping.PROXMOX:
+      case DeviceMapping.NUTANIX_VIRTUAL_MACHINE:
       case DeviceMapping.G3_KVM:
       case DeviceMapping.CUSTOM_VIRTUAL_MACHINE:
       case DeviceMapping.VIRTUAL_MACHINE: return VM_SVG_ICON(nodeColors, badgeColors);
       case DeviceMapping.APPLICATION_HOST: return APPLICATION_HOST_ICON(nodeColors, badgeColors);
`````

### 8. assets-routing.module.ts

File: `uldb/ngx-unity/src/app/united-cloud/assets/assets-routing.module.ts`
Change: edit

Purpose: Monitoring route for Nutanix VMs. Keep the existing `nutanix/:vmId/details` route.

`````diff
@@ near: const tempRoutes: Routes = [ @@
             stepbackCount: 1
           }
         }
       },
+      {
+        path: 'nutanix/:deviceid/zbx',
+        component: VmsZabbixComponent,
+        data: {
+          breadcrumb: {
+            title: 'Nutanix VMs',
+            stepbackCount: 1
+          }
+        },
+        children: ZABBIX_VMS_ROUTES
+      },
       {
         path: 'nutanix/:vmId/details',
         component: NutanixVmsDetailsComponent,
         data: {
`````

### 9. all-devices-vms.service.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/all-devices/all-devices-vms/all-devices-vms.service.ts`
Change: edit

Purpose: In the Nutanix conversion only: use the numeric id, and take the status from `power_state`. Also skip the monitoring call for a VM with no monitoring data.

`````diff
@@ near: convertNutanixVMToViewData() in export class AllDevicesVmsService { @@
     let viewData: AllVMViewData[] = [];
     data.map(vm => {
       let a: AllVMViewData = new AllVMViewData();
       a.name = vm.name;
-      a.vmId = vm.uuid;
+      a.vmId = vm.id;
       a.deviceType = DeviceMapping.NUTANIX_VIRTUAL_MACHINE;
-      a.deviceStatus = vm?.status == 'Running' ? 'Up' : 'Down';
+      a.deviceStatus = vm.power_state == 'on' ? 'Up' : 'Down';
       a.statsTooltipMessage = 'Nutanix VM Statistics';
       a.monitoring = vm.monitoring;
       viewData.push(a);
     });
     return viewData;
   }
 
   getDeviceData(device: AllVMViewData) {
+    if (!device.monitoring) {
+      return EMPTY;
+    }
     if (device.monitoring && !device.monitoring.configured) {
       device.popOverDetails.uptime = '0';
       if (device.deviceType == DeviceMapping.CUSTOM_VIRTUAL_MACHINE || device.deviceType == DeviceMapping.VMWARE_VIRTUAL_MACHINE) {
         if (!device.deviceStatus) {
`````

### 10. devices-monitoring-config.component.html

File: `uldb/ngx-unity/src/app/united-cloud/shared/devices-monitoring-config/devices-monitoring-config.component.html`
Change: edit

Purpose: Hide Delete when the VM is monitored through its Nutanix account (API).

`````diff
@@ near: use the code lines below to find the place @@
           <button class="btn btn-sm btn-warning pull-right ml-1" type="button" *ngIf="monitoringDetails"
             [disabled]="form && form.pristine" (click)="buildForm()">Reset</button>
 
           <button class="btn btn-sm btn-danger pull-right ml-1" type="button" (click)="deleteMonitoringConfig()"
-            *ngIf="monitoring && monitoring.configured" accessControl moduleName="Monitoring"
+            *ngIf="monitoring && monitoring.configured && !isMonitoredByNutanixAccount()" accessControl moduleName="Monitoring"
             accessType="Manage Monitoring" elementType="btn">Delete</button>
 
           <button class="btn btn-sm btn-primary pull-right ml-1" type="button" (click)="toggleMonitoring()"
             *ngIf="monitoring && monitoring.configured && !monitoring.enabled" accessControl moduleName="Monitoring"
`````

### 11. devices-monitoring-config.component.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/devices-monitoring-config/devices-monitoring-config.component.ts`
Change: edit

Purpose: Offer API monitoring for the Nutanix account and VMs (three device type lists), allow Agent for Nutanix VMs, keep both SSH and WinRM available, and add the method used by the Delete button.

`````diff
@@ near: ngOnInit() in export class DevicesMonitoringConfigComponent implements OnInit, OnDestroy { @@
       DeviceMapping.VERGEIO_VIRTUAL_MACHINE,
       DeviceMapping.VERGEIO_CLUSTER,
       DeviceMapping.VERGEIO_DATASTORE,
       DeviceMapping.VERGEIO_NETWORK,
+      DeviceMapping.NUTANIX_ACCOUNT,
+      DeviceMapping.NUTANIX_VIRTUAL_MACHINE,
       DeviceMapping.RFID_READER
     ]);
     this.isAPIOptionRequired = apiDeviceTypes.has(this.device?.deviceType) || this.device?.hasPureOs || this.device?.devicePlatform === 'Dell Storage';
     this.isAgentOptionRequired = !(this.device?.deviceType == DeviceMapping.STORAGE_DEVICES || this.device?.deviceType == DeviceMapping.VIPTELA_ACCOUNT || this.device?.deviceType == DeviceMapping.MERAKI_ACCOUNT || this.device?.deviceType == DeviceMapping.SENSOR || this.device?.deviceType == DeviceMapping.SMART_PDU || this.device?.deviceType == DeviceMapping.RFID_READER);
@@ near: getDeviceMonitoring() in export class DevicesMonitoringConfigComponent implements OnInit, OnDestroy { @@
   getDeviceMonitoring() {
     this.spinnerService.start('main');
     this.configSvc.getDeviceMonitoring(this.itemId, this.device.deviceType).pipe(takeUntil(this.ngUnsubscribe)).subscribe(res => {
       this.monitoring = res.monitoring;
-      this.platformType = res.os_type || '';
+      // Nutanix sends the guest OS as free text (e.g. "Ubuntu Linux (64-bit)"), so keep both SSH and WinRM available.
+      this.platformType = this.device.deviceType == DeviceMapping.NUTANIX_VIRTUAL_MACHINE ? '' : (res.os_type || '');
       this.getMonitoringDetails();
     }, err => {
       this.spinnerService.stop('main');
       this.notification.error(new Notification('Something went wrong!! Please try again.'));
@@ near: buildForm() in export class DevicesMonitoringConfigComponent implements OnInit, OnDestroy { @@
         DeviceMapping.VERGEIO_VIRTUAL_MACHINE,
         DeviceMapping.VERGEIO_CLUSTER,
         DeviceMapping.VERGEIO_DATASTORE,
         DeviceMapping.VERGEIO_NETWORK,
+        DeviceMapping.NUTANIX_ACCOUNT,
+        DeviceMapping.NUTANIX_VIRTUAL_MACHINE,
         DeviceMapping.RFID_READER]
         .includes(this.device.deviceType) || this.device.hasPureOs || this.device.devicePlatform === 'Dell Storage';
       this.showSNMPTrap = false;
     } else {
@@ near: buildForm() in export class DevicesMonitoringConfigComponent implements OnInit, OnDestroy { @@
             DeviceMapping.VERGEIO_VIRTUAL_MACHINE,
             DeviceMapping.VERGEIO_CLUSTER,
             DeviceMapping.VERGEIO_DATASTORE,
             DeviceMapping.VERGEIO_NETWORK,
+            DeviceMapping.NUTANIX_ACCOUNT,
+            DeviceMapping.NUTANIX_VIRTUAL_MACHINE,
             DeviceMapping.RFID_READER]
             .includes(this.device.deviceType) || this.device.hasPureOs;
         }
       } else if ((val === 'SSH' || val === 'WinRM') && this.isWmiSshOptionRequired) {
@@ near: confirmMonitoringConfig() in export class DevicesMonitoringConfigComponent implements OnInit, OnDestroy { @@
         return;
       }
       let arr = [DeviceMapping.AZURE_VIRTUAL_MACHINE, DeviceMapping.VMWARE_VIRTUAL_MACHINE, DeviceMapping.VCLOUD, DeviceMapping.HYPER_V,
       DeviceMapping.ESXI, DeviceMapping.OPENSTACK_VIRTUAL_MACHINE, DeviceMapping.CUSTOM_VIRTUAL_MACHINE, DeviceMapping.HYPERVISOR,
-      DeviceMapping.STORAGE_DEVICES, DeviceMapping.CONTAINER_CONTROLLER, DeviceMapping.MAC_MINI, DeviceMapping.VERGEIO_VIRTUAL_MACHINE]
+      DeviceMapping.STORAGE_DEVICES, DeviceMapping.CONTAINER_CONTROLLER, DeviceMapping.MAC_MINI, DeviceMapping.VERGEIO_VIRTUAL_MACHINE,
+      DeviceMapping.NUTANIX_VIRTUAL_MACHINE]
       if (this.form.get('connection_type').value == 'Agent' && !arr.includes(this.device.deviceType)) {
         return;
       }
       this.spinnerService.start('main');
@@ near: confirmMonitoringConfig() in export class DevicesMonitoringConfigComponent implements OnInit, OnDestroy { @@
       }
     }
   }
 
+  // API monitoring of a Nutanix VM belongs to the Nutanix account, so it can be disabled but not deleted here.
+  isMonitoredByNutanixAccount(): boolean {
+    return this.device?.deviceType == DeviceMapping.NUTANIX_VIRTUAL_MACHINE && this.monitoringDetails?.connection_type == 'API';
+  }
+
   deleteMonitoringConfig() {
     this.confirmDeleteModalRef = this.modalService.show(this.confirmdelete, Object.assign({}, { class: '', keyboard: true, ignoreBackdropClick: true }));
   }
 
`````

### 12. hypervisors-crud.component.html

File: `uldb/ngx-unity/src/app/united-cloud/shared/hypervisors/hypervisors-crud/hypervisors-crud.component.html`
Change: edit

Purpose: New virtualization type option.

`````diff
@@ near: use the code lines below to find the place @@
               <option [value]="''" disabled>Select Virtualization Type</option>
               <option [value]="'ESXi'">ESXi</option>
               <option [value]="'KVM'">KVM</option>
               <option [value]="'HYPE-V'">HYPE-V</option>
+              <option [value]="'Nutanix AHV'">Nutanix AHV</option>
             </select>
             <div class="invalid-feedback" *ngIf="hypervisorFormErrors.virtualization_type">
               {{hypervisorFormErrors.virtualization_type}}</div>
           </div>
`````

### 13. nutanix-vms-details.component.html

File: `uldb/ngx-unity/src/app/united-cloud/shared/vms/vms-list-nutanix/nutanix-vms-details/nutanix-vms-details.component.html`
Change: edit

Purpose: Show OS Type, and hide the back link when the page is shown as a monitoring tab.

`````diff
@@ near: use the code lines below to find the place @@
                 <div class="card-header d-flex align-items-center font-weight-bold px-2 py-1">
                     <div class="w-75 py-1">
                         <span> Details</span>
                     </div>
-                    <div class="w-25 text-right text-warning font-weight-normal">
+                    <div class="w-25 text-right text-warning font-weight-normal" *ngIf="!isMonitoringTab">
                         <a class="nav-link py-0" (click)="goBack()">
                             <i class="fa fa-arrow-left">&nbsp;</i>
                             <span>Nutanix List</span>
                         </a>
@@ near: use the code lines below to find the place @@
                                         {{detailFormErrors.power_state}}</div>
                                 </div>
                             </div>
 
+                            <div class="form-group row">
+                                <label for="os_type" class="col-3 col-form-label">OS Type</label>
+                                <div class="col-9">
+                                    <input id="os_type" class="form-control" type="text" formControlName="os_type">
+                                </div>
+                            </div>
+
                             <div class="form-group row">
                                 <label for="host_name" class="col-3 col-form-label">Host Name</label>
                                 <div class="col-9">
                                     <input id="availability_status" class="form-control" type="text"
`````

### 14. nutanix-vms-details.component.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/vms/vms-list-nutanix/nutanix-vms-details/nutanix-vms-details.component.ts`
Change: edit

Purpose: The page now also works as the Details tab of the monitoring pages, where the VM id is on the parent route as `deviceid`. It also handles the refresh button and cleans up on destroy.

`````diff
@@ near: top of file @@
-import { Component, OnInit } from '@angular/core';
+import { Component, OnDestroy, OnInit } from '@angular/core';
 import { FormGroup } from '@angular/forms';
 import { ActivatedRoute, ParamMap, Router } from '@angular/router';
 import { Subject } from 'rxjs';
 import { takeUntil } from 'rxjs/operators';
@@ near: use the code lines below to find the place @@
 import { AppSpinnerService } from 'src/app/shared/app-spinner/app-spinner.service';
 import { NutanixVmsDetailsService } from './nutanix-vms-details.service';
 import { Notification } from 'src/app/shared/app-notification/notification.type';
 import { NutanixVMDetailsType } from 'src/app/shared/SharedEntityTypes/nutanix.type';
+import { StorageService, StorageType } from 'src/app/shared/app-storage/storage.service';
+import { DeviceMapping } from 'src/app/shared/app-utility/app-utility.service';
+import { DataRefreshBtnService } from 'src/app/shared/data-refresh-btn/data-refresh-btn.service';
 
 @Component({
   selector: 'nutanix-vms-details',
   templateUrl: './nutanix-vms-details.component.html',
   styleUrls: ['./nutanix-vms-details.component.scss'],
   providers: [NutanixVmsDetailsService]
 })
-export class NutanixVmsDetailsComponent implements OnInit {
+export class NutanixVmsDetailsComponent implements OnInit, OnDestroy {
   
   private ngUnsubscribe = new Subject();
   vmId: string;
 
@@ near: export class NutanixVmsDetailsComponent implements OnInit { @@
 
   hostData: NutanixVMDetailsType;
   nonFieldErr: any;
   pcId: string;
+  isMonitoringTab: boolean = false;
 
   constructor(private route: ActivatedRoute,
     private router: Router,
     private spinner: AppSpinnerService,
     private notification: AppNotificationService,
-    private svc: NutanixVmsDetailsService) {
+    private svc: NutanixVmsDetailsService,
+    private storageService: StorageService,
+    private refreshService: DataRefreshBtnService) {
     this.route.paramMap.subscribe((params: ParamMap) => this.vmId = params.get('vmId'));
-    this.route.parent.paramMap.subscribe((params: ParamMap) => this.pcId = params.get('pcId'));
+    this.route.parent.paramMap.subscribe((params: ParamMap) => {
+      this.pcId = params.get('pcId');
+      // Opened as the Details tab of the monitoring pages: the VM id is on the parent route.
+      if (params.get('deviceid')) {
+        this.vmId = params.get('deviceid');
+        this.isMonitoringTab = true;
+      }
+    });
+    this.refreshService.refreshAnnounced$.pipe(takeUntil(this.ngUnsubscribe)).subscribe(() => {
+      this.getVmDetails();
+    });
   }
 
   ngOnInit(): void {
     this.getVmDetails();
   }
 
+  ngOnDestroy() {
+    this.spinner.stop('main');
+    this.ngUnsubscribe.next();
+    this.ngUnsubscribe.complete();
+  }
+
   getVmDetails(){
     if(this.pcId){
       this.getVmDetailsBycloudId();
     }
@@ near: getVmDetailsByVMId() in export class NutanixVmsDetailsComponent implements OnInit { @@
   getVmDetailsByVMId() {
     this.spinner.start('main');
     this.svc.getDeviceDetailsById(this.vmId).pipe(takeUntil(this.ngUnsubscribe)).subscribe(res => {
       this.hostData = res;
+      this.updateMonitoringTabDevice();
       this.buildForm();
       this.spinner.stop('main');
     }, () => {
       this.spinner.stop('main');
       this.notification.error(new Notification("Failed to get device details"));
     })
   }
 
+  updateMonitoringTabDevice() {
+    if (!this.isMonitoringTab) {
+      return;
+    }
+    this.storageService.put('device', {
+      name: this.hostData.name, deviceType: DeviceMapping.NUTANIX_VIRTUAL_MACHINE,
+      configured: this.hostData.monitoring?.configured, os: this.hostData.os_type, ssr_os: this.svc.getSSROS(this.hostData.os_type)
+    }, StorageType.SESSIONSTORAGE);
+  }
+
   buildForm() {
     this.detailForm = this.svc.buildForm(this.hostData);
     this.detailFormErrors = this.svc.resetDetailFormErrors();
     this.detailFormValidationMessages = this.svc.detailFormValidationMessages;
`````

### 15. nutanix-vms-details.service.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/vms/vms-list-nutanix/nutanix-vms-details/nutanix-vms-details.service.ts`
Change: edit

Purpose: OS Type form control, and a helper that turns the free text OS name into Windows or Linux.

`````diff
@@ near: getDeviceDetailsById() in export class NutanixVmsDetailsService { @@
   getDeviceDetailsById(vmId: string): Observable<NutanixVMDetailsType> {
     return this.http.get<NutanixVMDetailsType>(`customer/nutanix-devices/virtual_machines/${vmId}/`);
   }
 
+  // Nutanix sends the guest OS as free text (e.g. "Ubuntu Linux (64-bit)"); trigger scripts need Windows or Linux.
+  getSSROS(osType: string): string {
+    const os = (osType || '').toLowerCase();
+    if (os.includes('windows')) {
+      return 'Windows';
+    }
+    return ['linux', 'ubuntu', 'centos', 'red hat', 'rhel', 'debian', 'suse', 'fedora'].some(name => os.includes(name)) ? 'Linux' : null;
+  }
+
   buildForm(data: NutanixVMDetailsType): FormGroup {
     return this.builder.group({
       'name': [data.name, [Validators.required]],
       'uuid': [data.uuid, [Validators.required]],
       'cluster': [data.cluster, [Validators.required]],
       'power_state': [data.power_state, [Validators.required]],
+      'os_type': [data.os_type || 'Not Available'],
       'host_name': [data.host_name, [Validators.required]],
       'host_uuid': [data.host_uuid, [Validators.required]],
       'ip_address': [data.ip_address[0] ? data.ip_address[0] :'' , [Validators.required, RxwebValidators.ip({ version: IpVersion.AnyOne })]],
       'cores': [data.cores, [Validators.required]],
`````

### 16. vms-list-nutanix.component.html

File: `uldb/ngx-unity/src/app/united-cloud/shared/vms/vms-list-nutanix/vms-list-nutanix.component.html`
Change: edit

Purpose: Status column with popover, statistics button, and the search box enabled. The storage column goes from tdw-20 to tdw-15 to make room.

`````diff
@@ near: use the code lines below to find the place @@
             </div>
             <div class="card-body py-2">
                 <div class="row mx-0 d-flex justify-content-between align-items-center pb-2">
                     <div class="w-25">
-                        <!-- <search-box [searchValue]="currentCriteria.searchValue"
-                            (searched)="onSearched($event)"></search-box> -->
+                        <search-box [searchValue]="currentCriteria.searchValue"
+                            (searched)="onSearched($event)"></search-box>
                     </div>
                     <div>
                         <table-page-size [currentPageSize]="currentCriteria.pageSize" [totalCount]="count"
                             (pageSizeChange)="pageSizeChange($event)"></table-page-size>
@@ near: use the code lines below to find the place @@
                 <table class="table table-sm text-left" sortableTable (sorted)="onSorted($event)">
                     <thead class="bg-light">
                         <tr>
                             <th>VM Name</th>
+                            <th>Status</th>
                             <th>Host</th>
                             <th>IP Address</th>
                             <th>Cores</th>
                             <th>Storage Capacity</th>
@@ near: use the code lines below to find the place @@
                                     [tooltip]="view.name" (click)="goToDetails(view)" accessControl
                                     moduleName="Monitoring" accessType="View Monitoring"
                                     elementType="div">{{view.name}}</button>
                             </td>
+                            <td class="tdw-10">
+                                <div [popover]="monitoringDetails" triggers="mouseenter:mouseleave" container="body">
+                                    <shared-device-status [status]="view.deviceStatus"></shared-device-status>
+                                </div>
+                                <ng-template #monitoringDetails>
+                                    <devices-popover [data]="view.popOverDetails"></devices-popover>
+                                </ng-template>
+                            </td>
                             <td class="tdw-15">
                                 <div [tooltip]="view.hostName">{{view.hostName}}</div>
                             </td>
                             <td class="tdw-10">
@@ near: use the code lines below to find the place @@
                             </td>
                             <td class="tdw-5">
                                 <div [tooltip]="view.cores">{{view.cores}}</div>
                             </td>
-                            <td class="tdw-20">
+                            <td class="tdw-15">
                                 <ng-container [ngTemplateOutlet]='storageCapacity'
                                     [ngTemplateOutletContext]="{view:view}"></ng-container>
                             </td>
                             <td class="tdw-10">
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
                                 <button class="action-icons mb-0 fas fa-folder-open font-sm ml-1"
                                     [tooltip]="view.fileManagerMsg"
`````

### 17. vms-list-nutanix.component.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/vms/vms-list-nutanix/vms-list-nutanix.component.ts`
Change: edit

Purpose: Load monitoring status for each row (four at a time), open VMs in the monitoring pages, and add `goToStats()`.

`````diff
@@ near: top of file @@
-import { Component, OnInit } from '@angular/core';
+import { Component, OnDestroy, OnInit } from '@angular/core';
 import { Router, ActivatedRoute, ParamMap } from '@angular/router';
-import { Subject } from 'rxjs';
-import { takeUntil } from 'rxjs/operators';
+import { from, Subject, Subscription } from 'rxjs';
+import { mergeMap, takeUntil } from 'rxjs/operators';
 import { cloneDeep as _clone } from 'lodash-es';
 import { AppNotificationService } from 'src/app/shared/app-notification/app-notification.service';
 import { Notification } from 'src/app/shared/app-notification/notification.type';
 import { AppSpinnerService } from 'src/app/shared/app-spinner/app-spinner.service';
@@ near: use the code lines below to find the place @@
   templateUrl: './vms-list-nutanix.component.html',
   styleUrls: ['./vms-list-nutanix.component.scss'],
   providers: [VmsListNutanixService]
 })
-export class VmsListNutanixComponent implements OnInit {
+export class VmsListNutanixComponent implements OnInit, OnDestroy {
 
   private pcId: string;
   private ngUnsubscribe = new Subject();
   viewData: NutanixVMViewData[] = [];
   currentCriteria: SearchCriteria;
 
   count: number;
+  private monitoringSubscription: Subscription;
 
   constructor(private router: Router,
     private route: ActivatedRoute,
     private svc: VmsListNutanixService,
@@ near: onSearched() in export class VmsListNutanixComponent implements OnInit { @@
     this.getVMData();
   }
 
   onSearched(event: string) {
+    this.spinner.start('main');
     this.currentCriteria.searchValue = event;
     this.currentCriteria.pageNo = 1;
     this.getVMData();
   }
@@ near: getVMdataByCloudId() in export class VmsListNutanixComponent implements OnInit { @@
   getVMdataByCloudId() {
     this.svc.getVMs(this.pcId, this.currentCriteria).pipe(takeUntil(this.ngUnsubscribe)).subscribe(res => {
       this.count = res.count;
       this.viewData = this.svc.converToViewData(res.results);
+      this.getDeviceData();
       this.spinner.stop('main');
     }, () => {
       this.spinner.stop('main');
     });
@@ near: getNutanixVMdata() in export class VmsListNutanixComponent implements OnInit { @@
   getNutanixVMdata() {
     this.svc.getAllNutanixVms(this.currentCriteria).pipe(takeUntil(this.ngUnsubscribe)).subscribe(res => {
       this.count = res.count;
       this.viewData = this.svc.converToViewData(res.results);
+      this.getDeviceData();
       this.spinner.stop('main');
     }, () => {
       this.spinner.stop('main');
     });
   }
 
+  getDeviceData() {
+    this.monitoringSubscription?.unsubscribe();
+    this.monitoringSubscription = from(this.viewData).pipe(
+      mergeMap(view => this.svc.getDeviceData(view), 4),
+      takeUntil(this.ngUnsubscribe)
+    ).subscribe();
+  }
+
   getPercentage(value: string): number {
     const freeSpace = value?.replace('%', '')?.trim();
     const val = freeSpace ? (100 - Number(freeSpace)) : 0;
     return val;
@@ near: goToDetails() in export class VmsListNutanixComponent implements OnInit { @@
     return val < 65 ? 'bg-success' : val >= 65 && val < 85 ? 'bg-warning' : 'bg-danger';
   }
 
   goToDetails(view: NutanixVMViewData) {
-    this.storageService.put('device', { name: view.name, deviceType: DeviceMapping.NUTANIX_VIRTUAL_MACHINE }, StorageType.SESSIONSTORAGE);
-    let id = this.pcId ? view.uuid : view.id;
-    this.router.navigate([id, 'details'], { relativeTo: this.route });
+    this.storageService.put('device', { name: view.name, deviceType: DeviceMapping.NUTANIX_VIRTUAL_MACHINE, configured: view.monitoring?.configured }, StorageType.SESSIONSTORAGE);
+    this.router.navigate([view.id, 'zbx', 'nutanix-details'], { relativeTo: this.route });
+  }
+
+  goToStats(view: NutanixVMViewData) {
+    this.storageService.put('device', { name: view.name, deviceType: DeviceMapping.NUTANIX_VIRTUAL_MACHINE, configured: view.monitoring?.configured }, StorageType.SESSIONSTORAGE);
+    if (view.monitoring?.configured && view.monitoring?.enabled) {
+      this.router.navigate([view.id, 'zbx', 'monitoring-graphs'], { relativeTo: this.route });
+    } else {
+      this.router.navigate([view.id, 'zbx', 'configure'], { relativeTo: this.route });
+    }
   }
 
   // saveCriteria() {
   //   this.storageService.put('criteria', { criteria: this.currentCriteria, deviceType: DeviceMapping.OTHER_DEVICES }, StorageType.SESSIONSTORAGE);    
`````

### 18. vms-list-nutanix.service.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/vms/vms-list-nutanix/vms-list-nutanix.service.ts`
Change: edit

Purpose: Status, popover and tooltip data for each row, and the monitoring data call.

`````diff
@@ near: top of file @@
+import { HttpClient } from '@angular/common/http';
 import { Injectable } from '@angular/core';
 import { FormBuilder } from '@angular/forms';
-import { Observable } from 'rxjs';
+import { EMPTY, Observable, of } from 'rxjs';
+import { catchError, map } from 'rxjs/operators';
+import { Handle404Header } from 'src/app/app-http-interceptor';
 import { MANAGEMENT_NOT_ENABLED_MESSAGE } from 'src/app/app-constants';
 import { DeviceMonitoringType } from 'src/app/shared/SharedEntityTypes/devices-monitoring.type';
 import { NutanixVMType } from 'src/app/shared/SharedEntityTypes/nutanix.type';
 import { PaginatedResult } from 'src/app/shared/SharedEntityTypes/paginated.type';
 import { TableColumnMapping } from 'src/app/shared/SharedEntityTypes/unity-utils.type';
-import { GET_VM_LIST_BY_PLATFORM, NUTANIX_VIRTUAL_MACHINES } from 'src/app/shared/api-endpoint.const';
-import { PlatFormMapping } from 'src/app/shared/app-utility/app-utility.service';
+import { GET_VM_LIST_BY_PLATFORM, NUTANIX_VIRTUAL_MACHINES, ZABBIX_DEVICE_DATA_BY_DEVICE_TYPE } from 'src/app/shared/api-endpoint.const';
+import { AppUtilityService, DeviceMapping, PlatFormMapping } from 'src/app/shared/app-utility/app-utility.service';
 import { SearchCriteria } from 'src/app/shared/table-functionality/search-criteria';
 import { TableApiServiceService } from 'src/app/shared/table-functionality/table-api-service.service';
 import { UserInfoService } from 'src/app/shared/user-info.service';
+import { DevicePopoverData } from '../../devices-popover/device-popover-data';
 
 @Injectable()
 export class VmsListNutanixService {
   
   constructor(private tableService: TableApiServiceService,    
     private builder: FormBuilder,
-    private user: UserInfoService) { }
+    private user: UserInfoService,
+    private http: HttpClient,
+    private utilService: AppUtilityService) { }
 
   getVMs(pcId:string, criteria: SearchCriteria): Observable<PaginatedResult<NutanixVMType>> {
     return this.tableService.getData<PaginatedResult<NutanixVMType>>(NUTANIX_VIRTUAL_MACHINES(pcId), criteria);
   }
@@ near: converToViewData() in export class VmsListNutanixService { @@
       } else {
         a.fileManagerEnabled = true;
         a.fileManagerMsg = 'File Manager';
       }
+
+      a.monitoring = d.monitoring;
+      a.popOverDetails = new DevicePopoverData();
+      a.popOverDetails.uptime = '0';
+      a.popOverDetails.lastreboot = '0';
+      if (!d.monitoring || !d.monitoring.configured) {
+        a.deviceStatus = 'Not Configured';
+        a.statsTooltipMessage = 'Configure Monitoring';
+      } else if (!d.monitoring.enabled) {
+        a.deviceStatus = this.utilService.getDeviceStatus('-2');
+        a.statsTooltipMessage = 'Enable monitoring';
+      } else {
+        a.deviceStatus = this.utilService.getDeviceStatus('-1');
+        a.statsTooltipMessage = 'VM Statistics';
+      }
       viewData.push(a);
     });
     return viewData;
   }
+
+  getDeviceData(view: NutanixVMViewData): Observable<NutanixVMViewData> {
+    if (!view.monitoring?.configured || !view.monitoring?.enabled) {
+      return EMPTY;
+    }
+    return this.http.get<NutanixVMDeviceData>(ZABBIX_DEVICE_DATA_BY_DEVICE_TYPE(DeviceMapping.NUTANIX_VIRTUAL_MACHINE, view.id), { headers: Handle404Header }).pipe(
+      map(res => {
+        const data = res?.device_data;
+        if (data) {
+          view.deviceStatus = this.utilService.getDeviceStatus(data.status) || 'Unknown';
+          view.popOverDetails.uptime = this.utilService.getDeviceUptime({ ...data, uptime: data.uptime != null ? data.uptime.toString() : null }) || '0';
+          view.popOverDetails.status = data.status;
+          view.popOverDetails.lastreboot = data.last_rebooted ? (Number(data.last_rebooted) * 1000).toString() : null;
+        }
+        return view;
+      }),
+      // Monitoring data not available for this VM: keep its status as Unknown and carry on with the other VMs.
+      catchError(() => of(view))
+    );
+  }
   
   buildColumnSelectionForm(columns: TableColumnMapping[]) {
     return this.builder.group({
       'columns': [columns],
     });
   }
 }
 
+export interface NutanixVMDeviceData {
+  device_data: {
+    status: string;
+    uptime: number | string;
+    last_rebooted: string;
+  };
+}
+
 export class NutanixVMViewData {
   constructor(){}
   name: string;
   id: string;
@@ near: export class NutanixVMViewData { @@
   status?: string;
   monitoring?: DeviceMonitoringType;
   fileManagerEnabled: boolean;
   fileManagerMsg: string;
+  deviceStatus: string;
+  popOverDetails: DevicePopoverData;
+  statsTooltipMessage: string;
 }
`````

### 19. vms-zabbix-routing.const.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/vms/vms-zabbix/vms-zabbix-routing.const.ts`
Change: edit

Purpose: Child route that shows the Nutanix details page as a tab.

`````diff
@@ near: use the code lines below to find the place @@
 import { ZabbixVmsDetailsComponent } from "./zabbix-vms-details/zabbix-vms-details.component";
 import { ZabbixVmsGraphsComponent } from "./zabbix-vms-graphs/zabbix-vms-graphs.component";
 import { SharedInterfaceDetailsComponent } from "src/app/shared/shared-interface-details/shared-interface-details.component";
 import { ZabbixGraphsComponent } from "../../zabbix-graphs/zabbix-graphs.component";
+import { NutanixVmsDetailsComponent } from "../vms-list-nutanix/nutanix-vms-details/nutanix-vms-details.component";
 
 export const ZABBIX_VMS_ROUTES: Routes = [
   {
     path: 'details',
@@ near: export const ZABBIX_VMS_ROUTES: Routes = [ @@
         stepbackCount: 0
       }
     }
   },
+  {
+    path: 'nutanix-details',
+    component: NutanixVmsDetailsComponent,
+    data: {
+      breadcrumb: {
+        title: 'Details',
+        stepbackCount: 0
+      }
+    }
+  },
   {
     path: 'details/interface-details/:interfaceId',
     component: SharedInterfaceDetailsComponent,
     data: {
`````

### 20. vms-zabbix.component.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/vms/vms-zabbix/vms-zabbix.component.ts`
Change: edit

Purpose: Use the Nutanix details page for the Details tab. Also fixes a bug: `tabs.shift()` changed the shared tab list, so the Details tab disappeared for every VM type after opening one of these four.

`````diff
@@ near: loadTabs() in export class VmsZabbixComponent implements OnInit, OnDestroy { @@
     switch (this.device.deviceType) {
       case DeviceMapping.VCLOUD:
       case DeviceMapping.OPENSTACK_VIRTUAL_MACHINE:
       case DeviceMapping.G3_KVM:
-      case DeviceMapping.PROXMOX: tabs.shift(); break;
+      case DeviceMapping.PROXMOX:
+        // No Details tab for these VMs. Use a copy, so the shared tab list stays complete for the other VM types.
+        tabs = tabs.slice(1);
+        break;
+      // Nutanix VMs have their own details page, so only the url of the Details tab differs.
+      case DeviceMapping.NUTANIX_VIRTUAL_MACHINE:
+        tabs = tabs.map(tab => tab.url == 'details' ? { ...tab, url: 'nutanix-details' } : tab);
+        break;
     }
     this.tabData = tabs;
     this.tabData.forEach(tab => {
       if (!tab.alwaysEnable && !this.device.configured) {
`````

### 21. zabbix-trigger-crud.service.ts

File: `uldb/ngx-unity/src/app/united-cloud/shared/zabbix-trigger-crud/zabbix-trigger-crud.service.ts`
Change: edit

Purpose: Trigger scripts for Nutanix VMs. `ssr_os` is sent only when known.

`````diff
@@ near: getScripts() in export class ZabbixTriggerCrudService { @@
       case DeviceMapping.CUSTOM_VIRTUAL_MACHINE:
       case DeviceMapping.G3_KVM:
         params = params.append('device', 'Virtual Machines').append('ssr_os', device.ssr_os);
         break;
+      case DeviceMapping.NUTANIX_VIRTUAL_MACHINE:
+        params = params.append('device', 'Virtual Machines');
+        if (device.ssr_os) {
+          params = params.append('ssr_os', device.ssr_os);
+        }
+        break;
     }
     return this.http.get<ZabbixTriggerScriptViewdata[]>(ZABBIX_TRIGGER_SCRIPTS(), { params: params });
   }
 
`````

### 22. usf-device-mapping.service.ts

File: `uldb/ngx-unity/src/app/unity-setup/unity-setup-finops/usf-device-mapping/usf-device-mapping.service.ts`
Change: edit

Purpose: New FinOps device mapping option.

`````diff
@@ near: export const deviceTypes: { label: string, value: string }[] = [ @@
   { label: 'Vmware Virtual Machine', value: 'vmware' },
   { label: 'vCloud Virtual Machine', value: 'vcloud' },
   { label: 'ESXI Virtual Machine', value: 'esxi' },
   { label: 'Hyper-V Virtual Machine', value: 'hyperv' },
+  { label: 'Nutanix Virtual Machine', value: 'nutanix' },
   { label: 'OpenStack Virtual Machine', value: 'open_stack' },
   { label: 'Custom Virtual Machine', value: 'virtual_machine' },
 ];
`````

### 23. auto-remediation-crud.component.ts

File: `uldb/ngx-unity/src/app/unity-setup/unity-setup-monitoring/auto-remediation/auto-remediation-crud/auto-remediation-crud.component.ts`
Change: edit

Purpose: Add "Nutanix VM" on this page only. Do not add it to the shared `deviceTypesOptions` list in app-shared-crud/device-interface-crud/device-interface-crud.service.ts, which the device interface form also uses. A list with the same name in another service is not the one meant.

`````diff
@@ near: export class AutoRemediationCrudComponent implements OnInit, OnDestroy { @@
   taskDetails: OrchestrationTaskCrudDataType[] = [];
   selectedTask: OrchestrationTaskCrudDataType;
   devices: devicesType[] = [];
   items: ZabbixAnomalyDetectionTriggerGraphItemsType[] = [];
-  deviceTypes: Array<DeviceTypesOptionsType> = deviceTypesOptions;
+  // deviceTypesOptions is shared with the device interface form, which does not support Nutanix VMs.
+  deviceTypes: Array<DeviceTypesOptionsType> = [...deviceTypesOptions, { label: 'Nutanix VM', value: 'nutanix' }];
   autoRemediationDetails: any;
   credentialList: DeviceDiscoveryCredentials[] = [];
   selectedDeviceTypes: string[] = [];
   triggers: any[] = [];
`````

### 24. forecast-crud.component.ts

File: `uldb/ngx-unity/src/app/unity-setup/unity-setup-monitoring/forecast/forecast-crud/forecast-crud.component.ts`
Change: edit

Purpose: Add "Nutanix VM" on this page only. Do not add it to the shared `deviceTypesOptions` list in app-shared-crud/device-interface-crud/device-interface-crud.service.ts, which the device interface form also uses. A list with the same name in another service is not the one meant.

`````diff
@@ near: export class ForecastCrudComponent implements OnInit { @@
   itemId: string;
   credentialList: DeviceDiscoveryCredentials[] = [];
   forecastDetails: any;
   nonFieldErr: string = "";
-  deviceTypes: Array<DeviceTypesOptionsType> = deviceTypesOptions;
+  // deviceTypesOptions is shared with the device interface form, which does not support Nutanix VMs.
+  deviceTypes: Array<DeviceTypesOptionsType> = [...deviceTypesOptions, { label: 'Nutanix VM', value: 'nutanix' }];
   devices: devicesType[] = [];
   items: ZabbixAnomalyDetectionTriggerGraphItemsType[] = [];
   operators = OPERATORS;
   deviceData: any;
`````

### 25. usm-anomaly-detection-crud.service.ts

File: `uldb/ngx-unity/src/app/unity-setup/unity-setup-monitoring/usm-anomaly-detection/usm-anomaly-detection-crud/usm-anomaly-detection-crud.service.ts`
Change: edit

Purpose: Add "Nutanix VM". This file has its own separate `deviceTypesOptions` list, so edit it directly.

`````diff
@@ near: export const deviceTypesOptions: Array<DeviceTypesOptionsType> = [ @@
   {
     label: 'Hyper-V VM',
     value: 'hyperv'
   },
+  {
+    label: 'Nutanix VM',
+    value: 'nutanix'
+  },
   // {
   //   label: 'PDU',
   //   value: 'pdu'
   // },
`````

### 26. usm-anomaly-detection.service.ts

File: `uldb/ngx-unity/src/app/unity-setup/unity-setup-monitoring/usm-anomaly-detection/usm-anomaly-detection.service.ts`
Change: edit

Purpose: Enable, disable and delete need the numeric id for Nutanix VMs. Other devices still use the uuid. Keep `deviceId` as the uuid, because Edit uses it.

`````diff
@@ near: convertToViewData() in export class UsmAnomalyDetectionService { @@
       view.deviceHostId = d.device_host_id;
       view.deviceName = d.device_name;
       view.deviceType = d.device_type;
       view.deviceId = d.device_uuid;
+      // Nutanix VM trigger APIs need the numeric id, the other devices use the uuid.
+      view.triggerDeviceId = d.device_type == 'nutanix' && d.device_id ? d.device_id.toString() : d.device_uuid;
       view.triggerId = d.trigger_details?.trigger_id;
       view.triggerName = d.trigger_details?.name;
       view.triggerCreatedOn = d.created_on ? this.utilSvc.toUnityOneDateFormat(d.created_on) : 'NA';
       // view.triggerCreatedBy = d.trigger_created_by ? d.trigger_created_by : 'NA';
@@ near: enableTrigger() in export class UsmAnomalyDetectionService { @@
   }
 
   enableTrigger(device: anomalyDetectionViewData, triggerId: string) {
     let deviceTypeMapped = this.utilSvc.getDeviceMappingByDeviceType(device.deviceType);
-    return this.http.post(ENABLE_TRIGGER(deviceTypeMapped, device.deviceId, triggerId), {});
+    return this.http.post(ENABLE_TRIGGER(deviceTypeMapped, device.triggerDeviceId, triggerId), {});
   }
 
   disableTrigger(device: anomalyDetectionViewData, triggerId: string) {
     let deviceTypeMapped = this.utilSvc.getDeviceMappingByDeviceType(device.deviceType);
-    return this.http.post(DISABLE_TRIGGER(deviceTypeMapped, device.deviceId, triggerId), {});
+    return this.http.post(DISABLE_TRIGGER(deviceTypeMapped, device.triggerDeviceId, triggerId), {});
   }
 
   deleteTrigger(device: anomalyDetectionViewData, triggerId: string) {
     let deviceTypeMapped = this.utilSvc.getDeviceMappingByDeviceType(device.deviceType);
-    return this.http.delete(TRIGGERS_BY_DEVICE_TYPE(deviceTypeMapped, device.deviceId, triggerId));
+    return this.http.delete(TRIGGERS_BY_DEVICE_TYPE(deviceTypeMapped, device.triggerDeviceId, triggerId));
   }
 
 }
 
@@ near: export class anomalyDetectionViewData { @@
   deviceHostId: number;
   deviceName: string;
   deviceType: string;
   deviceId: string;
+  triggerDeviceId: string;
 
   triggerId: number;
   triggerName: string;
   triggerExpression: string;
@@ near: export interface anomalyDetectionType { @@
   device_host_id: number;
   device_name: string;
   device_type: string;
   device_uuid: string;
+  device_id?: number;
   created_on: string;
   trigger_details: anomalyDetectionTriggerDetailsType;
 }
 
`````

### 27. advanced-discovery-hypervisors.component.html

File: `uldb/ngx-unity/src/app/unity-setup/unity-setup-on-boarding/advanced-device-discovery/advanced-discovery-hypervisors/advanced-discovery-hypervisors.component.html`
Change: edit

Purpose: New virtualization type option.

`````diff
@@ near: use the code lines below to find the place @@
                                             <option [value]="''" disabled>Select Virtualization Type</option>
                                             <option [value]="'ESXi'">ESXi</option>
                                             <option [value]="'KVM'">KVM</option>
                                             <option [value]="'HYPE-V'">HYPE-V</option>
+                                            <option [value]="'Nutanix AHV'">Nutanix AHV</option>
                                         </select>
                                         <div class="invalid-feedback" *ngIf="view.formErrors.virtualization_type">
                                             {{view.formErrors.virtualization_type}}</div>
                                     </div>
`````

### 28. excel-on-boarding-hypervisors.component.html

File: `uldb/ngx-unity/src/app/unity-setup/unity-setup-on-boarding/excel-on-boarding/excel-on-boarding-hypervisors/excel-on-boarding-hypervisors.component.html`
Change: edit

Purpose: New virtualization type option.

`````diff
@@ near: use the code lines below to find the place @@
                                         <option [value]="''" disabled>Select Virtualization Type</option>
                                         <option [value]="'ESXi'">ESXi</option>
                                         <option [value]="'KVM'">KVM</option>
                                         <option [value]="'HYPE-V'">HYPE-V</option>
+                                        <option [value]="'Nutanix AHV'">Nutanix AHV</option>
                                     </select>
                                     <div class="invalid-feedback" *ngIf="view.formErrors.virtualization_type">
                                         {{view.formErrors.virtualization_type}}</div>
                                 </div>
`````

### 29. device-discovery-hypervisor.component.html

File: `uldb/ngx-unity/src/app/unity-setup/unity-setup-on-boarding/unity-setup-device-discovery/device-discovery-hypervisor/device-discovery-hypervisor.component.html`
Change: edit

Purpose: New virtualization type option.

`````diff
@@ near: use the code lines below to find the place @@
                                             <option [value]="''" disabled>Select Virtualization Type</option>
                                             <option [value]="'ESXi'">ESXi</option>
                                             <option [value]="'KVM'">KVM</option>
                                             <option [value]="'HYPE-V'">HYPE-V</option>
+                                            <option [value]="'Nutanix AHV'">Nutanix AHV</option>
                                         </select>
                                         <div class="invalid-feedback" *ngIf="view.formErrors.virtualization_type">
                                             {{view.formErrors.virtualization_type}}</div>
                                     </div>
`````


## Step 3: check your work

- All 29 files are changed, already had the change, or are listed as a problem.
- No duplicate `case`, import, route or option was added.
- Every new symbol is imported, and no import is left unused by these changes.
- The final diff has nothing unrelated. If the code here matched the other copy it is 270 added
  and 33 removed lines. A small difference is fine if you can explain it.
  If you cannot run a git diff, say that this point was not checked.
- In api-endpoint.const.ts, each of the 15 functions named in its section has exactly one
  `NUTANIX_VIRTUAL_MACHINE` case, with the same ending as the `HYPER_V` case in that function.
- In vms-zabbix.component.ts, `tabs.shift()` is gone, and vCloud, OpenStack, G3 KVM and Proxmox VMs
  still have no Details tab.
- The shared `deviceTypesOptions` list used by Forecast and Auto Remediation (app-shared-crud/device-interface-crud/device-interface-crud.service.ts)
  is itself unchanged. Other files export a list with the same name.

## Step 4: report back

- Files applied as written.
- Files where the code was different, and how you adapted the change.
- Changes that were already present.
- Anything not applied, and why.

Then ask the user to run Step 5 in a new session, and to build and test:

- Nutanix VM list: status column, search, statistics icon, and opening a VM by its name.
- Nutanix VM monitoring pages: Details tab opens, and Configuration offers API.
- vCloud, OpenStack, G3 KVM and Proxmox VMs: no Details tab. Other VM types still show it after one
  of these has been opened.
- "Nutanix VM" is in the device types of Anomaly Detection, Forecast and Auto Remediation.
- "Nutanix AHV" is in the hypervisor form and the three onboarding hypervisor pages.

## Step 5: independent check, in a NEW session

Do this step only if the user asked you to CHECK the changes, not to apply them. It must be a
session that did not apply them.

You are read-only: do not edit, commit or call any API. Do not trust the report of the session that
applied the changes. Look at the code yourself.

1. For each of the 29 files in Step 2, open the current file and look for every `+` and `-` line.
2. Give each file one result:
   - PASS: every change is there as written, in the right class and function.
   - ADAPTED: the text differs, but the code does what "Purpose" says. Show the difference.
   - MISSING: all or part of a change is not there.
   - WRONG: it is in the wrong place, is duplicated, or does not do what "Purpose" says.
3. Read the uncommitted diff of the repo. Report each removed line that is not marked `-` in Step 2,
   and each changed file that is not in Step 2. These may be newer code lost by mistake.
4. Go through the Step 1 and Step 3 lists again.
5. Report the count of each result out of 29, then details for everything that is not PASS. If you
   could not check something, say so. Never mark it PASS.
