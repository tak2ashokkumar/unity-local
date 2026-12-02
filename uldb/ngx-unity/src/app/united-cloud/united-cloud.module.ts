import { NgModule } from '@angular/core';

import { SharedModule } from 'src/app/shared/shared.module';
import { AppCoreModule } from '../app-core/app-core.module';

import { NgxGraphModule } from '@swimlane/ngx-graph';
import { EchartsxModule } from 'echarts-for-angular';
import { ChartsModule } from 'ng2-charts';
import { OrchestrationTargetGroupsModule } from '../unity-services/orchestration/orchestration-target-groups/orchestration-target-groups.module';
import { AssetsModule } from './assets/assets.module';
import { DatacenterModule } from './datacenter/datacenter.module';
import { InfrastructureModule } from './infrastructure/infrastructure.module';
import { PrivateCloudModule } from './private-cloud/private-cloud.module';
import { PublicCloudModule } from './public-cloud/public-cloud.module';
import { UnityApplicationsModule } from './unity-applications/unity-applications.module';
import { UnityBusinessServicesModule } from './unity-business-services/unity-business-services.module';
import { MeshServicesModule } from './unity-cloud-services/unity-cloud-services.module';
import { UnityconnectModule } from './unityconnect/unityconnect.module';



@NgModule({
  declarations: [],
  imports: [
    AppCoreModule,
    SharedModule,
    PrivateCloudModule,
    PublicCloudModule,
    DatacenterModule,
    AssetsModule,
    InfrastructureModule,
    UnityconnectModule,
    MeshServicesModule,
    UnityApplicationsModule,
    EchartsxModule,
    ChartsModule,
    NgxGraphModule,
    UnityBusinessServicesModule,
    OrchestrationTargetGroupsModule
  ],
  providers: [],
  exports: [
  ]
})
export class UnitedCloudModule { }
