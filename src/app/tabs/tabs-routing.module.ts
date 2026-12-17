import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { TabsPage } from './tabs.page';

const routes: Routes = [
  {
    path: 'tabs',
    component: TabsPage,
    children: [
      {
        path: 'community',
        loadChildren: () => import('../pages/community/community.module').then((m) => m.CommunityPageModule),
      },
      {
        path: 'explore',
        loadChildren: () => import('../pages/explore/explore.module').then((m) => m.ExplorePageModule),
      },
      {
        path: 'report',
        loadChildren: () => import('../pages/report/report.module').then((m) => m.ReportPageModule),
      },
      {
        path: 'drive',
        loadChildren: () => import('../pages/drive/drive.module').then((m) => m.DrivePageModule),
      },
      {
        path: 'ride',
        redirectTo: '/tabs/telemetry',
        pathMatch: 'full',
      },
      {
        path: 'telemetry',
        redirectTo: '/tabs/drive/telemetry',
        pathMatch: 'full',
      },
      // Legacy deep link.
      {
        path: 'review',
        redirectTo: '/tabs/telemetry',
        pathMatch: 'full',
      },
      {
        path: 'settings',
        loadChildren: () => import('../pages/settings/settings.module').then((m) => m.SettingsPageModule),
      },
      {
        path: 'profile',
        loadChildren: () => import('../pages/profile/profile.module').then((m) => m.ProfilePageModule),
      },
      // Backward-compatible aliases
      {
        path: 'dashboard',
        redirectTo: '/tabs/community',
        pathMatch: 'full',
      },
      {
        path: 'detection',
        redirectTo: '/tabs/telemetry',
        pathMatch: 'full',
      },
      {
        path: 'trip-summary',
        redirectTo: '/tabs/telemetry',
        pathMatch: 'full',
      },
      {
        path: '',
        redirectTo: '/tabs/community',
        pathMatch: 'full',
      },
    ],
  },
  {
    path: '',
    redirectTo: '/tabs/community',
    pathMatch: 'full',
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
})
export class TabsPageRoutingModule {}
