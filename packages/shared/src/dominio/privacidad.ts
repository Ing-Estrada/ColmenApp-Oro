import { z } from 'zod';

/**
 * Autorización para el tratamiento de datos personales (Ley 1581 de 2012,
 * art. 9; Decreto 1377 de 2013, hoy compilado en el Decreto 1074 de 2015).
 *
 * El sistema guarda datos de las personas que lo usan: nombre, usuario,
 * teléfono opcional, la ubicación de los registros de campo y, en la
 * bitácora, la dirección IP y el dispositivo. La ley exige la autorización
 * previa, expresa e informada del titular y que se pueda probar después; por
 * eso se guarda la versión aceptada y el momento.
 *
 * El texto es un borrador para que la Asociación lo revise. Si cambia, se
 * sube `version` y todos vuelven a aceptar en su siguiente ingreso.
 */
export const AUTORIZACION_DATOS = {
  version: '2026-12-11',
  responsable: 'Asociación de Apicultores Botón de Oro',
  titulo: 'Autorización para el tratamiento de datos personales',
  parrafos: [
    'La Asociación de Apicultores Botón de Oro es la responsable de los datos que se guardan en ColmenApp Oro.',
    'Se guardan su nombre, su usuario, su teléfono si lo dio, la ubicación de los registros que hace en campo y, para la seguridad del sistema, la dirección y el dispositivo desde los que entra.',
    'Estos datos se usan solo para operar ColmenApp Oro: saber quién hizo cada registro, programar actividades y llevar la trazabilidad de las colmenas. No se venden ni se comparten con terceros.',
    'Usted tiene derecho a conocer, actualizar y rectificar sus datos, a pedir que se supriman cuando no haya un deber legal de conservarlos y a revocar esta autorización. Para ejercerlos, hable con el administrador de la Asociación.',
  ],
} as const;

export const esquemaAceptarAutorizacion = z.object({
  version: z.literal(AUTORIZACION_DATOS.version, {
    errorMap: () => ({ message: 'La autorización cambió. Vuelva a leerla.' }),
  }),
});

export type AceptarAutorizacion = z.infer<typeof esquemaAceptarAutorizacion>;

/** ¿La versión aceptada por el usuario es la vigente? */
export function autorizacionVigente(versionAceptada: string | null | undefined): boolean {
  return versionAceptada === AUTORIZACION_DATOS.version;
}
