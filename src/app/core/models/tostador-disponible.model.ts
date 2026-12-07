import { EstiloTueste } from './negocio-tueste.model';
import { NivelTuesteApi } from './tueste.model';

export const IMAGEN_TOSTADOR_DISPONIBLE = '/images/login-cafe.jpg';

/** Paleta de portadas sólidas: mismo tostador → mismo color. */
export const COLORES_PORTADA_TOSTADOR = [
  '#2F5D50',
  '#8B5A2B',
  '#C4A35A',
  '#3D5A80',
  '#A65D57',
  '#5C7A5C',
  '#6B4F3A',
  '#4A7C59',
] as const;

export function colorPortadaTostador(tostadorId: string): string {
  const id = tostadorId.trim();
  if (!id) {
    return COLORES_PORTADA_TOSTADOR[0];
  }
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return COLORES_PORTADA_TOSTADOR[hash % COLORES_PORTADA_TOSTADOR.length];
}

export interface TostadorDisponible {
  id: string;
  nombre: string;
  ubicacion: string;
  estilos: EstiloTueste[];
  kgDisponibles: number;
  imagenUrl: string;
  colorPortada: string;
}

export interface FiltrosTostadores {
  estilo: EstiloTueste | null;
}

export const SIN_FILTROS: FiltrosTostadores = {
  estilo: null,
};

export interface TostadorExploracionApi {
  id: string;
  nombre: string;
  canton: string;
  provincia: string;
  estilos: NivelTuesteApi[];
  kgDisponibles: number;
  portadaUrl?: string | null;
}
