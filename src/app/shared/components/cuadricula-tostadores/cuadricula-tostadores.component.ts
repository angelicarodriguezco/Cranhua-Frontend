import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TostadorDisponible } from '../../../core/models/tostador-disponible.model';
import { formatearKg } from '../../utils/formato';

@Component({
  selector: 'app-cuadricula-tostadores',
  imports: [RouterLink],
  templateUrl: './cuadricula-tostadores.component.html',
  styleUrl: './cuadricula-tostadores.component.css',
})
export class CuadriculaTostadoresComponent {
  readonly tostadores = input.required<TostadorDisponible[]>();

  protected readonly kg = formatearKg;
}
