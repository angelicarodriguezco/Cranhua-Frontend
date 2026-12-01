const RUTAS_OCULTAR_KIANA = new Set([
  '/',
  '/iniciar-sesion',
  '/registro',
  '/recuperar-contrasena',
  '/onboarding-finca',
  '/onboarding-tostador',
  '/onboarding-cafeteria',
  '/perfil',
]);

export function normalizarRutaKiana(url: string): string {
  const sinFragmento = url.split('#')[0] ?? url;
  const sinQuery = sinFragmento.split('?')[0] ?? sinFragmento;
  if (sinQuery.length > 1 && sinQuery.endsWith('/')) {
    return sinQuery.slice(0, -1);
  }
  return sinQuery || '/';
}

function panelExplorarAbierto(url: string): boolean {
  const sinFragmento = url.split('#')[0] ?? url;
  const query = sinFragmento.split('?')[1];
  if (!query) {
    return false;
  }
  const seleccionado = new URLSearchParams(query).get('seleccionado')?.trim();
  return Boolean(seleccionado);
}

export function rutaMuestraKiana(url: string): boolean {
  const ruta = normalizarRutaKiana(url);
  if (RUTAS_OCULTAR_KIANA.has(ruta)) {
    return false;
  }
  if (ruta === '/explorar' && panelExplorarAbierto(url)) {
    return false;
  }
  return true;
}
