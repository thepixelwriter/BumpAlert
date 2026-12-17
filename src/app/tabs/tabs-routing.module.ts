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
        path: 'ride',
        redirectTo: '/tabs/telemetry',
        pathMatch: 'full',
      },
      {
        path: 'telemetry',
        loadChildren: () => import('../pages/review/review.module').then((m) => m.ReviewPageModule),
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
