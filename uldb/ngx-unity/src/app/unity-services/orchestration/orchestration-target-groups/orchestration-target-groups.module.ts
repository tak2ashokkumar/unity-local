import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { AppCoreModule } from 'src/app/app-core/app-core.module';
import { SharedModule } from 'src/app/shared/shared.module';
import { OrchestrationTargetGroupCrudComponent } from './orchestration-target-group-crud/orchestration-target-group-crud.component';
import { ORCHESTRATION_TARGET_GROUP_ROUTES } from './orchestration-target-groups-routing.const';
import { OrchestrationTargetGroupsComponent } from './orchestration-target-groups.component';

@NgModule({
  declarations: [
    OrchestrationTargetGroupsComponent,
    OrchestrationTargetGroupCrudComponent
  ],
  imports: [
    AppCoreModule,
    SharedModule,
    RouterModule.forChild(ORCHESTRATION_TARGET_GROUP_ROUTES)
  ]
})
export class OrchestrationTargetGroupsModule { }
