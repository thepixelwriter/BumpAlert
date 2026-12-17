import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { DrivePage } from './drive.page';
import { DrivePageRoutingModule } from './drive-routing.module';

@NgModule({
  imports: [CommonModule, IonicModule, DrivePageRoutingModule],
  declarations: [DrivePage],
})
export class DrivePageModule {}
