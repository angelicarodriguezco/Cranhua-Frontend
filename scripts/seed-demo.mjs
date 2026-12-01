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
 *   demo.cafe@cranhua.test     → cafetalero
 *   demo.tost@cranhua.test     → tostador
 *   demo.shop@cranhua.test     → cafetería
 *   demo.multi@cranhua.test    → multirol
 *
 * Si las cuentas ya existen, inicia sesión y completa lo que falte
 * (fincas/negocios/cafetería/cosechas/flujo de compra).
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
  const raw = execFileSync('curl.exe', args, { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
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
    key: 'tost',
    correo: 'demo.tost@cranhua.test',
    nombreCompleto: 'Carlos Rojas Demo',
    telefono: '88882222',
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

for (const c of COSECHAS_DEMO) {
  if (!c.fincaId) {
    note(`cosecha ${c.variedad}: omitida (sin finca)`);
    continue;
  }
  const creada = post(`${API}/api/cosechas`, cosechaPayload(c.fincaId, c));
  const id = creada.json?.id;
  note(
    `cosecha ${c.variedad}: ${creada.status} ${id || JSON.stringify(creada.json).slice(0, 200)}`,
  );
  if (!id) continue;
  out.ids.cosechas.push(id);
  if (c.publicar) {
    const pub = patch(`${API}/api/cosechas/${id}/estado`, { estado: 'PUBLICADA' });
    note(`  publicar ${c.variedad}: ${pub.status}`);
    if (pub.status === 200) out.ids.cosechasPublicadas.push(id);
  }
}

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

out.ids.solicitudes = [];
out.ids.lotes = [];
out.ids.tuestes = [];

const cosechasParaSolicitar = out.ids.cosechasPublicadas.slice(0, 2);
for (const cosechaId of cosechasParaSolicitar) {
  const sol = post(`${API}/api/solicitudes`, { cosechaId, cantidadKg: 60 });
  const solId = sol.json?.id;
  note(
    `solicitud cosecha ${cosechaId}: ${sol.status} ${solId || JSON.stringify(sol.json).slice(0, 180)}`,
  );
  if (solId) out.ids.solicitudes.push(solId);
}

// Aprobar como cafetalero
login('demo.cafe@cranhua.test');
for (const solId of out.ids.solicitudes) {
  const apr = patch(`${API}/api/solicitudes/${solId}`, { estado: 'APROBADA' });
  const loteId = apr.json?.loteId || apr.json?.lote?.id;
  note(`aprobar ${solId}: ${apr.status} lote=${loteId || '—'}`);
  if (loteId) out.ids.lotes.push(loteId);
}

// Si el aprobar no devolvió loteId, listar lotes del tostador
login('demo.tost@cranhua.test');
const lotesResp = get(`${API}/api/lotes`);
const lotes = Array.isArray(lotesResp.json?.lotes)
  ? lotesResp.json.lotes
  : Array.isArray(lotesResp.json)
    ? lotesResp.json
    : [];
if (!out.ids.lotes.length && lotes.length) {
  out.ids.lotes = lotes.map((l) => l.id).filter(Boolean);
}
note(`lotes del tostador: ${out.ids.lotes.length}`);

for (const loteId of out.ids.lotes.slice(0, 2)) {
  const codigo = post(`${API}/api/lotes/${loteId}/codigo`, {});
  note(`código lote ${loteId}: ${codigo.status}`);

  const tueste = post(`${API}/api/tuestes`, {
    loteId,
    nivel: 'MEDIO',
    pesoVerdeKg: 25,
    pesoTostadoKg: 21,
    fechaTueste: '2026-11-20',
    notas: 'Perfil balanceado para espresso y filtro',
  });
  const tuesteId = tueste.json?.id;
  note(
    `tueste lote ${loteId}: ${tueste.status} ${tuesteId || JSON.stringify(tueste.json).slice(0, 180)}`,
  );
  if (tuesteId) out.ids.tuestes.push(tuesteId);
}

// Una solicitud pendiente extra (sin aprobar) para el dashboard del cafetalero
if (out.ids.cosechasPublicadas[2] || out.ids.cosechasPublicadas[0]) {
  const cosechaPendiente = out.ids.cosechasPublicadas[2] || out.ids.cosechasPublicadas[0];
  const pend = post(`${API}/api/solicitudes`, { cosechaId: cosechaPendiente, cantidadKg: 30 });
  note(`solicitud pendiente: ${pend.status} ${pend.json?.id || ''}`);
  if (pend.json?.id) out.ids.solicitudPendiente = pend.json.id;
}

// ─── Cafetería: negocio + menú + pedido ──────────────────────────────────────
login('demo.shop@cranhua.test');

let cafeteria = get(`${API}/api/cafeterias/actual`);
if (cafeteria.status === 404 || !cafeteria.json?.id) {
  const creada = post(`${API}/api/cafeterias`, {
    nombre: 'Café Bruma Demo',
    nombreContacto: 'Ana Solís Demo',
    telefono: '88883333',
    correo: 'demo.shop@cranhua.test',
    descripcion: 'Cafetería de especialidad en Escazú, enfocada en origen costarricense.',
    horario: 'Lun–Sáb 7:00–18:00',
    ubicacion: { lat: 9.918, lng: -84.14 },
    canton: 'Escazú',
    provincia: 'San José',
    estilos: ['CLARO', 'MEDIO'],
    volumenMensual: 'DE_25_A_50',
    portadaUrl: null,
  });
  cafeteria = creada;
  note(
    `cafetería: ${creada.status} ${creada.json?.id || JSON.stringify(creada.json).slice(0, 180)}`,
  );
} else {
  note(`cafetería: ya existía (${cafeteria.json.id})`);
}
out.ids.cafeteria = cafeteria.json?.id;

if (out.ids.cafeteria) {
  const itemsMenu = [
    { nombre: 'Espresso Bruma', categoria: 'CAFE', codigoTrazabilidad: null, precio: 1800 },
    { nombre: 'V60 Geisha Mirador', categoria: 'CAFE', codigoTrazabilidad: null, precio: 3500 },
    {
      nombre: 'Queque de banano',
      categoria: 'OTRA_COMIDA',
      codigoTrazabilidad: null,
      precio: 2200,
    },
  ];
  out.ids.menu = [];
  for (const item of itemsMenu) {
    const r = post(`${API}/api/cafeterias/${out.ids.cafeteria}/menu`, item);
    note(`menú "${item.nombre}": ${r.status}`);
    if (r.json?.id) out.ids.menu.push(r.json.id);
  }
}

if (out.ids.tuestes[0]) {
  const pedido = post(`${API}/api/pedidos`, {
    tuesteId: out.ids.tuestes[0],
    cantidadKg: 5,
  });
  out.ids.pedido = pedido.json?.id;
  note(`pedido: ${pedido.status} ${out.ids.pedido || JSON.stringify(pedido.json).slice(0, 180)}`);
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
console.log(`  Cafetalero:  demo.cafe@cranhua.test  / ${PASSWORD}`);
console.log(`  Tostador:    demo.tost@cranhua.test  / ${PASSWORD}`);
console.log(`  Cafetería:   demo.shop@cranhua.test  / ${PASSWORD}`);
console.log(`  Multirol:    demo.multi@cranhua.test / ${PASSWORD}`);
console.log(`\nResumen guardado en ${dest}\n`);
