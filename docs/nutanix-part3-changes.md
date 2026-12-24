# Nutanix UI changes, part 3

Goal: close two gaps found by the server developer in the ngx-unity Angular app.

- Unity Topology: Nutanix virtual disk nodes (`nutanix_virtual_disk`) get a type name, an icon and a link to their details page (DCIM-2013).
- Advanced search (route `unity-search`): Nutanix Hosts and Clusters can be picked as Device Type and open their details page from the results (DCIM-2011).

This is part 3. Part 1 (`nutanix-ui-changes.md`) and part 2 (`nutanix-part2-changes.md`) must already be applied. Step 1 lists what part 3 needs from them.

Values that are assumed until the server developer confirms them:

- Topology sends `details_url` for virtual disks as `/unitycloud/pccloud/<cloud uuid>/virtualdisks/<disk uuid>/details`.
- `customer/advanced_search/` returns device types `nutanix`, `nutanix_host` and `nutanix_cluster`, with `details_url` for hosts and clusters, the same as `customer/global_search/`.

## How to use this file

You are an AI coding agent working in the real code base. The changes below were made in another
copy of the same project. Apply all of them here: 6 files, of which 0 are new and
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

From part 2:

- `DeviceMapping.NUTANIX_HOST`, `NUTANIX_CLUSTER` and `NUTANIX_DISK` in the `DeviceMapping` enum, and `case 'nutanix_host'`, `case 'nutanix_cluster'` and `case 'nutanix_disk'` in `getDeviceMappingByDeviceType()`, both in uldb/ngx-unity/src/app/shared/app-utility/app-utility.service.ts
- `details_url` on `UnityViewNetworkTopologyNode` in uldb/ngx-unity/src/app/shared/SharedEntityTypes/network-topology.type.ts
- The Nutanix cases that return `node.details_url || null` in `getNodeRedirectLink()` of unity-topologydata.service.ts
- `DeviceMapping.NUTANIX_DISK` cases in both `getIconByDeviceType()` and `getTopologyIconByDeviceType()` of device-icon.service.ts

From part 1:

- `if (device.deviceType == 'nutanix')` in `getMonitoringPath()`, `case 'nutanix'` in `getURL()`, and the `nutanix` entry in `deviceTypes`, all in uldb/ngx-unity/src/app/global-search/global-search.service.ts

Already in the project:

- Routes `virtualdisks/:diskId/details`, `hosts/:hostId/details` and `clusters/:clusterId/details` in uldb/ngx-unity/src/app/united-cloud/shared/shared-route.ts
- `storageService`, `notification`, `Notification`, `StorageType` and `DeviceMapping` already imported or injected in global-search.component.ts. No new imports are needed in any file.

## Step 2: apply the changes

### 1. global-search.component.ts

File: `uldb/ngx-unity/src/app/global-search/global-search.component.ts`
Change: edit

Purpose: Clicking a Nutanix Host or Cluster result stores the device in session storage, because the cluster details page reads it, then opens the server link. If the server sent no link, show an error and stay on the page. Same behaviour as goToSelectedRecord() in uldb/ngx-unity/src/app/shared/app-search/app-search.component.ts.

`````diff
@@ near: goToSelectedRecord() in export class GlobalSearchComponent implements OnInit, OnDestroy { @@
         }
         this.router.navigate([`${view.url}${url}`]);
       });
     } else {
+      if (view.deviceMapping == DeviceMapping.NUTANIX_HOST || view.deviceMapping == DeviceMapping.NUTANIX_CLUSTER) {
+        if (!view.url) {
+          this.notification.error(new Notification('Details page is not available for the selected device.'));
+          return;
+        }
+        this.storageService.put('device', { name: view.deviceName, deviceType: view.deviceMapping, configured: view.monitoring?.configured }, StorageType.SESSIONSTORAGE);
+      }
       this.router.navigate([view.url]);
     }
   }
 }
`````

### 2. global-search.service.ts

File: `uldb/ngx-unity/src/app/global-search/global-search.service.ts`
Change: edit

Purpose: Add Nutanix Host and Cluster to the shared deviceTypes list (also used by the header search popup), return the server details link for them in getURL(), and skip the monitoring path for them. The check in getMonitoringPath() must come first, otherwise a monitored host would get a wrong path added to its link.

`````diff
@@ near: getMonitoringPath() in export class GlobalSearchService { @@
     }
   }
 
   getMonitoringPath(device: GlobalAdvancedSearchViewData) {
+    // Nutanix Hosts and Clusters open directly on the details link sent by the server.
+    if (device.deviceType == 'nutanix_host' || device.deviceType == 'nutanix_cluster') {
+      return;
+    }
     if (device.monitoring) {
       // Nutanix VM pages open by numeric id. Without the id, the Nutanix VM list is opened instead.
       if (device.deviceType == 'nutanix') {
         return device.deviceId ? `/${device.deviceId}/zbx/nutanix-details` : undefined;
@@ near: getURL() in export class GlobalSearchService { @@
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
@@ near: export const deviceTypes: SharedDOMObjectType[] = [ @@
     name: "nutanix",
     displayName: "Nutanix Virtual Machine",
     mapping: DeviceMapping.NUTANIX_VIRTUAL_MACHINE
   },
+  {
+    name: "nutanix_host",
+    displayName: "Nutanix Host",
+    mapping: DeviceMapping.NUTANIX_HOST
+  },
+  {
+    name: "nutanix_cluster",
+    displayName: "Nutanix Cluster",
+    mapping: DeviceMapping.NUTANIX_CLUSTER
+  },
   {
     name: "g3_kvm",
     displayName: "G3 Virtual Machine",
     mapping: DeviceMapping.G3_KVM
`````

### 3. global-search.type.ts

File: `uldb/ngx-unity/src/app/global-search/global-search.type.ts`
Change: edit

Purpose: Add the optional details_url field to GlobalAdvancedSearchResult.

`````diff
@@ near: export interface GlobalAdvancedSearchResult { @@
     monitoring: GlobalAdvancedSearchResultMonitoring;
     tags: string[];
     dc_uuid: string;
     account_uuid: string;
+    details_url?: string;
 }
 export interface GlobalAdvancedSearchResultMonitoring {
     configured: boolean;
     observium: boolean;
`````

### 4. app-utility.service.ts

File: `uldb/ngx-unity/src/app/shared/app-utility/app-utility.service.ts`
Change: edit

Purpose: Add the Nutanix Virtual Disk device type and map the server value to it. Do not reuse or change the existing VDISK value. The file has many similar switch blocks: only getDeviceMappingByDeviceType() and the DeviceMapping enum change.

`````diff
@@ near: getDeviceMappingByDeviceType() in export class AppUtilityService { @@
       case 'nutanix_cluster': return DeviceMapping.NUTANIX_CLUSTER;
       case 'nutanix_storage_pool': return DeviceMapping.NUTANIX_STORAGE_POOL;
       case 'nutanix_storage_container': return DeviceMapping.NUTANIX_STORAGE_CONTAINER;
       case 'nutanix_disk': return DeviceMapping.NUTANIX_DISK;
+      case 'nutanix_virtual_disk': return DeviceMapping.NUTANIX_VIRTUAL_DISK;
       case 'vergeio': return DeviceMapping.VERGEIO_VIRTUAL_MACHINE;
       case 'sdwan': return DeviceMapping.SDWAN_ACCOUNTS;
       case 'sdwan_device': return DeviceMapping.SDWAN_DEVICES;
       case 'viptela': return DeviceMapping.VIPTELA_ACCOUNT;
@@ near: export enum DeviceMapping { @@
   NUTANIX_HOST = 'Nutanix Host',
   NUTANIX_STORAGE_POOL = 'Nutanix Storage Pool',
   NUTANIX_STORAGE_CONTAINER = 'Nutanix Storage Container',
   NUTANIX_DISK = 'Nutanix Disk',
+  NUTANIX_VIRTUAL_DISK = 'Nutanix Virtual Disk',
   VERGEIO_ACCOUNT = 'VergeIO',
   VERGEIO_VIRTUAL_MACHINE = 'VergeIO VM',
   VERGEIO_CLUSTER = 'VergeIO Cluster',
   VERGEIO_DATASTORE = 'VergeIO Datastore',
`````

### 5. device-icon.service.ts

File: `uldb/ngx-unity/src/app/shared/device-icon.service.ts`
Change: edit

Purpose: Give virtual disks the same icons as Nutanix disks, in both functions: the list icon and the topology icon. If the disk case returns a different icon name here, keep that name and add the virtual disk case above the same return.

`````diff
@@ near: getIconByDeviceType() in export class DeviceIconService { @@
       case DeviceMapping.NUTANIX_CLUSTER: return FaIconMapping.CLUSTER;
       case DeviceMapping.NUTANIX_HOST: return FaIconMapping.HOST;
       case DeviceMapping.NUTANIX_STORAGE_POOL: return FaIconMapping.STORAGE_POOLS;
       case DeviceMapping.NUTANIX_STORAGE_CONTAINER: return FaIconMapping.STORAGE_CONTAINERS;
-      case DeviceMapping.NUTANIX_DISK: return FaIconMapping.DISK;
+      case DeviceMapping.NUTANIX_DISK:
+      case DeviceMapping.NUTANIX_VIRTUAL_DISK: return FaIconMapping.DISK;
       default: return FaIconMapping.DEFAULT;
     }
   }
 
@@ near: getTopologyIconByDeviceType() in export class DeviceIconService { @@
       case DeviceMapping.NUTANIX_CLUSTER: return CLUSTER_SVG_ICON(nodeColors, badgeColors);
       case DeviceMapping.NUTANIX_HOST: return HYPERVISOR_SVG_ICON(nodeColors, badgeColors);
       case DeviceMapping.NUTANIX_STORAGE_POOL: return DATABASE_SVG_ICON(nodeColors, badgeColors);
       case DeviceMapping.NUTANIX_STORAGE_CONTAINER: return CABINET_SVG_ICON(nodeColors, badgeColors);
-      case DeviceMapping.NUTANIX_DISK: return STORAGE_SVG_ICON(nodeColors, badgeColors);
+      case DeviceMapping.NUTANIX_DISK:
+      case DeviceMapping.NUTANIX_VIRTUAL_DISK: return STORAGE_SVG_ICON(nodeColors, badgeColors);
       case DeviceMapping.APPLICATION_HOST: return APPLICATION_HOST_ICON(nodeColors, badgeColors);
       case DeviceMapping.APPLICATION: return APPLICATION_SVG_ICON(nodeColors, badgeColors);
       case DeviceMapping.APPLICATION_SERVICE: return APPLICATION_SERVICE_SVG_ICON(nodeColors, badgeColors);
       case DeviceMapping.APPLICATION_COMPONENT: return APPLICATION_COMPONENT_SVG_ICON(nodeColors, badgeColors);
`````

### 6. unity-topologydata.service.ts

File: `uldb/ngx-unity/src/app/united-view/unity-topology/unity-topologydata.service.ts`
Change: edit

Purpose: Open the server link when a virtual disk node is clicked. Only getNodeRedirectLink() in this file changes. The look-alike function in uldb/ngx-unity/src/app/shared/unity-topology-config.service.ts must stay as it is.

`````diff
@@ near: getNodeRedirectLink() in export class UnityTopologydataService { @@
       case 'nutanix_cluster':
       case 'nutanix_host':
       case 'nutanix_storage_pool':
       case 'nutanix_storage_container':
-      case 'nutanix_disk': return node.details_url || null;
+      case 'nutanix_disk':
+      case 'nutanix_virtual_disk': return node.details_url || null;
       case 'vm':
       case 'virtual_machine': return `/unitycloud/devices/vms/custom/${node.uuid}/zbx/details`;
       case 'instance': return `/unitycloud/devices/vms/aws/`;
       case 'azurevirtualmachine': return `/unitycloud/devices/vms/azure/`;
`````


## Step 3: check your work

- All 6 files are changed, already had the change, or are listed as a problem.
- No duplicate `case`, import, route or option was added.
- Every new symbol is imported, and no import is left unused by these changes.
- The final diff has nothing unrelated. If the code here matched the other copy it is 32 added
  and 3 removed lines. A small difference is fine if you can explain it.
  If you cannot run a git diff, say that this point was not checked.
- `nutanix_virtual_disk` (case-sensitive search) appears exactly once in app-utility.service.ts and once in unity-topologydata.service.ts.
- `DeviceMapping.NUTANIX_VIRTUAL_DISK` appears exactly twice in device-icon.service.ts: once in the list icon function and once in the topology icon function.
- `DeviceMapping.VDISK` ('VDisk') is unchanged. It is a different, older value used by the virtual disk list page.
- In global-search.service.ts, the host/cluster check is the first statement of `getMonitoringPath()`, before `if (device.monitoring)`.
- In global-search.service.ts, `deviceTypes` has exactly one `nutanix`, one `nutanix_host` and one `nutanix_cluster` entry.
- In global-search.component.ts, the new block is inside the last `else` of `goToSelectedRecord()`, before `this.router.navigate([view.url])`, and that navigate line is still there for all device types.
- The files under shared/app-search are not changed.

## Step 4: report back

- Files applied as written.
- Files where the code was different, and how you adapted the change.
- Changes that were already present.
- Anything not applied, and why.

Then ask the user to run Step 5 in a new session, and to build and test:

- Unity View, Network Topology, a Nutanix private cloud: a virtual disk node has a disk icon and the type "Nutanix Virtual Disk". Clicking its name opens the virtual disk details page.
- The other Nutanix nodes in the topology (cluster, host, VM, storage pool, storage container, disk) still open their pages.
- Advanced search: Device Type lists "Nutanix Host" and "Nutanix Cluster" after "Nutanix Virtual Machine", in the header search popup and on the search page.
- Advanced search by name for a Nutanix VM, Host and Cluster: each shows the right type and opens its own details page. This needs the server change that returns them.
- Advanced search for a switch and a VMware VM still opens the right page.
- Normal global search for a Nutanix Host and Cluster still works.

## Step 5: independent check, in a NEW session

Do this step only if the user asked you to CHECK the changes, not to apply them. It must be a
session that did not apply them.

You are read-only: do not edit, commit or call any API. Do not trust the report of the session that
applied the changes. Look at the code yourself.

1. For each of the 6 files in Step 2, open the current file and look for every `+` and `-` line.
2. Give each file one result:
   - PASS: every change is there as written, in the right class and function.
   - ADAPTED: the text differs, but the code does what "Purpose" says. Show the difference.
   - MISSING: all or part of a change is not there.
   - WRONG: it is in the wrong place, is duplicated, or does not do what "Purpose" says.
3. Read the uncommitted diff of the repo. Report each removed line that is not marked `-` in Step 2,
   and each changed file that is not in Step 2. These may be newer code lost by mistake.
4. Go through the Step 1 and Step 3 lists again.
5. Report the count of each result out of 6, then details for everything that is not PASS. If you
   could not check something, say so. Never mark it PASS.
