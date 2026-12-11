import { z } from 'zod';
import {
  ETIQUETAS,
  type EstadoCamaraCria,
  type NivelReservaMiel,
  type Postura,
  type ProductoCosecha,
  type Temperamento,
  type TipoMiel,
  type TipoRegistro,
  type UnidadDosis,
} from './catalogos.js';
import {
  type RegistroCampo,
  camposCosecha,
  camposDiagnostico,
  camposSanidad,
  esquemaIdCliente,
} from './registros.js';

/**
 * RF-07 · Enmienda de un registro.
 *
 * Ningún rol puede modificar una visita previa (tabla 3 del formulario). Un
 * error se corrige con una enmienda: un asiento nuevo que dice qué datos
 * cambian, a qué valor y por qué. El original permanece intacto y los
 * reportes muestran el valor vigente junto con la señal de que fue corregido.
 *
 * Qué se puede corregir: las observaciones de la colmena (los campos propios
 * del tipo y las notas). No se corrigen el tipo, la colmena ni la fecha,
 * porque de ellos dependen los filtros y los informes por periodo; un
 * registro hecho en la colmena equivocada se resuelve con un registro nuevo
 * en la correcta y una nota en el equivocado.
 */

export const esquemaEnmienda = z.object({
  idCliente: esquemaIdCliente,
  /**
   * `idCliente` del registro que se corrige. Se usa este y no el id del
   * servidor porque existe desde que el registro se guardó en el
   * dispositivo: una corrección puede hacerse sin señal, antes de que el
   * original haya llegado al servidor.
   */
  idClienteOriginal: esquemaIdCliente,
  motivo: z
    .string()
    .trim()
    .min(3, 'Indique el motivo de la corrección')
    .max(500, 'El motivo no puede superar 500 caracteres'),
  capturadoEn: z.string().datetime({ offset: true }),
  /** Solo los campos que cambian; se validan contra el tipo del original. */
  correcciones: z
    .record(z.unknown())
    .refine((c) => Object.keys(c).length > 0, 'Indique al menos un dato corregido'),
});

export type Enmienda = z.infer<typeof esquemaEnmienda>;

// ─── Valores vigentes de un registro ─────────────────────────────────────────

/**
 * Observaciones de un registro, con los opcionales normalizados a `null` (o a
 * lista vacía): así un valor ausente y un valor borrado por una corrección se
 * representan igual en el dispositivo y en el servidor.
 */
export interface ValoresDiagnostico {
  readonly tipo: 'DIAGNOSTICO';
  readonly estadoCamaraCria: EstadoCamaraCria;
  readonly numeroCuadros: number;
  readonly postura: Postura;
  readonly reservasMiel: NivelReservaMiel;
  readonly temperamento: Temperamento;
  readonly faltantes: readonly string[];
  readonly notas: string | null;
}

export interface ValoresCosecha {
  readonly tipo: 'COSECHA';
  readonly producto: ProductoCosecha;
  readonly cantidadKg: number;
  readonly tipoMiel: TipoMiel | null;
  readonly notas: string | null;
}

export interface ValoresSanidad {
  readonly tipo: 'SANIDAD';
  readonly productoAplicado: string;
  readonly motivo: string;
  readonly dosis: number;
  readonly unidadDosis: UnidadDosis;
  readonly diasRetiro: number | null;
  readonly notas: string | null;
}

export type ValoresRegistro = ValoresDiagnostico | ValoresCosecha | ValoresSanidad;

/** Campos corregibles de cada tipo, en el orden en que se muestran. */
export const CAMPOS_CORREGIBLES = {
  DIAGNOSTICO: [
    'estadoCamaraCria',
    'numeroCuadros',
    'postura',
    'reservasMiel',
    'temperamento',
    'faltantes',
    'notas',
  ],
  COSECHA: ['producto', 'cantidadKg', 'tipoMiel', 'notas'],
  SANIDAD: ['productoAplicado', 'motivo', 'dosis', 'unidadDosis', 'diasRetiro', 'notas'],
} as const satisfies Record<TipoRegistro, readonly string[]>;

/** Nombre de cada campo tal como lo ve el apicultor. */
export const ETIQUETAS_CAMPO: Record<string, string> = {
  estadoCamaraCria: 'Estado de la cámara de cría',
  numeroCuadros: 'Número de cuadros',
  postura: 'Postura',
  reservasMiel: 'Reservas de miel',
  temperamento: 'Temperamento',
  faltantes: 'Faltantes',
  notas: 'Notas',
  producto: 'Producto cosechado',
  cantidadKg: 'Cantidad (kg)',
  tipoMiel: 'Tipo de miel',
  productoAplicado: 'Producto aplicado',
  motivo: 'Enfermedad o motivo',
  dosis: 'Dosis',
  unidadDosis: 'Unidad de la dosis',
  diasRetiro: 'Días de retiro',
};

/** Extrae las observaciones de un registro capturado en el dispositivo. */
export function valoresDeRegistro(r: RegistroCampo): ValoresRegistro {
  switch (r.tipo) {
    case 'DIAGNOSTICO':
      return {
        tipo: 'DIAGNOSTICO',
        estadoCamaraCria: r.estadoCamaraCria,
        numeroCuadros: r.numeroCuadros,
        postura: r.postura,
        reservasMiel: r.reservasMiel,
        temperamento: r.temperamento,
        faltantes: r.faltantes ?? [],
        notas: r.notas ?? null,
      };
    case 'COSECHA':
      return {
        tipo: 'COSECHA',
        producto: r.producto,
        cantidadKg: r.cantidadKg,
        tipoMiel: r.tipoMiel ?? null,
        notas: r.notas ?? null,
      };
    case 'SANIDAD':
      return {
        tipo: 'SANIDAD',
        productoAplicado: r.productoAplicado,
        motivo: r.motivo,
        dosis: r.dosis,
        unidadDosis: r.unidadDosis,
        diasRetiro: r.diasRetiro ?? null,
        notas: r.notas ?? null,
      };
  }
}

// ─── Validación de una corrección ────────────────────────────────────────────

/**
 * Esquema de las correcciones por tipo. Reutiliza los campos del registro
 * original, de modo que un valor corregido cumple exactamente la misma regla
 * que un valor capturado. Los opcionales admiten `null` para borrarlos.
 * `strict` rechaza cualquier campo que no sea una observación corregible.
 */
const esquemasCorrecciones = {
  DIAGNOSTICO: z
    .object({
      estadoCamaraCria: camposDiagnostico.estadoCamaraCria,
      numeroCuadros: camposDiagnostico.numeroCuadros,
      postura: camposDiagnostico.postura,
      reservasMiel: camposDiagnostico.reservasMiel,
      temperamento: camposDiagnostico.temperamento,
      faltantes: camposDiagnostico.faltantes.unwrap(),
      notas: camposDiagnostico.notas.unwrap().nullable(),
    })
    .partial()
    .strict(),
  COSECHA: z
    .object({
      producto: camposCosecha.producto,
      cantidadKg: camposCosecha.cantidadKg,
      tipoMiel: camposCosecha.tipoMiel.unwrap().nullable(),
      notas: camposCosecha.notas.unwrap().nullable(),
    })
    .partial()
    .strict(),
  SANIDAD: z
    .object({
      productoAplicado: camposSanidad.productoAplicado,
      motivo: camposSanidad.motivo,
      dosis: camposSanidad.dosis,
      unidadDosis: camposSanidad.unidadDosis,
      diasRetiro: camposSanidad.diasRetiro.unwrap().nullable(),
      notas: camposSanidad.notas.unwrap().nullable(),
    })
    .partial()
    .strict(),
} as const;

export interface CambioCampo {
  readonly campo: string;
  readonly anterior: unknown;
  readonly nuevo: unknown;
}

export type ResultadoCorreccion =
  | {
      readonly valido: true;
      /** Solo los campos que de verdad cambian. */
      readonly correcciones: Record<string, unknown>;
      readonly valores: ValoresRegistro;
      readonly cambios: CambioCampo[];
    }
  | { readonly valido: false; readonly mensaje: string };

function iguales(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => v === b[i]);
  }
  return a === b;
}

/**
 * Valida una corrección contra los valores vigentes del registro y devuelve
 * el resultado de aplicarla. La usan la PWA, antes de guardar en el
 * dispositivo, y la API, antes de persistir: ninguna de las dos confía en la
 * otra.
 */
export function validarCorreccion(
  vigentes: ValoresRegistro,
  correcciones: Record<string, unknown>,
): ResultadoCorreccion {
  const analisis = esquemasCorrecciones[vigentes.tipo].safeParse(correcciones);
  if (!analisis.success) {
    const problema = analisis.error.issues[0];
    if (problema?.code === z.ZodIssueCode.unrecognized_keys) {
      return {
        valido: false,
        mensaje: `Estos datos no se pueden corregir: ${problema.keys.join(', ')}.`,
      };
    }
    const campo = String(problema?.path[0] ?? '');
    return {
      valido: false,
      mensaje: `${ETIQUETAS_CAMPO[campo] ?? 'Un dato'}: ${problema?.message ?? 'valor no válido'}.`,
    };
  }

  const limpias: Record<string, unknown> = {};
  const cambios: CambioCampo[] = [];
  const actuales = vigentes as unknown as Record<string, unknown>;
  for (const [campo, nuevo] of Object.entries(analisis.data)) {
    if (nuevo === undefined || iguales(actuales[campo], nuevo)) continue;
    limpias[campo] = nuevo;
    cambios.push({ campo, anterior: actuales[campo] ?? null, nuevo });
  }

  if (cambios.length === 0) {
    return { valido: false, mensaje: 'La corrección no cambia ningún dato del registro.' };
  }

  const valores = { ...vigentes, ...limpias } as ValoresRegistro;

  if (valores.tipo === 'COSECHA') {
    if (valores.producto === 'MIEL' && !valores.tipoMiel) {
      return { valido: false, mensaje: 'Indique el tipo de miel cosechada.' };
    }
    if (valores.producto !== 'MIEL' && valores.tipoMiel) {
      return {
        valido: false,
        mensaje: 'El tipo de miel solo aplica cuando el producto cosechado es miel.',
      };
    }
  }

  return { valido: true, correcciones: limpias, valores, cambios };
}

/**
 * Aplica en orden las correcciones ya aceptadas de un registro. Cada una se
 * validó al recibirse, así que aquí solo se combinan; se devuelven además los
 * cambios de cada una, con el valor anterior a ella, para la línea de tiempo.
 */
export function aplicarCorrecciones(
  originales: ValoresRegistro,
  enmiendas: readonly { readonly correcciones: unknown }[],
): { valores: ValoresRegistro; cambios: CambioCampo[][] } {
  let valores = originales;
  const cambios: CambioCampo[][] = [];
  for (const e of enmiendas) {
    const correcciones =
      e.correcciones && typeof e.correcciones === 'object'
        ? (e.correcciones as Record<string, unknown>)
        : {};
    const actuales = valores as unknown as Record<string, unknown>;
    const propios: CambioCampo[] = [];
    const permitidos: readonly string[] = CAMPOS_CORREGIBLES[valores.tipo];
    const aplicables: Record<string, unknown> = {};
    for (const [campo, nuevo] of Object.entries(correcciones)) {
      if (!permitidos.includes(campo)) continue;
      aplicables[campo] = nuevo;
      propios.push({ campo, anterior: actuales[campo] ?? null, nuevo });
    }
    valores = { ...valores, ...aplicables } as ValoresRegistro;
    cambios.push(propios);
  }
  return { valores, cambios };
}

// ─── Presentación ────────────────────────────────────────────────────────────

const numero = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 3 });

/** Valor de un campo en el español del apicultor: «Bueno», no `BUENO`. */
export function describirValor(campo: string, valor: unknown): string {
  if (valor === null || valor === undefined || valor === '') return 'sin dato';
  if (Array.isArray(valor)) return valor.length ? valor.join(', ') : 'ninguno';
  if (typeof valor === 'number') return numero.format(valor);
  if (typeof valor !== 'string') return String(valor);

  const catalogo: Record<string, Record<string, string>> = {
    estadoCamaraCria: ETIQUETAS.estadoCamaraCria,
    postura: ETIQUETAS.postura,
    reservasMiel: ETIQUETAS.nivelReservaMiel,
    temperamento: ETIQUETAS.temperamento,
    producto: ETIQUETAS.productoCosecha,
    tipoMiel: ETIQUETAS.tipoMiel,
    unidadDosis: ETIQUETAS.unidadDosis,
  };
  return catalogo[campo]?.[valor] ?? valor;
}

/** «Número de cuadros: 10 → 8», para la línea de tiempo y el panel. */
export function describirCambio(cambio: CambioCampo): string {
  return (
    `${ETIQUETAS_CAMPO[cambio.campo] ?? cambio.campo}: ` +
    `${describirValor(cambio.campo, cambio.anterior)} → ${describirValor(cambio.campo, cambio.nuevo)}`
  );
}

// ─── Ventana de corrección ───────────────────────────────────────────────────

/**
 * Cuándo se puede corregir un registro.
 *
 * La tabla 5 del formulario dice que el registrador NO debe poder «modificar
 * las acciones y observaciones que se anotaron de una visita previa». Por eso
 * la corrección vale solo durante la misma visita: el mismo día de calendario
 * en Colombia que la fecha del registro. Lo de una visita anterior queda como
 * se anotó; si cambió algo, se hace un registro nuevo.
 *
 * El día se cuenta en la hora de Colombia porque un registro de las 7 p. m.
 * en Bogotá ya es del día siguiente en UTC.
 */
export const VENTANA_CORRECCION = {
  zonaHoraria: 'America/Bogota',
  /**
   * Una corrección hecha sin señal puede llegar al servidor días después.
   * Pasado este plazo entre la captura y la recepción, el servidor la manda a
   * revisión: la fecha de captura la pone el teléfono y no se puede verificar.
   */
  diasMaximosParaRecibir: 7,
  /** Tolerancia al reloj del teléfono adelantado. */
  minutosRelojAdelantado: 10,
} as const;

const formatoDia = new Intl.DateTimeFormat('en-CA', {
  timeZone: VENTANA_CORRECCION.zonaHoraria,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Día de calendario en Colombia, como AAAA-MM-DD. */
export function diaEnColombia(fecha: Date | string): string {
  return formatoDia.format(typeof fecha === 'string' ? new Date(fecha) : fecha);
}

export type ResultadoVentanaCorreccion =
  { readonly permitida: true } | { readonly permitida: false; readonly mensaje: string };

export const MENSAJE_VISITA_PREVIA =
  'Lo anotado en una visita previa no se puede corregir. Si algo cambió, haga un registro nuevo.';

/**
 * Evalúa si una corrección cae dentro de la visita del registro original.
 *
 * - `fechaEventoOriginal`: fecha de la visita del registro que se corrige.
 * - `capturadaEn`: momento en que se hizo la corrección en el teléfono.
 * - `recibidaEn`: solo en el servidor, cuándo llegó; acota cuánto se puede
 *   confiar en la fecha que reporta el teléfono.
 */
export function evaluarVentanaCorreccion(entrada: {
  fechaEventoOriginal: Date | string;
  capturadaEn: Date | string;
  recibidaEn?: Date | undefined;
}): ResultadoVentanaCorreccion {
  const original = new Date(entrada.fechaEventoOriginal);
  const capturada = new Date(entrada.capturadaEn);

  if (diaEnColombia(capturada) !== diaEnColombia(original)) {
    return { permitida: false, mensaje: MENSAJE_VISITA_PREVIA };
  }

  if (entrada.recibidaEn) {
    const adelanto = capturada.getTime() - entrada.recibidaEn.getTime();
    if (adelanto > VENTANA_CORRECCION.minutosRelojAdelantado * 60_000) {
      return {
        permitida: false,
        mensaje: 'La hora del teléfono está adelantada. Ajuste la hora y corrija de nuevo.',
      };
    }
    const demora = entrada.recibidaEn.getTime() - capturada.getTime();
    if (demora > VENTANA_CORRECCION.diasMaximosParaRecibir * 86_400_000) {
      return {
        permitida: false,
        mensaje: `La corrección llegó más de ${String(VENTANA_CORRECCION.diasMaximosParaRecibir)} días después de hecha y no se puede verificar. Consulte al administrador.`,
      };
    }
  }

  return { permitida: true };
}
