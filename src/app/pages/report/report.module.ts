import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { ReportPage } from './report.page';
import { ReportPageRoutingModule } from './report-routing.module';

@NgModule({
  imports: [CommonModule, FormsModule, IonicModule, ReportPageRoutingModule],
  declarations: [ReportPage],
})
export class ReportPageModule {}
