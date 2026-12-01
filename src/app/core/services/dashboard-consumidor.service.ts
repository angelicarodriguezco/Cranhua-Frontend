import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { mapearPuntoMapaResponseAConsumidor } from '../mappers/punto-mapa-consumidor.mapper';
import { TemaDashboard } from '../models/dashboard-cafetalero.model';
import {
  CodigoTrazabilidadConsumidor,
  PuntoMapaConsumidor,
  PuntoMapaResponseApi,
  TrazabilidadPublicaResponseApi,
} from '../models/punto-mapa-consumidor.model';
import { parsearErrorAuth } from '../utils/auth-error';

import { TemaService } from './tema.service';

const opcionesCredenciales = { withCredentials: true as const };
const MENSAJE_CODIGO_VACIO = 'Ingresá un código de trazabilidad para buscar.';

@Injectable({ providedIn: 'root' })
export class DashboardConsumidorService {
  private readonly http = inject(HttpClient);
  private readonly temas = inject(TemaService);

  readonly tema = this.temas.tema;

  puntos(): Observable<PuntoMapaConsumidor[]> {
    return this.http
      .get<PuntoMapaResponseApi[]>(`${environment.apiUrl}/api/publico/mapa`, opcionesCredenciales)
      .pipe(map((puntos) => puntos.map(mapearPuntoMapaResponseAConsumidor)));
  }

  buscarCodigo(codigo: string): Observable<CodigoTrazabilidadConsumidor> {
    const normalizado = codigo.trim().toUpperCase();
    if (!normalizado) {
      return throwError(() => new Error(MENSAJE_CODIGO_VACIO));
    }

    const url = `${environment.apiUrl}/api/publico/trazabilidad/${encodeURIComponent(normalizado)}`;
    return this.http.get<TrazabilidadPublicaResponseApi>(url, opcionesCredenciales).pipe(
      map((respuesta) => ({
        codigo: respuesta.codigo,
        fincaId: respuesta.finca.id,
        fincaPerfilDisponible: respuesta.finca.perfilDisponible,
        tostadorId: respuesta.tostador.id,
        tostadorPerfilDisponible: respuesta.tostador.perfilDisponible,
      })),
      catchError((error: unknown) => throwError(() => new Error(parsearErrorAuth(error).mensaje))),
    );
  }

  establecerTema(tema: TemaDashboard): void {
    this.temas.establecerTema(tema);
  }
}
