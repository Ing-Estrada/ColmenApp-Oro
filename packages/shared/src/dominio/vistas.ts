import type {
  EstadoCamaraCria,
  EstadoColmena,
  EstadoTarea,
  NivelReservaMiel,
  Postura,
  ProductoCosecha,
  Rol,
  Temperamento,
  TipoMiel,
  TipoRegistro,
  UnidadDosis,
} from './catalogos.js';
import type { CambioCampo } from './enmiendas.js';

/**
 * Forma de las respuestas de lectura de la API.
 *
 * Se declaran aquí, junto a los esquemas de entrada, para que la PWA y la API
 * compilen contra la misma definición (ADR-0005). Son solo tipos: la API es la
 * fuente de estos datos y la PWA no los valida, a diferencia de los registros
 * de campo, que sí se validan en ambos extremos.
 *
 * Las fechas viajan como cadenas ISO 8601 y los decimales como números.
 */

export interface UsuarioSesion {
  readonly id: string;
  readonly usuario: string;
  readonly nombreCompleto: string;
  readonly rol: Rol;
  /** Aceptó la versión vigente de la autorización de datos personales (Ley 1581). */
  readonly autorizacionDatosVigente: boolean;
}

export interface ApiarioVista {
  readonly id: string;
  readonly nombre: string;
  readonly vereda: string | null;
  readonly municipio: string;
  readonly latitud: number | null;
  readonly longitud: number | null;
}

export interface ColmenaVista {
  readonly id: string;
  readonly codigo: string;
  readonly apiarioId: string;
  readonly apiarioNombre: string;
  readonly estado: string;
  /** Fecha del registro más reciente en el servidor, de cualquier dispositivo. */
  readonly ultimoRegistro: string | null;
}

export interface TareaVista {
  readonly id: string;
  readonly descripcion: string;
  readonly fechaObjetivo: string;
  readonly estado: EstadoTarea;
  readonly apiarioId: string | null;
  readonly apiarioNombre: string | null;
  readonly colmenaId: string | null;
  readonly colmenaCodigo: string | null;
  readonly creadaPor: string;
  readonly completadaEn: string | null;
}

/** Lo que el dispositivo descarga para poder registrar sin conexión. */
export interface CatalogoCampo {
  readonly generadoEn: string;
  readonly apiarios: ApiarioVista[];
  readonly colmenas: ColmenaVista[];
  readonly tareas: TareaVista[];
}

/** Una enmienda aplicada a un registro (RF-07), para la línea de tiempo y el panel. */
export interface CorreccionVista {
  readonly id: string;
  /** Identificador que le dio el dispositivo; la PWA lo usa para no mostrarla dos veces. */
  readonly idCliente: string;
  readonly motivo: string;
  readonly autor: string;
  readonly creadoEn: string;
  readonly cambios: CambioCampo[];
}

/**
 * Registro de campo con sus valores VIGENTES: si tuvo enmiendas, los campos
 * ya las reflejan y `correcciones` dice qué cambió, cuándo y por qué. El
 * original sigue intacto en la base de datos.
 */
export interface RegistroVista {
  readonly id: string;
  readonly idCliente: string;
  readonly tipo: TipoRegistro;
  readonly fechaEvento: string;
  readonly creadoEn: string;
  readonly colmenaId: string;
  readonly colmenaCodigo: string;
  readonly apiarioId: string;
  readonly apiarioNombre: string;
  readonly registradoPor: string;
  readonly registradoPorId: string;
  readonly acompanante: string | null;
  readonly enmiendas: number;
  readonly correcciones: CorreccionVista[];
  readonly latitud: number | null;
  readonly longitud: number | null;
  readonly ubicacionVerosimil: boolean | null;
  readonly notas: string | null;
  // Diagnóstico
  readonly estadoCamaraCria: EstadoCamaraCria | null;
  readonly numeroCuadros: number | null;
  readonly postura: Postura | null;
  readonly reservasMiel: NivelReservaMiel | null;
  readonly temperamento: Temperamento | null;
  readonly faltantes: string[];
  // Cosecha
  readonly producto: ProductoCosecha | null;
  readonly cantidadKg: number | null;
  readonly tipoMiel: TipoMiel | null;
  // Sanidad
  readonly productoAplicado: string | null;
  readonly motivo: string | null;
  readonly dosis: number | null;
  readonly unidadDosis: UnidadDosis | null;
  readonly diasRetiro: number | null;
}

export interface Pagina<T> {
  readonly total: number;
  readonly pagina: number;
  readonly porPagina: number;
  readonly elementos: T[];
}

export interface AsientoAuditoriaVista {
  readonly id: string;
  readonly creadoEn: string;
  readonly accion: string;
  readonly entidad: string;
  readonly entidadId: string | null;
  readonly actor: string | null;
  readonly direccionIp: string | null;
  readonly detalle: unknown;
}

// ─── Administración (RF-14, RF-15) ───────────────────────────────────────────

export interface ApiarioAdminVista extends ApiarioVista {
  readonly departamento: string;
  readonly altitudMetros: number | null;
  readonly notas: string | null;
  readonly activo: boolean;
  /** Colmenas en el apiario, sin contar las perdidas ni las trasladadas. */
  readonly colmenasEnUso: number;
  readonly colmenasTotal: number;
}

export interface ColmenaAdminVista {
  readonly id: string;
  readonly codigo: string;
  readonly apiarioId: string;
  readonly apiarioNombre: string;
  readonly estado: EstadoColmena;
  readonly instaladaEn: string | null;
  readonly origen: string | null;
  readonly notas: string | null;
  readonly latitud: number | null;
  readonly longitud: number | null;
  readonly registros: number;
  readonly ultimoRegistro: string | null;
}

export interface UsuarioAdminVista {
  readonly id: string;
  readonly usuario: string;
  readonly nombreCompleto: string;
  readonly rol: Rol;
  readonly telefono: string | null;
  readonly activo: boolean;
  readonly ultimoAccesoEn: string | null;
  readonly creadoEn: string;
}

/** Se muestra una sola vez al administrador; el servidor solo guarda el hash. */
export interface ContrasenaTemporalVista {
  readonly usuario: string;
  readonly contrasenaTemporal: string;
}

export interface FilaImportacionVista {
  /** Número de fila en la hoja de Excel, para que el administrador la ubique. */
  readonly fila: number;
  readonly apiario: string;
  readonly codigo: string;
  readonly estado: EstadoColmena | null;
  readonly instaladaEn: string | null;
  readonly origen: string | null;
  readonly notas: string | null;
  readonly errores: string[];
}

export interface ResultadoImportacionVista {
  readonly nombreArchivo: string;
  readonly hoja: string;
  readonly filas: FilaImportacionVista[];
  readonly validas: number;
  readonly conErrores: number;
  /** Apiarios del archivo que no existen y se crearán al confirmar. */
  readonly apiariosNuevos: string[];
  readonly confirmado: boolean;
  readonly colmenasCreadas: number;
}

// ─── Reportes (RF-12) ────────────────────────────────────────────────────────

export interface ProductividadColmenaVista {
  readonly posicion: number;
  readonly colmenaId: string;
  readonly codigo: string;
  readonly apiarioNombre: string;
  readonly estado: EstadoColmena;
  readonly totalKg: number;
  readonly cosechas: number;
  readonly promedioKg: number;
  readonly ultimaCosecha: string;
  /** Último diagnóstico: el temperamento pesa al elegir castas para cría de reinas. */
  readonly temperamento: Temperamento | null;
  readonly estadoCamaraCria: EstadoCamaraCria | null;
}

export interface ReporteProductividadVista {
  readonly producto: ProductoCosecha;
  readonly desde: string | null;
  readonly hasta: string | null;
  readonly totalKg: number;
  readonly colmenasConCosecha: number;
  readonly colmenas: ProductividadColmenaVista[];
}

// ─── Necesidades por apiario (objetivo 1 del cliente) ───────────────────────

/** Una necesidad y las colmenas que la tienen, según su último diagnóstico. */
export interface NecesidadVista {
  readonly necesidad: string;
  /** `faltante`: lo anotó el registrador; `alimentacion`: reservas escasas o nulas. */
  readonly origen: 'faltante' | 'alimentacion';
  readonly colmenas: string[];
}

export interface NecesidadesApiarioVista {
  readonly apiarioId: string;
  readonly apiarioNombre: string;
  readonly colmenasActivas: number;
  readonly colmenasConDiagnostico: number;
  /** Fecha del diagnóstico más antiguo que se usó, para saber qué tan viejo es el dato. */
  readonly diagnosticoMasAntiguo: string | null;
  readonly necesidades: NecesidadVista[];
}

export interface ReporteNecesidadesVista {
  readonly generadoEn: string;
  readonly apiarios: NecesidadesApiarioVista[];
}
