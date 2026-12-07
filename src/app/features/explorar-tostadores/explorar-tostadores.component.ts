import { Component, inject } from '@angular/core';

import { DashboardCafeteriaService } from '../../core/services/dashboard-cafeteria.service';
import { ExploradorTostadoresComponent } from '../../shared/components/explorador-tostadores/explorador-tostadores.component';
import { MenuLateralComponent } from '../../shared/components/menu-lateral/menu-lateral.component';

// Mismo shell, vidrio y temas que el dashboard de cafetería / explorar cosechas
@Component({
  selector: 'app-explorar-tostadores',
  imports: [ExploradorTostadoresComponent, MenuLateralComponent],
  templateUrl: './explorar-tostadores.component.html',
  styleUrls: [
    '../dashboard-cafeteria/dashboard-cafeteria.component.css',
    './explorar-tostadores.component.css',
  ],
})
export class ExplorarTostadoresComponent {
  private readonly panel = inject(DashboardCafeteriaService);

  protected readonly tema = this.panel.tema;
}
