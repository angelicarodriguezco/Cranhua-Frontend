/**
 * Semilla de demo para presentaciones.
 *
 * Requisito: backend en API_URL (por defecto http://localhost:8080).
 *
 * Uso:
 *   npm run seed:demo
 *   node scripts/seed-demo.mjs
 *   node scripts/seed-demo.mjs --api=http://localhost:8080
 *
 * Cuentas fijas (password Demo1234):
 *   demo.cafe@cranhua.test      → cafetalero
 *   demo.dueno@cranhua.test     → cafetalero (para invitar como dueño por correo)
 *   demo.tost@cranhua.test      → tostador (Tueste Volcán)
 *   demo.tost2@cranhua.test     → tostador (Grano y Fuego)
 *   demo.tost3@cranhua.test     → tostador (Café del Cerro)
 *   demo.shop@cranhua.test      → cafetería
 *   demo.multi@cranhua.test     → multirol
 *
 * Si las cuentas ya existen, inicia sesión y completa lo que falte
 * (fincas/negocios/cafetería/cosechas/flujo de compra).
 * Reutiliza cosechas/lotes con código y retira duplicados publicados
 * de corridas anteriores para no inflar "disponibles".
 *
 * Códigos fijos para Explorar (se crean si faltan):
 *   CRH-2026-0017 → Finca El Mirador
 *   CRH-2026-0018 → Finca La Esperanza
 */
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiArg = process.argv.find((a) => a.startsWith('--api='));
const API = (
  apiArg ? apiArg.slice('--api='.length) : process.env.API_URL || 'http://localhost:8080'
).replace(/\/$/, '');

const PASSWORD = 'Demo1234';
const jar = path.join(os.tmpdir(), `cranhua-demo-${Date.now()}.jar`);
const out = {
  api: API,
  creadoEn: new Date().toISOString(),
  cuentas: {},
  ids: {},
  notas: [],
};

function curl(args) {
  const raw = execFileSync('curl', args, { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
  const m = raw.match(/\nHTTP:(\d+)\s*$/);
  const status = m ? Number(m[1]) : null;
  const body = m ? raw.slice(0, m.index) : raw;
  let json = null;
  try {
    json = body ? JSON.parse(body) : null;
  } catch {
    json = body;
  }
  return { status, json, raw: body };
}

function withBody(method, url, obj, withJar = true) {
  const tmp = path.join(os.tmpdir(), `body-${Date.now()}-${Math.random()}.json`);
  fs.writeFileSync(tmp, JSON.stringify(obj), 'utf8');
  const args = [
    '-s',
    '-w',
    '\nHTTP:%{http_code}',
    '-X',
    method,
    url,
    '-H',
    'Content-Type: application/json',
    '--data-binary',
    `@${tmp}`,
  ];
  if (withJar) args.splice(1, 0, '-c', jar, '-b', jar);
  try {
    return curl(args);
  } finally {
    try {
      fs.unlinkSync(tmp);
    } catch {
      /* ignore */
    }
  }
}

function post(url, obj, withJar = true) {
  return withBody('POST', url, obj, withJar);
}

function patch(url, obj) {
  return withBody('PATCH', url, obj, true);
}

function get(url) {
  return curl(['-s', '-c', jar, '-b', jar, '-w', '\nHTTP:%{http_code}', url]);
}

function del(url) {
  return curl(['-s', '-c', jar, '-b', jar, '-w', '\nHTTP:%{http_code}', '-X', 'DELETE', url]);
}

function postArchivo(url, campo, rutaArchivo) {
  return curl([
    '-s',
    '-c',
    jar,
    '-b',
    jar,
    '-w',
    '\nHTTP:%{http_code}',
    '-X',
    'POST',
    url,
    '-F',
    `${campo}=@${rutaArchivo}`,
  ]);
}

function subirPortadaTostador(negocioId, archivoRelativo) {
  if (!negocioId) return;
  const actual = get(`${API}/api/tostadores/actual`);
  if (actual.json?.portadaUrl) {
    note(`portada ${negocioId}: ya tenía`);
    return;
  }
  const ruta = path.join(__dirname, '..', 'public', 'images', archivoRelativo);
  if (!fs.existsSync(ruta)) {
    note(`portada ${negocioId}: archivo no encontrado (${archivoRelativo})`);
    return;
  }
  const r = postArchivo(`${API}/api/tostadores/${negocioId}/portada`, 'archivo', ruta);
  note(`portada ${negocioId}: ${r.status}${r.json?.portadaUrl ? ` → ${r.json.portadaUrl}` : ''}`);
}

function resetSesion() {
  try {
    fs.unlinkSync(jar);
  } catch {
    /* ignore */
  }
}

function note(msg) {
  out.notas.push(msg);
  console.log(`  · ${msg}`);
}

function perimetroAround(lat, lng, delta = 0.008) {
  return [
    { lat: lat + delta, lng: lng - delta },
    { lat: lat + delta, lng: lng + delta },
    { lat: lat - delta, lng: lng + delta },
    { lat: lat - delta, lng: lng - delta },
    { lat: lat + delta, lng: lng - delta },
  ];
}

const CUENTAS = [
  {
    key: 'cafe',
    correo: 'demo.cafe@cranhua.test',
    nombreCompleto: 'María Pérez Demo',
    telefono: '88881111',
    roles: ['CAFETALERO'],
  },
  {
    // Cuenta lista para el flujo “Agregar dueño por correo” (no se asocia sola a la finca).
    key: 'dueno',
    correo: 'demo.dueno@cranhua.test',
    nombreCompleto: 'Andrés Vargas Demo',
    telefono: '88887777',
    roles: ['CAFETALERO'],
  },
  {
    key: 'tost',
    correo: 'demo.tost@cranhua.test',
    nombreCompleto: 'Carlos Rojas Demo',
    telefono: '88882222',
    roles: ['TOSTADOR'],
  },
  {
    key: 'tost2',
    correo: 'demo.tost2@cranhua.test',
    nombreCompleto: 'Elena Vargas Demo',
    telefono: '88885555',
    roles: ['TOSTADOR'],
  },
  {
    key: 'tost3',
    correo: 'demo.tost3@cranhua.test',
    nombreCompleto: 'Diego Mora Demo',
    telefono: '88886666',
    roles: ['TOSTADOR'],
  },
  {
    key: 'shop',
    correo: 'demo.shop@cranhua.test',
    nombreCompleto: 'Ana Solís Demo',
    telefono: '88883333',
    roles: ['CAFETERIA'],
  },
  {
    key: 'multi',
    correo: 'demo.multi@cranhua.test',
    nombreCompleto: 'Luis Multi Demo',
    telefono: '88884444',
    roles: ['CAFETALERO', 'TOSTADOR', 'CAFETERIA'],
  },
];

/** Códigos que la demo de Explorar debe poder buscar siempre. */
const CODIGOS_DEMO = [
  {
    codigo: 'CRH-2026-0017',
    etiqueta: 'El Mirador',
    cosechaPublicadaIndex: 0, // Caturra / Mirador
  },
  {
    codigo: 'CRH-2026-0018',
    etiqueta: 'La Esperanza',
    cosechaPublicadaIndex: 2, // Catuaí / Esperanza
  },
];

/** Negocios extra para llenar “Explorar tostadores” (además de Tueste Volcán). */
const TOSTADORES_EXTRA = [
  {
    correo: 'demo.tost2@cranhua.test',
    portada: 'landing-cerezas.jpg',
    negocio: {
      nombre: 'Grano y Fuego Demo',
      nombreContacto: 'Elena Vargas Demo',
      telefono: '88885555',
      correo: 'demo.tost2@cranhua.test',
      descripcion: 'Tueste medio y oscuro para espresso de cafetería, lotes pequeños de Tarrazú.',
      canton: 'Tarrazú',
      provincia: 'San José',
      estilos: ['MEDIO', 'OSCURO'],
    },
    solicitudKg: 45,
    tueste: {
      nivel: 'OSCURO',
      pesoVerdeKg: 22,
      pesoTostadoKg: 18,
      fechaTueste: '2026-11-21',
      notas: 'Chocolate amargo, cuerpo alto, ideal espresso',
    },
  },
  {
    correo: 'demo.tost3@cranhua.test',
    portada: 'landing-finca.jpg',
    negocio: {
      nombre: 'Café del Cerro Demo',
      nombreContacto: 'Diego Mora Demo',
      telefono: '88886666',
      correo: 'demo.tost3@cranhua.test',
      descripcion: 'Perfiles claros de altura; enfoque en filtro y origen único.',
      canton: 'Barva',
      provincia: 'Heredia',
      estilos: ['CLARO'],
    },
    solicitudKg: 35,
    tueste: {
      nivel: 'CLARO',
      pesoVerdeKg: 15,
      pesoTostadoKg: 12.8,
      fechaTueste: '2026-11-23',
      notas: 'Acidez brillante, notas florales para V60',
    },
  },
];

out.cuentas = Object.fromEntries([
  ...CUENTAS.map((c) => [c.key, c.correo]),
  ['password', PASSWORD],
]);

function asegurarCuenta(cuenta) {
  const reg = post(
    `${API}/api/auth/registro`,
    {
      nombreCompleto: cuenta.nombreCompleto,
      correo: cuenta.correo,
      contrasena: PASSWORD,
      telefono: cuenta.telefono,
      roles: cuenta.roles,
    },
    false,
  );

  if (reg.status === 200 || reg.status === 201) {
    note(`registro ${cuenta.correo}: OK (${reg.status})`);
    return;
  }

  // Ya existe u otro conflicto: se intenta login más adelante
  note(`registro ${cuenta.correo}: ${reg.status} (se usará login si ya existe)`);
}

function login(correo) {
  resetSesion();
  const r = post(`${API}/api/auth/iniciarSesion`, { correo, contrasena: PASSWORD });
  if (r.status !== 200) {
    throw new Error(
      `Login falló para ${correo}: HTTP ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`,
    );
  }
  note(`login ${correo}: OK`);
  return r.json;
}

function cosechaPayload(fincaId, datos) {
  return {
    fincaId,
    variedad: datos.variedad,
    alturaMsnm: datos.alturaMsnm,
    fechaInicio: datos.fechaInicio,
    fechaFin: datos.fechaFin,
    procesos: datos.procesos,
    cantidadCosechadaKg: datos.cantidadCosechadaKg,
    pesoTrasBeneficiadoKg: datos.pesoTrasBeneficiadoKg,
    pesoTrasSeleccionKg: datos.pesoTrasSeleccionKg,
    caracolilloKg: datos.caracolilloKg,
    notasSabor: datos.notasSabor,
    puntajeSca: datos.puntajeSca,
    precioKg: datos.precioKg,
  };
}

console.log(`\nCranhua seed demo → ${API}\n`);

try {
  get(`${API}/api/publico/cantones`);
} catch (e) {
  console.error(`No se pudo conectar a ${API}. ¿Está corriendo el backend?`);
  console.error(String(e.message || e));
  process.exit(1);
}

for (const cuenta of CUENTAS) {
  asegurarCuenta(cuenta);
}

// ─── Cafetalero: fincas + cosechas ───────────────────────────────────────────
login('demo.cafe@cranhua.test');

const fincasExistentes = get(`${API}/api/fincas`);
const fincasLista = Array.isArray(fincasExistentes.json) ? fincasExistentes.json : [];
out.ids.fincas = [];

const FINCAS_DEMO = [
  {
    nombre: 'Finca El Mirador',
    descripcion: 'Café de altura en Tarrazú, con vista al valle y beneficio propio.',
    zonaCafetalera: 'Tarrazú',
    canton: 'Dota',
    provincia: 'San José',
    ubicacion: { lat: 9.6451, lng: -83.8451 },
  },
  {
    nombre: 'Finca La Esperanza',
    descripcion: 'Lotes de Geisha y Caturra en las faldas del Chirripó.',
    zonaCafetalera: 'Brunca',
    canton: 'Pérez Zeledón',
    provincia: 'San José',
    ubicacion: { lat: 9.3712, lng: -83.7042 },
  },
];

for (const f of FINCAS_DEMO) {
  let finca = fincasLista.find((x) => x.nombre === f.nombre);
  if (!finca) {
    const creada = post(`${API}/api/fincas`, {
      ...f,
      perimetro: perimetroAround(f.ubicacion.lat, f.ubicacion.lng),
    });
    finca = creada.json;
    note(
      `finca "${f.nombre}": ${creada.status} ${finca?.id || JSON.stringify(creada.json).slice(0, 180)}`,
    );
  } else {
    note(`finca "${f.nombre}": ya existía (${finca.id})`);
  }
  if (finca?.id) out.ids.fincas.push(finca.id);
}

const [fincaMiradorId, fincaEsperanzaId] = out.ids.fincas;

const COSECHAS_DEMO = [
  {
    fincaId: fincaMiradorId,
    variedad: 'Caturra',
    alturaMsnm: 1650,
    fechaInicio: '2026-10-01',
    fechaFin: '2026-10-20',
    procesos: [
      { proceso: 'Lavado', porcentaje: 70 },
      { proceso: 'Honey', porcentaje: 30 },
    ],
    cantidadCosechadaKg: 1200,
    pesoTrasBeneficiadoKg: 960,
    pesoTrasSeleccionKg: 880,
    caracolilloKg: 45,
    notasSabor: 'Chocolate, caramelo, acidez cítrica suave',
    puntajeSca: 86.5,
    precioKg: 8500,
    publicar: true,
  },
  {
    fincaId: fincaMiradorId,
    variedad: 'Geisha',
    alturaMsnm: 1800,
    fechaInicio: '2026-09-15',
    fechaFin: '2026-09-28',
    procesos: [{ proceso: 'Natural', porcentaje: 100 }],
    cantidadCosechadaKg: 320,
    pesoTrasBeneficiadoKg: 250,
    pesoTrasSeleccionKg: 220,
    caracolilloKg: 12,
    notasSabor: 'Jazmín, bergamota, té negro',
    puntajeSca: 90.25,
    precioKg: 22000,
    publicar: true,
  },
  {
    fincaId: fincaEsperanzaId,
    variedad: 'Catuaí',
    alturaMsnm: 1450,
    fechaInicio: '2026-10-10',
    fechaFin: '2026-10-25',
    procesos: [
      { proceso: 'Honey', porcentaje: 60 },
      { proceso: 'Anaeróbico', porcentaje: 40 },
    ],
    cantidadCosechadaKg: 800,
    pesoTrasBeneficiadoKg: 640,
    pesoTrasSeleccionKg: 590,
    caracolilloKg: 30,
    notasSabor: 'Frutos rojos, miel, cuerpo sedoso',
    puntajeSca: 87.0,
    precioKg: 9800,
    publicar: true,
  },
  {
    fincaId: fincaEsperanzaId,
    variedad: 'Bourbon',
    alturaMsnm: 1500,
    fechaInicio: '2026-11-01',
    fechaFin: '2026-11-12',
    procesos: [{ proceso: 'Lavado', porcentaje: 100 }],
    cantidadCosechadaKg: 500,
    pesoTrasBeneficiadoKg: 400,
    pesoTrasSeleccionKg: 370,
    caracolilloKg: 18,
    notasSabor: 'Panela, nuez, final limpio',
    puntajeSca: 84.5,
    precioKg: 7800,
    publicar: false, // borrador para mostrar estados
  },
];

out.ids.cosechas = [];
out.ids.cosechasPublicadas = [];

function listarCosechasDeFinca(fincaId) {
  const resp = get(`${API}/api/fincas/${fincaId}/cosechas`);
  return Array.isArray(resp.json) ? resp.json : [];
}

function asegurarCosecha(c) {
  if (!c.fincaId) {
    note(`cosecha ${c.variedad}: omitida (sin finca)`);
    return null;
  }
  const existentes = listarCosechasDeFinca(c.fincaId);
  const estadoDeseado = c.publicar ? 'PUBLICADA' : 'BORRADOR';
  const misma = existentes.find(
    (x) =>
      x.variedad === c.variedad &&
      (x.estado === estadoDeseado || (c.publicar && x.estado === 'PUBLICADA')),
  );
  if (misma?.id) {
    note(`cosecha ${c.variedad}: reutilizada (${misma.id}, ${misma.estado})`);
    if (c.publicar && misma.estado !== 'PUBLICADA') {
      const pub = patch(`${API}/api/cosechas/${misma.id}/estado`, { estado: 'PUBLICADA' });
      note(`  publicar ${c.variedad}: ${pub.status}`);
    }
    return misma.id;
  }

  const creada = post(`${API}/api/cosechas`, cosechaPayload(c.fincaId, c));
  const id = creada.json?.id;
  note(
    `cosecha ${c.variedad}: ${creada.status} ${id || JSON.stringify(creada.json).slice(0, 200)}`,
  );
  if (!id) return null;
  if (c.publicar) {
    const pub = patch(`${API}/api/cosechas/${id}/estado`, { estado: 'PUBLICADA' });
    note(`  publicar ${c.variedad}: ${pub.status}`);
  }
  return id;
}

for (const c of COSECHAS_DEMO) {
  const id = asegurarCosecha(c);
  if (!id) continue;
  out.ids.cosechas.push(id);
  if (c.publicar) out.ids.cosechasPublicadas.push(id);
}

const PUBLICADAS_MIRADOR = 5;

function retirarOEliminarCosecha(cosecha, nombreFinca) {
  const borrada = del(`${API}/api/cosechas/${cosecha.id}`);
  if (borrada.status === 204 || borrada.status === 200) {
    note(`  limpiar ${nombreFinca}/${cosecha.variedad}: eliminada`);
    return true;
  }
  if (cosecha.estado === 'PUBLICADA') {
    const retirada = patch(`${API}/api/cosechas/${cosecha.id}/estado`, { estado: 'BORRADOR' });
    if (retirada.status === 200) {
      note(`  limpiar ${nombreFinca}/${cosecha.variedad}: retirada (tiene lotes)`);
      return true;
    }
    note(
      `  limpiar ${nombreFinca}/${cosecha.variedad}: no se pudo (${borrada.status}/${retirada.status})`,
    );
    return false;
  }
  note(`  limpiar ${nombreFinca}/${cosecha.variedad}: no se pudo borrar (${borrada.status})`);
  return false;
}

/** Deja hasta `maxPublicadas` publicadas en la finca (republica o crea si faltan). */
function ajustarPublicadasFinca(fincaId, nombreFinca, maxPublicadas, plantillas) {
  const priorizar = new Set(out.ids.cosechasPublicadas.slice(0, 2).filter(Boolean));

  let lista = listarCosechasDeFinca(fincaId);
  let publicadas = lista.filter((c) => c.estado === 'PUBLICADA');

  // Subir a cupo: republicar borradores
  for (const b of lista.filter((c) => c.estado === 'BORRADOR')) {
    if (publicadas.length >= maxPublicadas) break;
    const pub = patch(`${API}/api/cosechas/${b.id}/estado`, { estado: 'PUBLICADA' });
    if (pub.status === 200) {
      note(`  ${nombreFinca}/${b.variedad}: republicada (${b.id})`);
      publicadas.push({ ...b, estado: 'PUBLICADA' });
    }
  }

  // Subir a cupo: crear faltantes
  let i = 0;
  while (publicadas.length < maxPublicadas && plantillas.length) {
    const plantilla = plantillas[i % plantillas.length];
    i += 1;
    const creada = post(`${API}/api/cosechas`, cosechaPayload(fincaId, plantilla));
    const id = creada.json?.id;
    if (!id) {
      note(`  ${nombreFinca}: no se pudo crear cosecha extra (${creada.status})`);
      break;
    }
    const pub = patch(`${API}/api/cosechas/${id}/estado`, { estado: 'PUBLICADA' });
    note(`  ${nombreFinca}/${plantilla.variedad}: creada ${pub.status} (${id})`);
    if (pub.status !== 200) break;
    publicadas.push({ id, variedad: plantilla.variedad, estado: 'PUBLICADA' });
  }

  lista = listarCosechasDeFinca(fincaId);
  publicadas = lista.filter((c) => c.estado === 'PUBLICADA');

  // Orden: primero las del flujo demo, luego el resto
  publicadas.sort((a, b) => Number(priorizar.has(b.id)) - Number(priorizar.has(a.id)));
  const conservar = new Set(publicadas.slice(0, maxPublicadas).map((c) => c.id));

  let quitadas = 0;
  for (const cosecha of lista) {
    if (conservar.has(cosecha.id)) continue;
    if (retirarOEliminarCosecha(cosecha, nombreFinca)) quitadas += 1;
  }

  const finalPublicadas = listarCosechasDeFinca(fincaId).filter((c) => c.estado === 'PUBLICADA');
  note(
    `${nombreFinca}: ${finalPublicadas.length} publicadas (objetivo ${maxPublicadas}), ${quitadas} extras limpiadas`,
  );
}

function limpiarCosechasExcedentes(fincaId, nombreFinca, conservarIds) {
  const conservar = new Set(conservarIds.filter(Boolean));
  const lista = listarCosechasDeFinca(fincaId);
  let quitadas = 0;
  for (const cosecha of lista) {
    if (conservar.has(cosecha.id)) continue;
    if (retirarOEliminarCosecha(cosecha, nombreFinca)) quitadas += 1;
  }
  note(`cosechas extras en ${nombreFinca}: ${quitadas} quitadas/retiradas`);
}

const plantillasMirador = COSECHAS_DEMO.filter((c) => c.fincaId === fincaMiradorId && c.publicar);
ajustarPublicadasFinca(fincaMiradorId, 'El Mirador', PUBLICADAS_MIRADOR, plantillasMirador);

limpiarCosechasExcedentes(fincaEsperanzaId, 'La Esperanza', [
  out.ids.cosechasPublicadas[2] || out.ids.cosechasPublicadas[1], // Catuaí
  out.ids.cosechas.find((id) => !out.ids.cosechasPublicadas.includes(id)), // Bourbon borrador
]);

// ─── Tostador: negocio + solicitudes + tuestes ───────────────────────────────
login('demo.tost@cranhua.test');

let negocio = get(`${API}/api/tostadores/actual`);
if (negocio.status === 404 || !negocio.json?.id) {
  const creado = post(`${API}/api/tostadores`, {
    nombre: 'Tueste Volcán Demo',
    nombreContacto: 'Carlos Rojas Demo',
    telefono: '88882222',
    correo: 'demo.tost@cranhua.test',
    descripcion: 'Tueste de perfil claro y medio para cafeterías de especialidad.',
    canton: 'San José',
    provincia: 'San José',
    estilos: ['CLARO', 'MEDIO'],
  });
  negocio = creado;
  note(
    `negocio tueste: ${creado.status} ${creado.json?.id || JSON.stringify(creado.json).slice(0, 180)}`,
  );
} else {
  note(`negocio tueste: ya existía (${negocio.json.id})`);
}
out.ids.negocioTueste = negocio.json?.id;
subirPortadaTostador(out.ids.negocioTueste, 'login-cafe.jpg');

out.ids.solicitudes = [];
out.ids.lotes = [];
out.ids.codigosLote = [];
out.ids.tuestes = [];

function listarLotes() {
  const resp = get(`${API}/api/lotes`);
  return Array.isArray(resp.json?.lotes)
    ? resp.json.lotes
    : Array.isArray(resp.json)
      ? resp.json
      : [];
}

function codigoDeLote(lote, respuestaCodigo) {
  return (
    respuestaCodigo?.json?.codigo ||
    respuestaCodigo?.json?.codigoTrazabilidad ||
    lote?.codigo ||
    lote?.codigoTrazabilidad ||
    null
  );
}

function existeCodigoPublico(codigo) {
  const r = curl([
    '-s',
    '-w',
    '\nHTTP:%{http_code}',
    `${API}/api/publico/trazabilidad/${encodeURIComponent(codigo)}`,
  ]);
  return r.status === 200;
}

function numeroDeCodigo(codigo) {
  const m = /^CRH-\d{4}-(\d+)$/.exec(codigo);
  return m ? Number(m[1]) : null;
}

/** Fija la secuencia para que el próximo lote reciba exactamente `numero`. */
function reservarNumeroCodigo(numero) {
  try {
    execFileSync(
      'docker',
      [
        'exec',
        'cranhua-db',
        'psql',
        '-U',
        'cranhua',
        '-d',
        'cranhua',
        '-v',
        'ON_ERROR_STOP=1',
        '-tAc',
        `SELECT setval('lote_codigo_seq', ${numero - 1}, true);`,
      ],
      { encoding: 'utf8' },
    );
    return true;
  } catch (e) {
    note(`secuencia lote ${numero}: no se pudo fijar (${String(e.message || e).slice(0, 120)})`);
    return false;
  }
}

/**
 * Compra + aprueba + activa un lote cuyo código debe ser el preferido.
 * Requiere haber llamado a reservarNumeroCodigo antes.
 */
function crearYActivarLoteConCodigoPreferido(cosechaId, cantidadKg, correoTostador) {
  login(correoTostador);
  const lotesAntes = new Set(listarLotes().map((l) => l.id).filter(Boolean));
  const sol = post(`${API}/api/solicitudes`, { cosechaId, cantidadKg });
  const solId = sol.json?.id;
  note(
    `solicitud código demo: ${sol.status} ${solId || JSON.stringify(sol.json).slice(0, 160)}`,
  );
  if (!solId) return null;

  login('demo.cafe@cranhua.test');
  const apr = patch(`${API}/api/solicitudes/${solId}`, { estado: 'APROBADA' });
  let loteId = apr.json?.loteId || apr.json?.lote?.id;
  note(`aprobar código demo ${solId}: ${apr.status} lote=${loteId || '—'}`);

  login(correoTostador);
  if (!loteId) {
    const lista = listarLotes();
    loteId = lista.find((l) => l.id && !lotesAntes.has(l.id))?.id || lista[0]?.id;
  }
  if (!loteId) return null;

  const codigo = post(`${API}/api/lotes/${loteId}/codigo`, {});
  const lote = listarLotes().find((l) => l.id === loteId);
  return codigoDeLote(lote, codigo);
}

const lotesExistentes = listarLotes();
const conCodigoMirador = lotesExistentes.find(
  (l) => (l.codigo || l.codigoTrazabilidad) && l.finca === 'Finca El Mirador',
);
const conCodigoEsperanza = lotesExistentes.find(
  (l) => (l.codigo || l.codigoTrazabilidad) && l.finca === 'Finca La Esperanza',
);

const notasTueste = [
  'Perfil balanceado para espresso y filtro',
  'Tueste claro con acidez brillante, ideal para V60',
];

if (conCodigoMirador && conCodigoEsperanza) {
  // Ya hay códigos de ambas fincas: no crear más lotes en re-seeds
  out.ids.lotes = [conCodigoMirador.id, conCodigoEsperanza.id];
  out.ids.codigosLote = [
    conCodigoMirador.codigo || conCodigoMirador.codigoTrazabilidad,
    conCodigoEsperanza.codigo || conCodigoEsperanza.codigoTrazabilidad,
  ];
  note(
    `lotes con código reutilizados: ${out.ids.codigosLote[0]} (Mirador), ${out.ids.codigosLote[1]} (Esperanza)`,
  );
} else {
  const cosechasParaSolicitar = [
    out.ids.cosechasPublicadas[0],
    out.ids.cosechasPublicadas[2] || out.ids.cosechasPublicadas[1],
  ].filter(Boolean);
  note(
    `cosechas a comprar (fincas distintas): ${cosechasParaSolicitar.length} → ${cosechasParaSolicitar.join(', ')}`,
  );

  const lotesAntes = new Set(lotesExistentes.map((l) => l.id).filter(Boolean));

  for (const cosechaId of cosechasParaSolicitar) {
    const sol = post(`${API}/api/solicitudes`, { cosechaId, cantidadKg: 60 });
    const solId = sol.json?.id;
    note(
      `solicitud cosecha ${cosechaId}: ${sol.status} ${solId || JSON.stringify(sol.json).slice(0, 180)}`,
    );
    if (solId) out.ids.solicitudes.push(solId);
  }

  login('demo.cafe@cranhua.test');
  for (const solId of out.ids.solicitudes) {
    const apr = patch(`${API}/api/solicitudes/${solId}`, { estado: 'APROBADA' });
    const loteId = apr.json?.loteId || apr.json?.lote?.id;
    note(`aprobar ${solId}: ${apr.status} lote=${loteId || '—'}`);
    if (loteId) out.ids.lotes.push(loteId);
  }

  login('demo.tost@cranhua.test');
  const lotes = listarLotes();
  if (!out.ids.lotes.length) {
    out.ids.lotes = lotes.map((l) => l.id).filter((id) => id && !lotesAntes.has(id));
  }
  if (!out.ids.lotes.length && lotes.length) {
    out.ids.lotes = lotes
      .map((l) => l.id)
      .filter(Boolean)
      .slice(0, 2);
  }
  note(`lotes del tostador (esta corrida): ${out.ids.lotes.length}`);

  for (const [i, loteId] of out.ids.lotes.slice(0, 2).entries()) {
    const codigo = post(`${API}/api/lotes/${loteId}/codigo`, {});
    const lote = lotes.find((l) => l.id === loteId);
    const codigoValor = codigoDeLote(lote, codigo);
    const finca = lote?.finca || codigo.json?.finca || '—';
    note(
      `código lote ${loteId}: ${codigo.status}${codigoValor ? ` → ${codigoValor}` : ''} (${finca})`,
    );
    if (codigoValor) out.ids.codigosLote.push(codigoValor);

    const tueste = post(`${API}/api/tuestes`, {
      loteId,
      nivel: i === 0 ? 'MEDIO' : 'CLARO',
      pesoVerdeKg: i === 0 ? 25 : 18,
      pesoTostadoKg: i === 0 ? 21 : 15.2,
      fechaTueste: i === 0 ? '2026-11-20' : '2026-11-22',
      notas: notasTueste[i] || notasTueste[0],
    });
    const tuesteId = tueste.json?.id;
    note(
      `tueste lote ${loteId}: ${tueste.status} ${tuesteId || JSON.stringify(tueste.json).slice(0, 180)}`,
    );
    if (tuesteId) out.ids.tuestes.push(tuesteId);
  }
}

// Códigos fijos para Explorar (Mirador + Esperanza)
out.ids.codigosDemo = [];
for (const preferido of CODIGOS_DEMO) {
  if (existeCodigoPublico(preferido.codigo)) {
    note(`código demo ${preferido.codigo}: ya existe (${preferido.etiqueta})`);
    out.ids.codigosDemo.push(preferido.codigo);
    continue;
  }

  const numero = numeroDeCodigo(preferido.codigo);
  const cosechaId =
    out.ids.cosechasPublicadas[preferido.cosechaPublicadaIndex] ||
    out.ids.cosechasPublicadas[0];
  if (!numero || !cosechaId) {
    note(`código demo ${preferido.codigo}: omitido (sin número/cosecha)`);
    continue;
  }
  if (!reservarNumeroCodigo(numero)) {
    note(`código demo ${preferido.codigo}: omitido (no se pudo reservar secuencia)`);
    continue;
  }

  const creado = crearYActivarLoteConCodigoPreferido(
    cosechaId,
    25,
    'demo.tost@cranhua.test',
  );
  if (!creado) {
    note(`código demo ${preferido.codigo}: no se pudo crear el lote`);
    continue;
  }
  if (creado !== preferido.codigo) {
    note(
      `código demo: se esperaba ${preferido.codigo} y salió ${creado} (${preferido.etiqueta})`,
    );
  } else {
    note(`código demo ${preferido.codigo}: creado (${preferido.etiqueta})`);
  }
  out.ids.codigosDemo.push(creado);
}

out.ids.codigosLote = [...new Set([...out.ids.codigosDemo, ...out.ids.codigosLote])];

// Solicitud pendiente (Geisha / Mirador) solo si no hay una pendiente ya
login('demo.tost@cranhua.test');
const solsResp = get(`${API}/api/solicitudes`);
const solsLista = Array.isArray(solsResp.json?.solicitudes)
  ? solsResp.json.solicitudes
  : Array.isArray(solsResp.json)
    ? solsResp.json
    : [];
const yaPendiente = solsLista.find((s) => s.estado === 'PENDIENTE' || s.estado === 'pendiente');
if (yaPendiente?.id) {
  out.ids.solicitudPendiente = yaPendiente.id;
  note(`solicitud pendiente: reutilizada (${yaPendiente.id})`);
} else {
  const cosechaPendiente = out.ids.cosechasPublicadas[1] || out.ids.cosechasPublicadas[0];
  if (cosechaPendiente) {
    const pend = post(`${API}/api/solicitudes`, { cosechaId: cosechaPendiente, cantidadKg: 30 });
    note(`solicitud pendiente: ${pend.status} ${pend.json?.id || ''}`);
    if (pend.json?.id) out.ids.solicitudPendiente = pend.json.id;
  }
}

// ─── Tostadores extra (Explorar tostadores) ──────────────────────────────────
out.ids.negociosTuesteExtra = [];

for (const [i, extra] of TOSTADORES_EXTRA.entries()) {
  login(extra.correo);

  let negocioExtra = get(`${API}/api/tostadores/actual`);
  if (negocioExtra.status === 404 || !negocioExtra.json?.id) {
    const creado = post(`${API}/api/tostadores`, extra.negocio);
    negocioExtra = creado;
    note(
      `negocio "${extra.negocio.nombre}": ${creado.status} ${creado.json?.id || JSON.stringify(creado.json).slice(0, 180)}`,
    );
  } else {
    note(`negocio "${extra.negocio.nombre}": ya existía (${negocioExtra.json.id})`);
  }
  if (negocioExtra.json?.id) out.ids.negociosTuesteExtra.push(negocioExtra.json.id);
  subirPortadaTostador(negocioExtra.json?.id, extra.portada);

  const lotesExtraExistentes = listarLotes();
  const loteConCodigo = lotesExtraExistentes.find((l) => l.codigo || l.codigoTrazabilidad);
  if (loteConCodigo) {
    const codigoExistente = loteConCodigo.codigo || loteConCodigo.codigoTrazabilidad;
    note(
      `lote ${extra.negocio.nombre}: reutilizado ${codigoExistente}${loteConCodigo.finca ? ` (${loteConCodigo.finca})` : ''}`,
    );
    if (codigoExistente) out.ids.codigosLote.push(codigoExistente);
    continue;
  }

  // Alternar Mirador (0) y La Esperanza (2) entre tostadores extra
  const cosechaId =
    out.ids.cosechasPublicadas[i === 0 ? 0 : 2] ||
    out.ids.cosechasPublicadas[i % out.ids.cosechasPublicadas.length] ||
    out.ids.cosechasPublicadas[0];
  if (!cosechaId) {
    note(`tostador extra ${extra.correo}: sin cosecha publicada para solicitar`);
    continue;
  }

  const lotesAntesExtra = new Set(lotesExtraExistentes.map((l) => l.id).filter(Boolean));

  const sol = post(`${API}/api/solicitudes`, {
    cosechaId,
    cantidadKg: extra.solicitudKg,
  });
  const solId = sol.json?.id;
  note(
    `solicitud ${extra.negocio.nombre}: ${sol.status} ${solId || JSON.stringify(sol.json).slice(0, 180)}`,
  );
  if (!solId) continue;

  login('demo.cafe@cranhua.test');
  const apr = patch(`${API}/api/solicitudes/${solId}`, { estado: 'APROBADA' });
  let loteId = apr.json?.loteId || apr.json?.lote?.id;
  note(`aprobar ${solId}: ${apr.status} lote=${loteId || '—'}`);

  login(extra.correo);
  if (!loteId) {
    const lista = listarLotes();
    const nuevos = lista.filter((l) => l.id && !lotesAntesExtra.has(l.id));
    loteId = (nuevos[0] || lista[0])?.id;
  }
  if (!loteId) {
    note(`tueste ${extra.negocio.nombre}: omitido (sin lote)`);
    continue;
  }

  const codigo = post(`${API}/api/lotes/${loteId}/codigo`, {});
  const loteExtra = listarLotes().find((l) => l.id === loteId);
  const codigoValor = codigoDeLote(loteExtra, codigo);
  note(
    `código lote ${loteId}: ${codigo.status}${codigoValor ? ` → ${codigoValor}` : ''}${loteExtra?.finca ? ` (${loteExtra.finca})` : ''}`,
  );
  if (codigoValor) out.ids.codigosLote.push(codigoValor);

  const tueste = post(`${API}/api/tuestes`, {
    loteId,
    ...extra.tueste,
  });
  const tuesteId = tueste.json?.id;
  note(
    `tueste ${extra.negocio.nombre}: ${tueste.status} ${tuesteId || JSON.stringify(tueste.json).slice(0, 180)}`,
  );
  if (tuesteId) out.ids.tuestes.push(tuesteId);
}

// ─── Cafetería: negocio + menú + pedidos ─────────────────────────────────────
login('demo.shop@cranhua.test');

const CAFETERIA_DEMO = {
  nombre: 'Café Bruma Demo',
  nombreContacto: 'Ana Solís Demo',
  telefono: '88883333',
  correo: 'demo.shop@cranhua.test',
  descripcion:
    'Cafetería de especialidad en Escazú. Espacio cálido para probar perfiles claros y medios de origen costarricense, con trazabilidad desde la finca hasta la taza.',
  horario: 'Lun–Vie 7:00–19:00 · Sáb 8:00–18:00 · Dom 8:00–14:00',
  ubicacion: { lat: 9.9205, lng: -84.137 },
  canton: 'Escazú',
  provincia: 'San José',
  estilos: ['CLARO', 'MEDIO'],
  volumenMensual: 'DE_25_A_50',
  portadaUrl: null,
};

let cafeteria = get(`${API}/api/cafeterias/actual`);
if (cafeteria.status === 404 || !cafeteria.json?.id) {
  const creada = post(`${API}/api/cafeterias`, CAFETERIA_DEMO);
  cafeteria = creada;
  note(
    `cafetería: ${creada.status} ${creada.json?.id || JSON.stringify(creada.json).slice(0, 180)}`,
  );
} else {
  note(`cafetería: ya existía (${cafeteria.json.id})`);
  const actualizada = patch(`${API}/api/cafeterias/${cafeteria.json.id}`, {
    ...CAFETERIA_DEMO,
    portadaUrl: cafeteria.json.portadaUrl ?? null,
  });
  if (actualizada.status === 200 && actualizada.json?.id) {
    cafeteria = actualizada;
    note(`cafetería: perfil demo actualizado`);
  }
}
out.ids.cafeteria = cafeteria.json?.id;

const codigoMirador = out.ids.codigosDemo[0] || out.ids.codigosLote[0] || null;
const codigoGeisha = out.ids.codigosDemo[1] || out.ids.codigosLote[1] || out.ids.codigosLote[0] || null;

if (out.ids.cafeteria) {
  const menuExistente = get(`${API}/api/cafeterias/${out.ids.cafeteria}/menu`);
  const nombresMenu = new Set(
    (Array.isArray(menuExistente.json) ? menuExistente.json : []).map((i) => i.nombre),
  );

  const itemsMenu = [
    {
      nombre: 'Espresso Bruma',
      categoria: 'CAFE',
      codigoTrazabilidad: codigoMirador,
      precio: 1800,
    },
    {
      nombre: 'Americano',
      categoria: 'CAFE',
      codigoTrazabilidad: codigoMirador,
      precio: 2000,
    },
    {
      nombre: 'Cappuccino',
      categoria: 'CAFE',
      codigoTrazabilidad: codigoMirador,
      precio: 2500,
    },
    {
      nombre: 'Latte de temporada',
      categoria: 'CAFE',
      codigoTrazabilidad: codigoMirador,
      precio: 2800,
    },
    {
      nombre: 'V60 Geisha Mirador',
      categoria: 'CAFE',
      codigoTrazabilidad: codigoGeisha,
      precio: 3500,
    },
    {
      nombre: 'Cold brew Tarrazú',
      categoria: 'CAFE',
      codigoTrazabilidad: codigoMirador,
      precio: 2700,
    },
    {
      nombre: 'Queque de banano',
      categoria: 'OTRA_COMIDA',
      codigoTrazabilidad: null,
      precio: 2200,
    },
    {
      nombre: 'Croissant de almendra',
      categoria: 'OTRA_COMIDA',
      codigoTrazabilidad: null,
      precio: 2600,
    },
    {
      nombre: 'Tostada de aguacate',
      categoria: 'OTRA_COMIDA',
      codigoTrazabilidad: null,
      precio: 3900,
    },
    {
      nombre: 'Brownie de cacao 70%',
      categoria: 'OTRA_COMIDA',
      codigoTrazabilidad: null,
      precio: 2400,
    },
  ];

  out.ids.menu = [];
  for (const item of itemsMenu) {
    if (nombresMenu.has(item.nombre)) {
      note(`menú "${item.nombre}": ya existía`);
      continue;
    }
    const r = post(`${API}/api/cafeterias/${out.ids.cafeteria}/menu`, item);
    note(
      `menú "${item.nombre}": ${r.status}${item.codigoTrazabilidad ? ` [${item.codigoTrazabilidad}]` : ''}`,
    );
    if (r.json?.id) out.ids.menu.push(r.json.id);
  }
}

out.ids.pedidos = [];
const pedidosDemo = [
  { tuesteId: out.ids.tuestes[0], cantidadKg: 5, estadoFinal: null }, // EN_CAMINO
  { tuesteId: out.ids.tuestes[0], cantidadKg: 8, estadoFinal: 'ENTREGADO' },
  { tuesteId: out.ids.tuestes[1] || out.ids.tuestes[0], cantidadKg: 3, estadoFinal: 'CANCELADO' },
].filter((p) => p.tuesteId);

for (const p of pedidosDemo) {
  const pedido = post(`${API}/api/pedidos`, {
    tuesteId: p.tuesteId,
    cantidadKg: p.cantidadKg,
  });
  const pedidoId = pedido.json?.id;
  note(
    `pedido ${p.cantidadKg} kg: ${pedido.status} ${pedidoId || JSON.stringify(pedido.json).slice(0, 180)}`,
  );
  if (!pedidoId) continue;
  out.ids.pedidos.push(pedidoId);
  if (!out.ids.pedido) out.ids.pedido = pedidoId;

  if (p.estadoFinal) {
    const est = patch(`${API}/api/pedidos/${pedidoId}`, { estado: p.estadoFinal });
    note(`  → ${p.estadoFinal}: ${est.status}`);
  }
}

// ─── Multirol: solo asegura login (cuenta ya registrada) ─────────────────────
login('demo.multi@cranhua.test');
note('cuenta multirol lista para onboarding / cambio de rol');

// Mapa público
resetSesion();
const mapa = curl(['-s', '-w', '\nHTTP:%{http_code}', `${API}/api/publico/mapa`]);
out.ids.mapaCount = Array.isArray(mapa.json) ? mapa.json.length : 0;
note(`mapa público: ${mapa.status} puntos=${out.ids.mapaCount}`);

const dest = path.join(__dirname, 'seed-demo-out.json');
fs.writeFileSync(dest, JSON.stringify(out, null, 2), 'utf8');

console.log('\n── Cuentas demo ─────────────────────────────');
console.log(`  Cafetalero:     demo.cafe@cranhua.test   / ${PASSWORD}`);
console.log(`  Dueño extra:    demo.dueno@cranhua.test  / ${PASSWORD}  (invitar por correo)`);
console.log(`  Tostador:       demo.tost@cranhua.test   / ${PASSWORD}  (Tueste Volcán)`);
console.log(`  Tostador 2:     demo.tost2@cranhua.test  / ${PASSWORD}  (Grano y Fuego)`);
console.log(`  Tostador 3:     demo.tost3@cranhua.test  / ${PASSWORD}  (Café del Cerro)`);
console.log(`  Cafetería:      demo.shop@cranhua.test   / ${PASSWORD}`);
console.log(`  Multirol:       demo.multi@cranhua.test  / ${PASSWORD}`);
if (out.ids.codigosDemo?.length || out.ids.codigosLote?.length) {
  console.log('\n── Códigos para Explorar ────────────────────');
  for (const preferido of CODIGOS_DEMO) {
    const ok = out.ids.codigosDemo?.includes(preferido.codigo);
    console.log(
      `  ${preferido.codigo}  ${preferido.etiqueta}${ok ? '' : '  (faltante)'}`,
    );
  }
  const extras = (out.ids.codigosLote || []).filter((c) => !CODIGOS_DEMO.some((d) => d.codigo === c));
  for (const codigo of extras) {
    console.log(`  ${codigo}`);
  }
}
console.log(`\nResumen guardado en ${dest}\n`);
