import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../environments/environment';
import { mapearPuntoMapaResponseAConsumidor } from '../mappers/punto-mapa-consumidor.mapper';
import {
  CodigoTrazabilidadConsumidor,
  PuntoMapaConsumidor,
  PuntoMapaResponseApi,
  TrazabilidadPublicaResponseApi,
} from '../models/punto-mapa-consumidor.model';
import { DashboardConsumidorService } from './dashboard-consumidor.service';
import { CLAVE_TEMA } from './tema.service';

const URL_MAPA = `${environment.apiUrl}/api/publico/mapa`;
const URL_TRAZA = `${environment.apiUrl}/api/publico/trazabilidad`;

const PUNTOS_API: PuntoMapaResponseApi[] = [
  {
    tipo: 'FINCA',
    id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    nombre: 'Finca La Catalina',
    canton: 'Tarrazú',
    provincia: 'San José',
    coordenada: { lat: 9.6612, lng: -84.031 },
  },
  {
    tipo: 'TOSTADOR',
    id: '11111111-2222-3333-4444-555555555555',
    nombre: 'Tostaduría Volcán',
    canton: 'San José',
    provincia: 'San José',
    coordenada: { lat: 9.9335, lng: -84.0775 },
  },
  {
    tipo: 'CAFETERIA',
    id: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
    nombre: 'Café Brumas',
    canton: 'Escazú',
    provincia: 'San José',
    coordenada: { lat: 9.9205, lng: -84.137 },
  },
];

const TRAZA_API: TrazabilidadPublicaResponseApi = {
  codigo: 'CRH-2026-0001',
  activadoEn: '2026-11-20T12:00:00Z',
  finca: {
    id: 'finca-el-mirador',
    nombre: 'Finca El Mirador',
    zonaCafetalera: 'Tarrazú',
    canton: 'Dota',
    provincia: 'San José',
    ubicacion: { lat: 9.6451, lng: -83.8451 },
    propietarios: ['María Pérez Demo'],
    perfilDisponible: true,
  },
  cosecha: {
    variedad: 'Caturra',
    alturaMsnm: 1650,
    fechaInicio: '2026-10-01',
    fechaFin: '2026-10-20',
    procesos: [{ proceso: 'Lavado', porcentaje: 100 }],
    notasSabor: ['Chocolate'],
    puntajeSca: 86.5,
  },
  tostador: {
    id: 'n-volcan',
    nombre: 'Tueste Volcán Demo',
    canton: 'San José',
    provincia: 'San José',
    perfilDisponible: true,
  },
  tuestes: [{ nivel: 'MEDIO', fechaTueste: '2026-11-20' }],
  cafeterias: [],
};

describe('DashboardConsumidorService', () => {
  let servicio: DashboardConsumidorService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    servicio = TestBed.inject(DashboardConsumidorService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.removeItem(CLAVE_TEMA);
  });

  it('obtiene pines del mapa público y los mapea a UI', () => {
    let puntos: PuntoMapaConsumidor[] | undefined;
    servicio.puntos().subscribe((respuesta) => (puntos = respuesta));

    const req = http.expectOne(URL_MAPA);
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBeTrue();
    req.flush(PUNTOS_API);

    expect(puntos).toEqual(PUNTOS_API.map(mapearPuntoMapaResponseAConsumidor));

    const tipos = new Set(puntos!.map((p) => p.tipo));
    expect(tipos).toEqual(new Set(['finca', 'tostador', 'cafeteria']));
  });

  it('consulta el código en el endpoint público y normaliza mayúsculas/espacios', () => {
    let hallado: CodigoTrazabilidadConsumidor | undefined;
    servicio.buscarCodigo('  crh-2026-0001  ').subscribe((r) => (hallado = r));

    const req = http.expectOne(`${URL_TRAZA}/CRH-2026-0001`);
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBeTrue();
    req.flush(TRAZA_API);

    expect(hallado).toEqual({
      codigo: 'CRH-2026-0001',
      fincaId: 'finca-el-mirador',
      fincaPerfilDisponible: true,
      tostadorId: 'n-volcan',
      tostadorPerfilDisponible: true,
    });
  });

  it('falla con mensaje del backend si el código no existe', () => {
    let mensaje = '';
    servicio.buscarCodigo('CRH-9999-0000').subscribe({
      error: (e: Error) => (mensaje = e.message),
    });

    http
      .expectOne(`${URL_TRAZA}/CRH-9999-0000`)
      .flush(
        { mensaje: 'No encontramos ese código de trazabilidad. Revisa que esté bien escrito.' },
        { status: 404, statusText: 'Not Found' },
      );

    expect(mensaje).toContain('No encontramos ese código de trazabilidad');
  });

  it('falla si el código está vacío', () => {
    let mensaje = '';
    servicio.buscarCodigo('   ').subscribe({
      error: (e: Error) => (mensaje = e.message),
    });
    http.expectNone((r) => r.url.startsWith(URL_TRAZA));
    expect(mensaje).toContain('Ingresa un código');
  });

  it('alterna el tema entre claro y oscuro', () => {
    expect(servicio.tema()).toBe('claro');
    servicio.establecerTema('oscuro');
    expect(servicio.tema()).toBe('oscuro');
    servicio.establecerTema('claro');
    expect(servicio.tema()).toBe('claro');
  });
});
