/**
 * Carga inicial de datos.
 *
 * Crea los dos apiarios que el cliente declaró tener registrados en Excel y
 * las colmenas correspondientes, además de un usuario por rol para poder
 * operar el sistema desde el primer arranque.
 *
 * Las contraseñas iniciales se generan al azar y se imprimen una sola vez en
 * la consola: codificarlas en el repositorio las convertiría en credenciales
 * públicas desde el primer día.
 *
 * Uso:
 *   pnpm --filter @colmenapp/api prisma:seed
 *   pnpm --filter @colmenapp/api prisma:seed -- --volumen=proyeccion
 *
 * La opción `--volumen=proyeccion` genera datos sintéticos equivalentes a dos
 * años de operación con 200 colmenas, para las pruebas de rendimiento del
 * plan de pruebas (sección 6).
 */
import { randomBytes, randomInt } from 'node:crypto';
import { hash } from 'argon2';
import {
  type EstadoCamaraCria,
  type NivelReservaMiel,
  type Postura,
  type Prisma,
  PrismaClient,
  type Temperamento,
} from '@prisma/client';

const prisma = new PrismaClient();

/** Parámetros de Argon2id según la guía de OWASP para contraseñas. */
const ARGON2 = { type: 2, memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

function contrasenaAleatoria(): string {
  return randomBytes(16).toString('base64url');
}

async function crearUsuarios(): Promise<{ registradorId: string }> {
  const credenciales: { usuario: string; contrasena: string }[] = [];

  const definiciones = [
    { usuario: 'admin', nombreCompleto: 'Apicultor Administrador', rol: 'ADMINISTRADOR' },
    { usuario: 'registrador', nombreCompleto: 'Apicultor Registrador', rol: 'REGISTRADOR' },
  ] as const;

  let registradorId = '';

  for (const def of definiciones) {
    const contrasena = contrasenaAleatoria();
    const usuario = await prisma.usuario.upsert({
      where: { usuario: def.usuario },
      update: {},
      create: {
        usuario: def.usuario,
        nombreCompleto: def.nombreCompleto,
        rol: def.rol,
        contrasenaHash: await hash(contrasena, ARGON2),
      },
      select: { id: true, rol: true },
    });

    credenciales.push({ usuario: def.usuario, contrasena });
    if (usuario.rol === 'REGISTRADOR') registradorId = usuario.id;
  }

  console.log('\n─── Credenciales iniciales ─────────────────────────────────');
  for (const c of credenciales) {
    console.log(`  ${c.usuario.padEnd(14)} ${c.contrasena}`);
  }
  console.log('───────────────────────────────────────────────────────────');
  console.log('  Cámbielas en el primer ingreso. No volverán a mostrarse.\n');

  return { registradorId };
}

async function crearApiarios(): Promise<string[]> {
  // Coordenadas aproximadas de la vereda Betania, La Argentina, Huila.
  const definiciones = [
    { nombre: 'Apiario El Jardín', vereda: 'Betania', latitud: 2.1986, longitud: -75.9797 },
    { nombre: 'Apiario Dos', vereda: 'Betania', latitud: 2.2041, longitud: -75.9731 },
  ];

  const ids: string[] = [];

  for (const def of definiciones) {
    const apiario = await prisma.apiario.upsert({
      where: { nombre: def.nombre },
      update: {},
      create: {
        nombre: def.nombre,
        vereda: def.vereda,
        latitud: def.latitud,
        longitud: def.longitud,
        notas: 'Apiario con información previa en Excel (carga inicial).',
      },
      select: { id: true },
    });
    ids.push(apiario.id);
  }

  return ids;
}

async function crearColmenas(apiarioIds: string[], porApiario: number): Promise<string[]> {
  const ids: string[] = [];

  for (const [indiceApiario, apiarioId] of apiarioIds.entries()) {
    for (let n = 1; n <= porApiario; n += 1) {
      const codigo = `BO-${String(indiceApiario + 1)}${String(n).padStart(3, '0')}`;
      const colmena = await prisma.colmena.upsert({
        where: { codigo },
        update: {},
        create: { codigo, apiarioId, estado: 'ACTIVA' },
        select: { id: true },
      });
      ids.push(colmena.id);
    }
  }

  return ids;
}

/** Datos sintéticos para las pruebas de rendimiento (RNF-16, RNF-18). */
async function generarHistorialSintetico(
  colmenaIds: string[],
  registradorId: string,
): Promise<void> {
  const estados: EstadoCamaraCria[] = ['BUENO', 'REGULAR', 'MALO', 'BLOQUEO'];
  const posturas: Postura[] = [
    'BUENA_POSTURA',
    'BLOQUEADA',
    'SIN_RESERVAS_MIEL',
    'CON_PAN_DE_ABEJA',
  ];
  const reservas: NivelReservaMiel[] = ['ABUNDANTE', 'SUFICIENTE', 'ESCASA', 'NULA'];
  const temperamentos: Temperamento[] = ['NOBLE', 'DEFENSIVO', 'ALTAMENTE_DEFENSIVO'];

  const elegir = <T>(opciones: T[]): T => opciones[randomInt(opciones.length)] as T;

  // El cliente visita cada apiario aproximadamente cada 20 días.
  const VISITAS_POR_ANIO = Math.floor(365 / 20);
  const ANIOS = 2;
  const lote: Prisma.RegistroCampoCreateManyInput[] = [];

  for (const colmenaId of colmenaIds) {
    for (let v = 0; v < VISITAS_POR_ANIO * ANIOS; v += 1) {
      const fecha = new Date(Date.now() - v * 20 * 86_400_000);
      lote.push({
        idCliente: crypto.randomUUID(),
        tipo: 'DIAGNOSTICO',
        colmenaId,
        registradoPorId: registradorId,
        fechaEvento: fecha,
        capturadoEn: fecha,
        estadoCamaraCria: elegir(estados),
        numeroCuadros: randomInt(4, 13),
        postura: elegir(posturas),
        reservasMiel: elegir(reservas),
        temperamento: elegir(temperamentos),
        latitud: 2.1986 + (randomInt(-50, 50) / 10_000),
        longitud: -75.9797 + (randomInt(-50, 50) / 10_000),
        ubicacionVerosimil: true,
      });
    }
  }

  // Inserción por tandas: un único createMany con decenas de miles de filas
  // consume memoria sin necesidad y dificulta ver el progreso.
  const TAMANO_TANDA = 1_000;
  for (let i = 0; i < lote.length; i += TAMANO_TANDA) {
    await prisma.registroCampo.createMany({
      data: lote.slice(i, i + TAMANO_TANDA),
      skipDuplicates: true,
    });
    console.log(`  ${Math.min(i + TAMANO_TANDA, lote.length)} / ${lote.length} registros`);
  }
}

async function principal(): Promise<void> {
  const proyeccion = process.argv.includes('--volumen=proyeccion');

  console.log('Cargando datos iniciales de ColmenApp Oro...');

  const { registradorId } = await crearUsuarios();
  const apiarioIds = await crearApiarios();
  const colmenaIds = await crearColmenas(apiarioIds, proyeccion ? 100 : 10);

  console.log(`  ${apiarioIds.length} apiarios`);
  console.log(`  ${colmenaIds.length} colmenas`);

  if (proyeccion) {
    console.log('Generando historial sintético de dos años...');
    await generarHistorialSintetico(colmenaIds, registradorId);
  }

  console.log('\nCarga inicial completada.');
}

principal()
  .catch((error: unknown) => {
    console.error('La carga inicial falló:', error);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
