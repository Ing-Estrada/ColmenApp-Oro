/**
 * Crea un usuario desde la consola del servidor (docs/07, paso 6 del
 * despliegue). Sirve para el primer administrador, cuando todavía no hay
 * nadie que pueda entrar al panel; los demás se crean desde el panel (RF-15).
 *
 * Uso:
 *   pnpm --filter @colmenapp/api usuario:crear -- \
 *     --usuario=admin --rol=ADMINISTRADOR --nombre="Nombre Apellido" [--telefono=3001234567]
 *
 * La contraseña se genera al azar y se imprime una sola vez: pasarla como
 * argumento la dejaría en el historial de la consola. Cámbiela desde
 * «Mi cuenta» tras el primer ingreso.
 */
import { PrismaClient } from '@prisma/client';
import { hash } from 'argon2';
import { esquemaCrearUsuario } from '@colmenapp/shared';
import { ARGON2 } from '../aplicacion/autenticacion/autenticacion.servicio';
import { contrasenaTemporal } from '../aplicacion/usuarios/usuarios.servicio';

function argumento(nombre: string): string | undefined {
  const prefijo = `--${nombre}=`;
  return process.argv.find((a) => a.startsWith(prefijo))?.slice(prefijo.length);
}

async function principal(): Promise<void> {
  const contrasena = contrasenaTemporal();
  const telefono = argumento('telefono');
  const datos = esquemaCrearUsuario.safeParse({
    usuario: argumento('usuario'),
    nombreCompleto: argumento('nombre'),
    rol: argumento('rol'),
    contrasena,
    ...(telefono ? { telefono } : {}),
  });

  if (!datos.success) {
    // Los mensajes por omisión de Zod están en inglés y nombran el campo
    // interno; aquí se nombra la opción que escribe el administrador.
    const opcion: Record<string, string> = { nombreCompleto: 'nombre' };
    for (const problema of datos.error.issues) {
      const campo = String(problema.path[0]);
      const mensaje =
        problema.code === 'invalid_type' && problema.received === 'undefined'
          ? 'falta este dato'
          : problema.code === 'invalid_enum_value'
            ? 'use REGISTRADOR o ADMINISTRADOR'
            : problema.message;
      console.error(`  --${opcion[campo] ?? campo}: ${mensaje}`);
    }
    console.error(
      '\nUso: usuario:crear -- --usuario=admin --rol=ADMINISTRADOR --nombre="Nombre Apellido"',
    );
    process.exitCode = 1;
    return;
  }

  const prisma = new PrismaClient();
  try {
    const existente = await prisma.usuario.findUnique({ where: { usuario: datos.data.usuario } });
    if (existente) {
      console.error(`Ya existe el usuario «${datos.data.usuario}». No se modificó nada.`);
      process.exitCode = 1;
      return;
    }

    const usuario = await prisma.usuario.create({
      data: {
        usuario: datos.data.usuario,
        nombreCompleto: datos.data.nombreCompleto,
        rol: datos.data.rol,
        telefono: datos.data.telefono ?? null,
        contrasenaHash: await hash(contrasena, ARGON2),
      },
    });
    await prisma.bitacoraAuditoria.create({
      data: {
        accion: 'CREACION',
        entidad: 'usuario',
        entidadId: usuario.id,
        detalle: { usuario: usuario.usuario, rol: usuario.rol, origen: 'consola' },
      },
    });

    console.log(`\nUsuario creado: ${usuario.usuario} (${usuario.rol})`);
    console.log(`Contraseña temporal: ${contrasena}`);
    console.log('Se muestra una sola vez. Cámbiela desde «Mi cuenta» tras el primer ingreso.\n');
  } finally {
    await prisma.$disconnect();
  }
}

void principal();
