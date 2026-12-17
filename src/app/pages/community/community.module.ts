import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { CommunityPage } from './community.page';
import { CommunityPageRoutingModule } from './community-routing.module';

@NgModule({
  imports: [CommonModule, FormsModule, IonicModule, CommunityPageRoutingModule],
  declarations: [CommunityPage],
})
export class CommunityPageModule {}
