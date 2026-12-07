import { ZonaCafetalera } from './finca.model';

export type ProcesoCosecha = string;

export type DisponibilidadCosecha = 'Disponible' | 'Próximamente';

export type RangoPrecioCosecha = 'bajo' | 'medio' | 'alto';

export const NOTAS_FLORALES = ['Azahar', 'Flor de café', 'Hibisco', 'Jazmín', 'Lavanda', 'Rosa'];

export const RANGOS_PRECIO_COSECHA: Record<
  RangoPrecioCosecha,
  { etiqueta: string; min: number; max: number }
> = {
  bajo: { etiqueta: 'Hasta ₡6 000', min: 0, max: 6000 },
  medio: { etiqueta: '₡6 001 – ₡9 000', min: 6001, max: 9000 },
  alto: { etiqueta: 'Más de ₡9 000', min: 9001, max: Number.POSITIVE_INFINITY },
};

/** Color de portada por defecto si no hay fincaId. */
export const COLOR_PORTADA_FINCA = '#2F5D50';

/** Paleta de portadas sólidas: misma finca → mismo color. */
export const COLORES_PORTADA_FINCA = [
  '#2F5D50',
  '#8B5A2B',
  '#C4A35A',
  '#3D5A80',
  '#A65D57',
  '#5C7A5C',
  '#6B4F3A',
  '#4A7C59',
] as const;

export function colorPortadaFinca(fincaId: string): string {
  const id = fincaId.trim();
  if (!id) {
    return COLOR_PORTADA_FINCA;
  }
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return COLORES_PORTADA_FINCA[hash % COLORES_PORTADA_FINCA.length];
}

export interface CosechaDisponible {
  id: string;
  finca: string;
  zona: ZonaCafetalera;
  ubicacion: string;
  variedad: string;
  proceso: ProcesoCosecha;
  notas: string[];
  precioDesdeKg: number;
  disponibilidad: DisponibilidadCosecha;
  colorPortada: string;
}

export interface CosechaDisponibleApi {
  id: string;
  fincaId: string;
  finca: string;
  zona: ZonaCafetalera;
  canton: string;
  provincia: string;
  variedad: string;
  proceso: ProcesoCosecha;
  notas: string[];
  precioKg: number;
}

export interface FiltrosCosechas {
  soloDisponibles: boolean;
  zona: ZonaCafetalera | null;
  variedad: string | null;
  rangoPrecio: RangoPrecioCosecha | null;
  soloFlorales: boolean;
  soloHoney: boolean;
}

export const SIN_FILTROS: FiltrosCosechas = {
  soloDisponibles: false,
  zona: null,
  variedad: null,
  rangoPrecio: null,
  soloFlorales: false,
  soloHoney: false,
};
