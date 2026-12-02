import { Routes } from '@angular/router';
import { ZABBIX_VMS_ROUTES } from '../vms/vms-zabbix/vms-zabbix-routing.const';
import { ZabbixClusterDetailsComponent } from './zabbix-cluster-details/zabbix-cluster-details.component';
import { ZabbixDatastoreDetailsComponent } from './zabbix-datastore-details/zabbix-datastore-details.component';
import { ZabbixNetworkDetailsComponent } from './zabbix-network-details/zabbix-network-details.component';

// VergeIO resource monitoring shells reuse the shared VM zbx children (graphs, events,
// configure, triggers) but render a resource-type-specific Details page instead of the
// VM one. Each array swaps only the 'details' route; every other child is shared, so the
// cluster / datastore / network pages keep exactly the VM shell behaviour elsewhere.
const SHARED_ZBX_CHILDREN: Routes = ZABBIX_VMS_ROUTES.filter(route => route.path !== 'details');

export const ZABBIX_CLUSTER_ROUTES: Routes = [
  {
    path: 'details',
    component: ZabbixClusterDetailsComponent,
    data: { breadcrumb: { title: 'Details', stepbackCount: 0 } }
  },
  ...SHARED_ZBX_CHILDREN
];

export const ZABBIX_DATASTORE_ROUTES: Routes = [
  {
    path: 'details',
    component: ZabbixDatastoreDetailsComponent,
    data: { breadcrumb: { title: 'Details', stepbackCount: 0 } }
  },
  ...SHARED_ZBX_CHILDREN
];

export const ZABBIX_NETWORK_ROUTES: Routes = [
  {
    path: 'details',
    component: ZabbixNetworkDetailsComponent,
    data: { breadcrumb: { title: 'Details', stepbackCount: 0 } }
  },
  ...SHARED_ZBX_CHILDREN
];
