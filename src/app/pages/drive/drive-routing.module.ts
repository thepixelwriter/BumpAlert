import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { DrivePage } from './drive.page';

const routes: Routes = [
  { path: '', component: DrivePage, pathMatch: 'full' },
  {
    path: 'telemetry',
    loadChildren: () => import('../review/review.module').then((m) => m.ReviewPageModule),
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class DrivePageRoutingModule {}
