import type {
  EstadoCamaraCria,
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
  readonly enmiendas: number;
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
