import { Coordenada } from './finca.model';

export type TipoPuntoMapaConsumidor = 'finca' | 'tostador' | 'cafeteria';

export type TipoPuntoMapaApi = 'FINCA' | 'TOSTADOR' | 'CAFETERIA';

export interface PuntoMapaConsumidor {
  id: string;
  tipo: TipoPuntoMapaConsumidor;
  nombre: string;
  ubicacionLabel: string;
  coordenada: Coordenada;
}

export interface PuntoMapaResponseApi {
  tipo: TipoPuntoMapaApi;
  id: string;
  nombre: string;
  canton: string;
  provincia: string;
  coordenada: Coordenada;
}

export interface CodigoTrazabilidadConsumidor {
  codigo: string;
  fincaId: string;
  fincaPerfilDisponible: boolean;
  tostadorId: string | null;
  tostadorPerfilDisponible: boolean;
}

export interface TrazabilidadPublicaResponseApi {
  codigo: string;
  activadoEn: string;
  finca: {
    id: string;
    nombre: string;
    zonaCafetalera: string | null;
    canton: string;
    provincia: string;
    ubicacion: Coordenada;
    propietarios: string[];
    perfilDisponible: boolean;
  };
  cosecha: {
    variedad: string;
    alturaMsnm: number | null;
    fechaInicio: string | null;
    fechaFin: string | null;
    procesos: { proceso: string; porcentaje: number }[];
    notasSabor: string[];
    puntajeSca: number | null;
  };
  tostador: {
    id: string | null;
    nombre: string;
    canton: string | null;
    provincia: string | null;
    perfilDisponible: boolean;
  };
  tuestes: { nivel: string; fechaTueste: string }[];
  cafeterias: { id: string; nombre: string; canton: string; provincia: string }[];
}
