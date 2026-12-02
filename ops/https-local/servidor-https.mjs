#!/usr/bin/env node
/**
 * HTTPS en la red local para probar la PWA en un celular real.
 *
 * Por qué hace falta: fuera de «localhost», el navegador solo concede el GPS
 * y el service worker (abrir sin señal) a páginas servidas por HTTPS con un
 * certificado de confianza. Abrir http://192.168.x.x:3000 en el celular
 * muestra la aplicación, pero sin ubicación y sin modo sin conexión.
 *
 * Qué hace:
 *  1. Crea, una sola vez, una autoridad certificadora (CA) propia de
 *     desarrollo, restringida con «name constraints» a direcciones privadas y a
 *     localhost: aunque su llave se filtrara, no serviría para suplantar ningún
 *     sitio de internet.
 *  2. Emite un certificado para las IP de este equipo en la red local.
 *  3. Atiende HTTPS en el puerto 3443 y reenvía todo a la PWA (puerto 3000),
 *     que a su vez reenvía /api/v1 a la API: un solo origen y un solo
 *     certificado.
 *  4. Sirve el certificado de la CA por HTTP en el puerto 3080 para
 *     instalarlo en el celular.
 *
 * Solo usa módulos de Node y el ejecutable `openssl` (incluido en Git para
 * Windows, macOS y Linux).
 *
 * Uso:
 *   node ops/https-local/servidor-https.mjs [--puerto=3443] [--destino=http://127.0.0.1:3000] [--puerto-ca=3080]
 *
 * No es para producción: allí el certificado lo emite Let's Encrypt
 * (docs/07, sección 1).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIRECTORIO = path.join(path.dirname(fileURLToPath(import.meta.url)), 'certificados');
const CA_LLAVE = path.join(DIRECTORIO, 'ca.key');
const CA_CERT = path.join(DIRECTORIO, 'colmenapp-ca.crt');
const LLAVE = path.join(DIRECTORIO, 'servidor.key');
const CERT = path.join(DIRECTORIO, 'servidor.crt');
const IPS_CERT = path.join(DIRECTORIO, 'servidor.ips.json');

function argumento(nombre, porOmision) {
  const prefijo = `--${nombre}=`;
  return process.argv.find((a) => a.startsWith(prefijo))?.slice(prefijo.length) ?? porOmision;
}

const PUERTO = Number(argumento('puerto', '3443'));
const PUERTO_CA = Number(argumento('puerto-ca', '3080'));
const DESTINO = new URL(argumento('destino', 'http://127.0.0.1:3000'));

// ─── OpenSSL ─────────────────────────────────────────────────────────────────

function buscarOpenssl() {
  const candidatos = [
    process.env.OPENSSL ?? 'openssl',
    'C:\\Program Files\\Git\\usr\\bin\\openssl.exe',
    'C:\\Program Files\\Git\\mingw64\\bin\\openssl.exe',
  ];
  for (const c of candidatos) {
    const r = spawnSync(c, ['version'], { encoding: 'utf8' });
    if (r.status === 0) return c;
  }
  console.error(
    'No se encontró openssl. Instale Git para Windows (lo incluye) o indique la ruta con ' +
      'la variable OPENSSL.',
  );
  process.exit(1);
}

const OPENSSL = buscarOpenssl();

function openssl(argumentos) {
  const r = spawnSync(OPENSSL, argumentos, { encoding: 'utf8' });
  if (r.status !== 0) {
    console.error(`openssl ${argumentos[0]} falló:\n${r.stderr}`);
    process.exit(1);
  }
}

// ─── Certificados ────────────────────────────────────────────────────────────

/** Adaptadores que no son el Wi-Fi ni el cable: el celular no los alcanza. */
const VIRTUAL = /vEthernet|Hyper-V|WSL|VirtualBox|VMware|Docker|Loopback|Bluetooth|Tailscale|ZeroTier/i;

/** IPv4 privadas de este equipo; primero las de Wi-Fi o cable. */
function ipsLocales() {
  const privada = (ip) =>
    /^10\./.test(ip) || /^192\.168\./.test(ip) || /^172\.(1[6-9]|2\d|3[01])\./.test(ip);
  const ips = [];
  for (const [nombre, interfaces] of Object.entries(os.networkInterfaces())) {
    for (const i of interfaces ?? []) {
      if (i.family === 'IPv4' && !i.internal && privada(i.address)) {
        ips.push({ ip: i.address, nombre });
      }
    }
  }
  return ips.sort((a, b) => Number(VIRTUAL.test(a.nombre)) - Number(VIRTUAL.test(b.nombre)));
}

function crearCa() {
  // pathlen:0 y name constraints: la CA solo puede firmar certificados finales
  // para redes privadas y localhost, nunca para un dominio de internet.
  openssl([
    'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256',
    '-keyout', CA_LLAVE, '-out', CA_CERT, '-days', '825',
    '-subj', '/O=ColmenApp Oro/CN=ColmenApp Oro - CA de desarrollo local',
    '-addext', 'basicConstraints=critical,CA:TRUE,pathlen:0',
    '-addext', 'keyUsage=critical,keyCertSign,cRLSign',
    '-addext',
    'nameConstraints=critical,' +
      'permitted;IP:10.0.0.0/255.0.0.0,' +
      'permitted;IP:172.16.0.0/255.240.0.0,' +
      'permitted;IP:192.168.0.0/255.255.0.0,' +
      'permitted;IP:127.0.0.0/255.0.0.0,' +
      'permitted;DNS:localhost',
  ]);
}

function crearCertificado(ips) {
  const solicitud = path.join(DIRECTORIO, 'servidor.csr');
  const extensiones = path.join(DIRECTORIO, 'servidor.ext');
  const nombres = ['DNS:localhost', 'IP:127.0.0.1', ...ips.map((i) => `IP:${i}`)].join(',');
  writeFileSync(
    extensiones,
    [
      'basicConstraints=critical,CA:FALSE',
      'keyUsage=critical,digitalSignature,keyEncipherment',
      'extendedKeyUsage=serverAuth',
      `subjectAltName=${nombres}`,
    ].join('\n'),
  );
  openssl([
    'req', '-newkey', 'rsa:2048', '-nodes', '-sha256',
    '-keyout', LLAVE, '-out', solicitud, '-subj', '/CN=ColmenApp Oro (red local)',
  ]);
  // 397 días: el máximo que aceptan los navegadores para un certificado de servidor.
  openssl([
    'x509', '-req', '-in', solicitud, '-CA', CA_CERT, '-CAkey', CA_LLAVE,
    '-CAcreateserial', '-out', CERT, '-days', '397', '-sha256', '-extfile', extensiones,
  ]);
  writeFileSync(IPS_CERT, JSON.stringify(ips));
}

function prepararCertificados(ips) {
  mkdirSync(DIRECTORIO, { recursive: true });
  let nuevaCa = false;
  if (!existsSync(CA_LLAVE) || !existsSync(CA_CERT)) {
    crearCa();
    nuevaCa = true;
  }
  const previas = existsSync(IPS_CERT) ? JSON.parse(readFileSync(IPS_CERT, 'utf8')) : [];
  const mismas = previas.length === ips.length && ips.every((ip) => previas.includes(ip));
  if (nuevaCa || !mismas || !existsSync(CERT) || !existsSync(LLAVE)) crearCertificado(ips);
  return nuevaCa;
}

// ─── Proxy ───────────────────────────────────────────────────────────────────

function cabecerasReenviadas(peticion) {
  const cabeceras = { ...peticion.headers };
  const anteriores = peticion.headers['x-forwarded-for'];
  cabeceras['x-forwarded-for'] = anteriores
    ? `${anteriores}, ${peticion.socket.remoteAddress}`
    : peticion.socket.remoteAddress;
  cabeceras['x-forwarded-proto'] = 'https';
  cabeceras['x-forwarded-host'] = peticion.headers.host ?? '';
  return cabeceras;
}

function reenviar(peticion, respuesta) {
  const salida = http.request(
    {
      hostname: DESTINO.hostname,
      port: DESTINO.port,
      method: peticion.method,
      path: peticion.url,
      headers: cabecerasReenviadas(peticion),
    },
    (r) => {
      respuesta.writeHead(r.statusCode ?? 502, r.headers);
      r.pipe(respuesta);
    },
  );
  salida.on('error', () => {
    if (!respuesta.headersSent) {
      respuesta.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    respuesta.end(
      `No se pudo contactar la PWA en ${DESTINO.origin}. ¿Está corriendo «next start»?`,
    );
  });
  peticion.pipe(salida);
}

/** WebSocket (recarga en caliente de `next dev`). */
function reenviarMejora(peticion, socket, cabeza) {
  const salida = http.request({
    hostname: DESTINO.hostname,
    port: DESTINO.port,
    method: peticion.method,
    path: peticion.url,
    headers: cabecerasReenviadas(peticion),
  });
  salida.on('upgrade', (r, socketDestino, cabezaDestino) => {
    const lineas = [`HTTP/1.1 ${String(r.statusCode)} ${r.statusMessage}`];
    for (const [clave, valor] of Object.entries(r.headers)) {
      for (const v of [valor].flat()) lineas.push(`${clave}: ${v}`);
    }
    socket.write(`${lineas.join('\r\n')}\r\n\r\n`);
    if (cabezaDestino.length) socket.write(cabezaDestino);
    if (cabeza.length) socketDestino.write(cabeza);
    socketDestino.pipe(socket).pipe(socketDestino);
  });
  salida.on('error', () => socket.destroy());
  socket.on('error', () => salida.destroy());
  salida.end();
}

// ─── Página para instalar la CA en el celular ────────────────────────────────

function paginaCa(urls) {
  const enlaces = urls.map((u) => `<li><a href="${u}">${u}</a></li>`).join('');
  return `<!doctype html><html lang="es"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Certificado de ColmenApp Oro</title>
<body style="font-family:system-ui,sans-serif;font-size:18px;max-width:640px;margin:24px auto;padding:0 16px;line-height:1.5">
<h1 style="font-size:1.4em">Probar ColmenApp Oro en este celular</h1>
<ol>
<li><a href="/colmenapp-ca.crt" style="font-weight:bold">Descargue el certificado</a>.</li>
<li>Android: Ajustes → Seguridad → Más ajustes → Cifrado y credenciales →
Instalar un certificado → <b>Certificado de CA</b> → elija <code>colmenapp-ca.crt</code>.
(El nombre del menú cambia según la marca; busque «certificado» en Ajustes.)</li>
<li>iPhone: abra el archivo, instálelo en Ajustes → Perfil descargado, y luego actívelo en
Ajustes → General → Información → Ajustes de confianza de certificados.</li>
<li>Abra en Chrome (o Safari): <ul>${enlaces}</ul></li>
</ol>
<p>Este certificado solo sirve para direcciones de la red local: no permite suplantar ningún
sitio de internet. Al terminar las pruebas puede quitarlo desde el mismo menú.</p>
</body></html>`;
}

// ─── Arranque ────────────────────────────────────────────────────────────────

const interfaces = ipsLocales();
const nuevaCa = prepararCertificados(interfaces.map((i) => i.ip));

const servidor = https.createServer(
  { key: readFileSync(LLAVE), cert: readFileSync(CERT), minVersion: 'TLSv1.2' },
  reenviar,
);
servidor.on('upgrade', reenviarMejora);

const urls = interfaces.map((i) => `https://${i.ip}:${String(PUERTO)}`);

const servidorCa = http.createServer((peticion, respuesta) => {
  if (peticion.url === '/colmenapp-ca.crt') {
    respuesta.writeHead(200, {
      'Content-Type': 'application/x-x509-ca-cert',
      'Content-Disposition': 'attachment; filename="colmenapp-ca.crt"',
    });
    respuesta.end(readFileSync(CA_CERT));
    return;
  }
  respuesta.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  respuesta.end(paginaCa(urls));
});

servidor.listen(PUERTO, '0.0.0.0', () => {
  servidorCa.listen(PUERTO_CA, '0.0.0.0', () => {
    console.log('\nColmenApp Oro — HTTPS en la red local\n');
    if (nuevaCa) console.log('  Se creó una CA de desarrollo nueva: instálela en el celular.\n');
    console.log(`  Reenvía a: ${DESTINO.origin} (la PWA compilada con «next start»)`);
    console.log(`  Certificado de la CA: ${CA_CERT}\n`);
    if (interfaces.length === 0) {
      console.log('  No se encontró una IP de red local. ¿Está conectado al Wi-Fi?');
    }
    const reales = interfaces.filter((i) => !VIRTUAL.test(i.nombre));
    const virtuales = interfaces.filter((i) => VIRTUAL.test(i.nombre));
    for (const i of reales.length ? reales : virtuales) {
      console.log(`  [${i.nombre}]`);
      console.log(`    1. En el celular, abra http://${i.ip}:${String(PUERTO_CA)} e instale el certificado.`);
      console.log(`    2. Luego abra https://${i.ip}:${String(PUERTO)}\n`);
    }
    if (reales.length && virtuales.length) {
      const otras = virtuales.map((i) => i.ip).join(', ');
      console.log(`  Otras direcciones (adaptadores virtuales; el celular no las alcanza): ${otras}\n`);
    }
    console.log('  El celular debe estar en la misma red Wi-Fi. Si Windows pregunta, permita a');
    console.log('  Node.js el acceso en «Redes privadas». Ctrl+C para detener.\n');
  });
});

for (const s of [servidor, servidorCa]) {
  s.on('error', (error) => {
    console.error(
      error.code === 'EADDRINUSE'
        ? `El puerto ${String(error.port)} está ocupado. Use --puerto=… o --puerto-ca=….`
        : error.message,
    );
    process.exit(1);
  });
}
