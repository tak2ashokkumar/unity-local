import { Routes } from '@angular/router';
import { OrchestrationTargetGroupCrudComponent } from './orchestration-target-group-crud/orchestration-target-group-crud.component';
import { OrchestrationTargetGroupsComponent } from './orchestration-target-groups.component';

export const ORCHESTRATION_TARGET_GROUP_ROUTES: Routes = [
  {
    path: 'inventory-groups',
    component: OrchestrationTargetGroupsComponent,
    data: { breadcrumb: { title: 'Inventory Groups', stepbackCount: 0 } }
  },
  {
    path: 'inventory-groups/add',
    component: OrchestrationTargetGroupCrudComponent,
    data: { breadcrumb: { title: 'Add Inventory Group', stepbackCount: 0 } }
  },
  {
    path: 'inventory-groups/:target-groupId/edit',
    component: OrchestrationTargetGroupCrudComponent,
    data: { breadcrumb: { title: 'Edit Inventory Group', stepbackCount: 0 } }
  }
];
