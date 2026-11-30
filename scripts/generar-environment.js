const fs = require('fs');
const path = require('path');

const raiz = path.join(__dirname, '..');
const archivoEnv = path.join(raiz, '.env');
const produccion = process.argv.includes('--produccion');

const variables = {
  GOOGLE_MAPS_API_KEY: '',
  GOOGLE_CLIENT_ID: '',
  API_URL: '',
};

if (fs.existsSync(archivoEnv)) {
  for (const linea of fs.readFileSync(archivoEnv, 'utf8').split(/\r?\n/)) {
    if (!linea.trim() || linea.trim().startsWith('#')) {
      continue;
    }
    const [clave, ...valor] = linea.split('=');
    const nombre = clave.trim();
    if (nombre in variables) {
      variables[nombre] = valor.join('=').trim();
    }
  }
}

for (const nombre of Object.keys(variables)) {
  if (process.env[nombre]) {
    variables[nombre] = process.env[nombre].trim();
  }
}

if (produccion) {
  const errores = [];
  if (!variables.API_URL) {
    errores.push('Falta API_URL.');
  } else if (!variables.API_URL.startsWith('https://')) {
    errores.push('API_URL tiene que usar https:// en producción.');
  } else if (/localhost|127\.0\.0\.1/.test(variables.API_URL)) {
    errores.push('API_URL no puede apuntar a localhost en producción.');
  }
  for (const nombre of ['GOOGLE_MAPS_API_KEY', 'GOOGLE_CLIENT_ID']) {
    if (!variables[nombre] || variables[nombre] === 'pending') {
      errores.push(`Falta ${nombre}.`);
    }
  }
  if (errores.length) {
    console.error('No se puede generar el environment de producción:');
    errores.forEach((error) => console.error(`  - ${error}`));
    process.exit(1);
  }
} else if (!variables.API_URL) {
  variables.API_URL = 'http://localhost:8080';
}

variables.API_URL = variables.API_URL.replace(/\/+$/, '');

const contenido = `export const environment = {
  production: ${produccion},
  googleMapsApiKey: ${JSON.stringify(variables.GOOGLE_MAPS_API_KEY)},
  googleClientId: ${JSON.stringify(variables.GOOGLE_CLIENT_ID)},
  apiUrl: ${JSON.stringify(variables.API_URL)},
};
`;

const carpeta = path.join(raiz, 'src/environments');
fs.mkdirSync(carpeta, { recursive: true });
fs.writeFileSync(path.join(carpeta, 'environment.ts'), contenido);
console.log(`environment.ts generado (${produccion ? 'producción' : 'desarrollo'}).`);
