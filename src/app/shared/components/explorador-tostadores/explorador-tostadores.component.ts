import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, of, switchMap, tap } from 'rxjs';

import { ESTILOS_TUESTE, EstiloTueste } from '../../../core/models/negocio-tueste.model';
import {
  FiltrosTostadores,
  SIN_FILTROS,
  TostadorDisponible,
} from '../../../core/models/tostador-disponible.model';
import { TostadoresDisponiblesService } from '../../../core/services/tostadores-disponibles.service';
import { parsearErrorAuth } from '../../../core/utils/auth-error';
import { CuadriculaTostadoresComponent } from '../cuadricula-tostadores/cuadricula-tostadores.component';

@Component({
  selector: 'app-explorador-tostadores',
  imports: [CuadriculaTostadoresComponent],
  templateUrl: './explorador-tostadores.component.html',
  styleUrl: './explorador-tostadores.component.css',
})
export class ExploradorTostadoresComponent {
  private readonly servicio = inject(TostadoresDisponiblesService);

  protected readonly estilos = ESTILOS_TUESTE;
  protected readonly filtros = signal<FiltrosTostadores>(SIN_FILTROS);
  protected readonly busqueda = signal('');
  protected readonly sinFiltros = computed(() => !this.filtros().estilo);
  protected readonly sinRefinar = computed(
    () => this.sinFiltros() && !this.busqueda().trim(),
  );
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly tostadores = signal<TostadorDisponible[]>([]);
  protected readonly tostadoresVisibles = computed(() => {
    const texto = this.busqueda().trim().toLocaleLowerCase('es');
    const lista = this.tostadores();
    if (!texto) {
      return lista;
    }
    return lista.filter(
      (t) =>
        t.nombre.toLocaleLowerCase('es').includes(texto) ||
        t.ubicacion.toLocaleLowerCase('es').includes(texto),
    );
  });

  private readonly recargas = signal(0);

  constructor() {
    toObservable(computed(() => ({ filtros: this.filtros(), recarga: this.recargas() })))
      .pipe(
        tap(() => {
          this.cargando.set(true);
          this.error.set(null);
        }),
        switchMap(({ filtros }) =>
          this.servicio.listar(filtros).pipe(
            catchError((err: unknown) => {
              this.error.set(parsearErrorAuth(err).mensaje);
              return of([] as TostadorDisponible[]);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((tostadores) => {
        this.tostadores.set(tostadores);
        this.cargando.set(false);
      });
  }

  protected reintentar(): void {
    this.recargas.update((n) => n + 1);
  }

  protected limpiarFiltros(): void {
    this.filtros.set(SIN_FILTROS);
  }

  protected actualizarBusqueda(evento: Event): void {
    this.busqueda.set((evento.target as HTMLInputElement).value);
  }

  protected elegirEstilo(estilo: EstiloTueste): void {
    this.filtros.update((f) => ({
      ...f,
      estilo: f.estilo === estilo ? null : estilo,
    }));
  }
}
