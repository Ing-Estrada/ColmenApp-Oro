'use client';

import {
  ETIQUETAS,
  type RegistroCampo,
  type TipoRegistro,
  esquemaRegistroCampo,
} from '@colmenapp/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  type ComponentType,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { obtenerTokenAcceso } from '@/lib/api';
import { mostrarAviso } from '@/lib/avisos';
import { type ColmenaLocal, bdLocal } from '@/lib/bd-local';
import {
  type EstadoBorrador,
  NOMBRE_TAREA,
  RUTA_TAREA,
  restaurarBorrador,
  tieneDatos,
} from '@/lib/borradores';
import { sincronizar } from '@/lib/cola-sincronizacion';
import { formatearFechaHoraCorta, formatearNumero } from '@/lib/formato';
import { type EstadoUbicacion, useUbicacion } from '@/lib/gps';
import { VIBRACION, vibrar } from '@/lib/hapticos';
import { anotarDireccion, guardarDesplazamiento } from '@/lib/navegacion';
import { CampoAcompanante, recordarAcompanante } from './campos';
import { EnlaceCampo } from './enlace-campo';
import { Esqueleto } from './esqueleto';
import { Aviso, EstadoError, IndicadorEstado } from './estado';
import { HojaInferior } from './hoja-inferior';
import { IconoCheck, IconoColmena, IconoFlecha, IconoUbicacion, TAMANO_ICONO } from './iconos';
import { MarcoCampo } from './marco-campo';
import type { Miga } from './migas';
import { Protegida } from './protegida';

/** Nombre de cada campo tal como lo ve el apicultor (guía, sección 8). */
const NOMBRE_CAMPO: Record<string, string> = {
  estadoCamaraCria: 'Estado de la cámara de cría',
  numeroCuadros: 'Número de cuadros',
  postura: 'Postura',
  reservasMiel: 'Reservas de miel',
  temperamento: 'Temperamento',
  faltantes: 'Faltantes',
  notas: 'Notas',
  producto: 'Producto cosechado',
  cantidadKg: 'Cantidad',
  tipoMiel: 'Tipo de miel',
  productoAplicado: 'Producto aplicado',
  motivo: 'Motivo',
  dosis: 'Dosis',
  unidadDosis: 'Unidad de la dosis',
  diasRetiro: 'Días de retiro',
  fechaEvento: 'Fecha',
  coordenadas: 'Ubicación',
};

/** Mensajes de validación con el nombre del campo, listos para mostrar. */
export function problemasDeValidacion(
  issues: readonly { path: (string | number)[]; message: string }[],
): string {
  return issues
    .map((i) => `${NOMBRE_CAMPO[String(i.path[0] ?? '')] ?? 'Un dato'}: ${i.message}`)
    .join(' · ');
}

/** Migas de un registro: Apiarios › Apiario › Colmena › tarea. */
export function migasRegistro(colmena: ColmenaLocal, tarea: string): Miga[] {
  return [
    { etiqueta: 'Apiarios', href: '/' },
    { etiqueta: colmena.apiarioNombre, href: `/apiario?id=${colmena.apiarioId}` },
    { etiqueta: colmena.codigo, href: `/colmena?id=${colmena.id}` },
    { etiqueta: tarea },
  ];
}

/**
 * Enlace a la misma página con otra colmena. Cambia la URL con
 * `history.pushState`, que Next.js integra con `useSearchParams` sin pedir
 * nada al servidor: pasar a la siguiente colmena funciona sin señal.
 */
export function EnlaceOtraColmena({
  colmenaId,
  className,
  children,
}: {
  colmenaId: string;
  className: string;
  children: ReactNode;
}) {
  const ruta = usePathname();
  const destino = `${ruta}?colmena=${colmenaId}`;
  return (
    <a
      href={destino}
      className={className}
      onClick={(evento) => {
        if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.button !== 0) return;
        evento.preventDefault();
        anotarDireccion('adelante');
        window.history.pushState(null, '', destino);
        window.scrollTo({ top: 0 });
      }}
    >
      {children}
    </a>
  );
}

export function EstadoGps({ ubicacion }: { ubicacion: EstadoUbicacion }) {
  let texto: string;
  let clase = 'estado estado--pendiente';
  switch (ubicacion.estado) {
    case 'buscando':
      texto = 'Buscando ubicación… puede seguir registrando.';
      break;
    case 'lista':
      texto = `Ubicación lista (± ${formatearNumero(ubicacion.coordenadas.precisionMetros ?? 0)} m)`;
      clase = 'estado estado--sincronizado';
      break;
    case 'imprecisa':
      texto = `Ubicación aproximada (± ${formatearNumero(
        Math.round(ubicacion.coordenadas.precisionMetros ?? 0),
      )} m). Se guardará así.`;
      break;
    case 'no-disponible':
      texto = `${ubicacion.motivo} El registro se guarda sin coordenadas.`;
      break;
  }
  return (
    <p className={clase} role="status">
      <IconoUbicacion tamano={TAMANO_ICONO.s} />
      {texto}
    </p>
  );
}

function SelectorColmena({ titulo }: { titulo: string }) {
  const datos = useLiveQuery(async () => {
    const [apiarios, colmenas] = await Promise.all([
      bdLocal.apiarios.orderBy('nombre').toArray(),
      bdLocal.colmenas.orderBy('codigo').toArray(),
    ]);
    return { apiarios, colmenas };
  }, []);

  return (
    <MarcoCampo
      titulo={titulo}
      migas={[{ etiqueta: 'Apiarios', href: '/' }, { etiqueta: titulo }]}
      navegacion
      listo={datos !== undefined}
    >
      {!datos ? (
        <Esqueleto forma="rejilla" />
      ) : datos.colmenas.length === 0 ? (
        <Aviso tipo="advertencia" titulo="No hay colmenas en este dispositivo">
          <p>Conéctese a internet y abra la aplicación para descargar el catálogo de colmenas.</p>
        </Aviso>
      ) : (
        <>
          <p>¿En qué colmena está trabajando?</p>
          {datos.apiarios.map((apiario) => (
            <section key={apiario.id} className="pila" aria-labelledby={`ap-${apiario.id}`}>
              <h2 id={`ap-${apiario.id}`}>{apiario.nombre}</h2>
              <div className="rejilla-colmenas">
                {datos.colmenas
                  .filter((c) => c.apiarioId === apiario.id)
                  .map((c) => (
                    <EnlaceOtraColmena key={c.id} colmenaId={c.id} className="colmena-boton">
                      <span className="colmena-boton__codigo">{c.codigo}</span>
                    </EnlaceOtraColmena>
                  ))}
              </div>
            </section>
          ))}
        </>
      )}
    </MarcoCampo>
  );
}

/**
 * Página de registro: resuelve la colmena de la URL y monta el formulario.
 * El formulario se monta con `key` por colmena para que «Siguiente colmena»
 * empiece en limpio, con su propio borrador y un GPS nuevo.
 */
export function PaginaRegistro({
  titulo,
  Formulario,
}: {
  titulo: string;
  Formulario: ComponentType<{ colmena: ColmenaLocal }>;
}) {
  const colmenaId = useSearchParams().get('colmena');
  const colmena = useLiveQuery(
    async () => (colmenaId ? ((await bdLocal.colmenas.get(colmenaId)) ?? null) : null),
    [colmenaId],
  );

  return (
    <Protegida rol="REGISTRADOR">
      {!colmenaId ? (
        <SelectorColmena titulo={titulo} />
      ) : colmena === undefined ? (
        <MarcoCampo
          titulo={titulo}
          migas={[{ etiqueta: 'Apiarios', href: '/' }, { etiqueta: titulo }]}
          listo={false}
        >
          <Esqueleto forma="formulario" />
        </MarcoCampo>
      ) : colmena === null ? (
        <MarcoCampo
          titulo={titulo}
          migas={[{ etiqueta: 'Apiarios', href: '/' }, { etiqueta: titulo }]}
          navegacion
        >
          <EstadoError
            titulo="No se encontró la colmena"
            causa="La colmena no está en el catálogo de este dispositivo. Vuelva a Apiarios y elíjala de la lista."
          />
        </MarcoCampo>
      ) : (
        <Formulario key={colmena.id} colmena={colmena} />
      )}
    </Protegida>
  );
}

export function Confirmacion({
  registro,
  colmena,
  tipo,
}: {
  registro: RegistroCampo;
  colmena: ColmenaLocal;
  tipo: TipoRegistro;
}) {
  const titulo = useRef<HTMLHeadingElement>(null);
  const datos = useLiveQuery(async () => {
    const [local, delApiario] = await Promise.all([
      bdLocal.registros.get(registro.idCliente),
      bdLocal.colmenas.where('apiarioId').equals(colmena.apiarioId).sortBy('codigo'),
    ]);
    const indice = delApiario.findIndex((c) => c.id === colmena.id);
    return { estado: local?.estado ?? 'PENDIENTE', siguiente: delApiario[indice + 1] ?? null };
  }, [registro.idCliente, colmena.id, colmena.apiarioId]);

  useEffect(() => {
    titulo.current?.focus();
    vibrar(VIBRACION.guardado);
  }, []);

  return (
    <div className="confirmacion">
      <span className="confirmacion__icono">
        <IconoCheck tamano={TAMANO_ICONO.xl} />
      </span>
      <h2 ref={titulo} tabIndex={-1}>
        Guardado en el dispositivo
      </h2>
      <p>
        {ETIQUETAS.tipoRegistro[tipo]} de la colmena <strong>{colmena.codigo}</strong>. Puede cerrar
        la colmena y seguir: se enviará solo cuando haya señal.
      </p>
      {datos ? <IndicadorEstado estado={datos.estado} /> : null}

      <div className="botonera ancho-completo">
        {datos?.siguiente ? (
          <EnlaceOtraColmena colmenaId={datos.siguiente.id} className="boton boton--primario">
            Siguiente colmena: <span className="sin-salto">{datos.siguiente.codigo}</span>
            <IconoFlecha />
          </EnlaceOtraColmena>
        ) : datos ? (
          <p className="texto-suave">Era la última colmena de {colmena.apiarioNombre}.</p>
        ) : null}
        <EnlaceCampo href={`/colmena?id=${colmena.id}`} className="boton boton--secundario">
          Otro registro en <span className="sin-salto">{colmena.codigo}</span>
        </EnlaceCampo>
        <EnlaceCampo href={`/apiario?id=${colmena.apiarioId}`} className="boton boton--secundario">
          Volver a {colmena.apiarioNombre}
        </EnlaceCampo>
      </div>
    </div>
  );
}

/**
 * Salida de un registro a medio hacer (especificación §1, «retroceso
 * predecible»): por una miga o el botón de volver, pide confirmar; lo
 * capturado ya está guardado como borrador, así que salir no pierde nada.
 */
export function useSalidaConBorrador(activa: boolean, descripcion: string) {
  const router = useRouter();
  const [destino, setDestino] = useState<string | null>(null);

  const interceptarSalida = useCallback(
    (href: string) => {
      if (!activa) return false;
      setDestino(href);
      return true;
    },
    [activa],
  );

  const hoja = (
    <HojaInferior
      abierta={destino !== null}
      titulo="¿Salir de este registro?"
      alCerrar={() => setDestino(null)}
      acciones={
        <>
          <button type="button" className="boton boton--primario" onClick={() => setDestino(null)}>
            Seguir aquí
          </button>
          <button
            type="button"
            className="boton boton--secundario"
            onClick={() => {
              const href = destino;
              setDestino(null);
              if (!href) return;
              guardarDesplazamiento();
              anotarDireccion('atras');
              router.push(href);
            }}
          >
            Salir y continuar después
          </button>
        </>
      }
    >
      <p>{descripcion}</p>
    </HojaInferior>
  );

  return { interceptarSalida, hoja };
}

/**
 * «Descartar borrador»: acción destructiva de bajo énfasis, en la parte alta
 * del contenido (fuera de la zona del pulgar), con confirmación y «Deshacer»
 * durante 5 segundos (especificación §2).
 */
export function DescartarBorrador({
  borrador,
  colmena,
  tipo,
  alDescartar,
}: {
  borrador: EstadoBorrador;
  colmena: ColmenaLocal;
  tipo: TipoRegistro;
  /** Avisa al formulario para que no anuncie un borrador que ya no existe. */
  alDescartar?: () => void;
}) {
  const router = useRouter();
  const [abierta, setAbierta] = useState(false);
  const tarea = NOMBRE_TAREA[tipo];

  if (!borrador.guardadoEn) return null;

  const descartar = async () => {
    setAbierta(false);
    alDescartar?.();
    const previo = await borrador.descartar();
    vibrar();
    const deshacer = previo
      ? {
          accion: {
            etiqueta: 'Deshacer',
            alActivar: () => {
              void restaurarBorrador(previo).then(() => {
                anotarDireccion('adelante');
                router.push(`${RUTA_TAREA[tipo]}?colmena=${colmena.id}`);
              });
            },
          },
        }
      : {};
    mostrarAviso(`Borrador de ${tarea} de ${colmena.codigo} descartado`, deshacer);
    anotarDireccion('atras');
    router.push(`/colmena?id=${colmena.id}`);
  };

  return (
    <>
      <div>
        <button
          type="button"
          className="boton boton--texto boton--peligro"
          onClick={() => setAbierta(true)}
        >
          Descartar borrador
        </button>
      </div>
      <HojaInferior
        abierta={abierta}
        titulo={`¿Descartar el borrador de ${tarea}?`}
        alCerrar={() => setAbierta(false)}
        acciones={
          <>
            <button
              type="button"
              className="boton boton--primario"
              onClick={() => setAbierta(false)}
            >
              No, conservarlo
            </button>
            <button
              type="button"
              className="boton boton--secundario boton--peligro"
              onClick={() => void descartar()}
            >
              Sí, descartar
            </button>
          </>
        }
      >
        <p>
          Se borra lo capturado para la colmena <strong>{colmena.codigo}</strong>, que aún no se ha
          guardado como registro. Podrá deshacerlo durante 5 segundos.
        </p>
      </HojaInferior>
    </>
  );
}

/** Aviso al llegar a otra pantalla: el registro quedó como borrador. */
export function avisarBorradorPendiente(
  tipo: TipoRegistro,
  colmena: ColmenaLocal,
  continuar: () => void,
): void {
  const tarea = NOMBRE_TAREA[tipo];
  mostrarAviso(
    `${tarea.charAt(0).toUpperCase()}${tarea.slice(1)} de ${colmena.codigo} guardada como borrador`,
    { accion: { etiqueta: 'Continuar', alActivar: continuar } },
  );
}

/**
 * Formulario de una sola pantalla (cosecha, sanidad) sobre el marco de campo:
 * identidad de la colmena fija, borrador guardado mientras se captura y la
 * acción de guardar en la zona del pulgar, nombrando la colmena.
 *
 * Valida con el esquema de `packages/shared` antes de escribir en el
 * dispositivo: un dato inválido nunca entra en la cola (docs/05, sección 2).
 */
export function FormularioRegistro({
  tipo,
  titulo,
  colmena,
  borrador,
  valores,
  construir,
  datosFaltantes,
  children,
}: {
  tipo: TipoRegistro;
  titulo: string;
  colmena: ColmenaLocal;
  borrador: EstadoBorrador;
  /** Lo capturado hasta ahora: se guarda como borrador al cambiar. */
  valores: Record<string, unknown>;
  /** Devuelve los campos del tipo, o `null` si faltan datos (y marca los errores). */
  construir: () => Record<string, unknown> | null;
  /** Campos marcados en rojo que siguen sin completar. */
  datosFaltantes: number;
  children: ReactNode;
}) {
  const router = useRouter();
  const ubicacion = useUbicacion();
  const [guardado, setGuardado] = useState<RegistroCampo | null>(null);
  const [problema, setProblema] = useState<string | null>(null);
  const [intentoIncompleto, setIntentoIncompleto] = useState(false);
  const [guardando, setGuardando] = useState(false);
  /** Guardado como registro o descartado: ya no hay borrador que anunciar. */
  const terminado = useRef(false);
  // El acompañante es común a cosecha y sanidad: lo lleva el marco.
  const [acompanante, setAcompanante] = useState(() => {
    const previo = borrador.cargado?.valores['acompanante'];
    return typeof previo === 'string' ? previo : '';
  });
  const conAcompanante = acompanante.trim() ? { ...valores, acompanante } : valores;
  const ultimos = useRef(conAcompanante);
  ultimos.current = conAcompanante;
  const conDatos = tieneDatos(conAcompanante);
  const { guardarPronto, fijarCoordenadas } = borrador;

  // Guardado del borrador mientras se captura.
  const firma = JSON.stringify(conAcompanante);
  useEffect(() => {
    if (terminado.current || !tieneDatos(ultimos.current)) return;
    guardarPronto(ultimos.current);
  }, [firma, guardarPronto]);

  useEffect(() => {
    if (ubicacion.estado === 'lista' || ubicacion.estado === 'imprecisa') {
      fijarCoordenadas(ubicacion.coordenadas);
    }
  }, [ubicacion, fijarCoordenadas]);

  // Al salir sin terminar (incluido el gesto del sistema), se avisa en la
  // pantalla de llegada que el registro quedó como borrador. Con referencias:
  // una actualización del catálogo en segundo plano no debe dispararlo.
  const contexto = useRef({ tipo, colmena, router });
  contexto.current = { tipo, colmena, router };
  useEffect(
    () => () => {
      if (terminado.current || !tieneDatos(ultimos.current)) return;
      const c = contexto.current;
      avisarBorradorPendiente(c.tipo, c.colmena, () => {
        anotarDireccion('adelante');
        c.router.push(`${RUTA_TAREA[c.tipo]}?colmena=${c.colmena.id}`);
      });
    },
    [],
  );

  const { interceptarSalida, hoja } = useSalidaConBorrador(
    conDatos && !guardado,
    `Lo capturado para la colmena ${colmena.codigo} queda guardado en el teléfono como borrador. Puede continuarlo después desde Apiarios.`,
  );

  const enfocarPrimerError = () => {
    window.requestAnimationFrame(() => {
      const campo = document.querySelector<HTMLElement>('.campo--con-error');
      campo?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      campo?.querySelector<HTMLElement>('button, input, textarea')?.focus({ preventScroll: true });
    });
  };

  const guardar = async () => {
    setProblema(null);
    const campos = construir();
    if (!campos) {
      setIntentoIncompleto(true);
      enfocarPrimerError();
      return;
    }
    setIntentoIncompleto(false);

    const coordenadas =
      ubicacion.estado === 'lista' || ubicacion.estado === 'imprecisa'
        ? ubicacion.coordenadas
        : borrador.leerCoordenadas();

    const resultado = esquemaRegistroCampo.safeParse({
      ...campos,
      ...(acompanante.trim() ? { acompanante: acompanante.trim() } : {}),
      tipo,
      idCliente: borrador.id,
      colmenaId: colmena.id,
      fechaEvento: borrador.iniciadoEn,
      capturadoEn: new Date().toISOString(),
      ...(coordenadas ? { coordenadas } : {}),
    });

    if (!resultado.success) {
      setProblema(problemasDeValidacion(resultado.error.issues));
      return;
    }

    setGuardando(true);
    try {
      await borrador.completar(resultado.data);
      recordarAcompanante(resultado.data.acompanante);
      terminado.current = true;
      setGuardado(resultado.data);
      window.scrollTo({ top: 0 });
      // El envío no se espera: la confirmación ya no depende de la red.
      void sincronizar(obtenerTokenAcceso);
    } catch {
      setProblema(
        'No se pudo guardar en el dispositivo. Revise que tenga espacio libre e intente de nuevo.',
      );
    } finally {
      setGuardando(false);
    }
  };

  return (
    <MarcoCampo
      titulo={`${titulo} · ${colmena.codigo}`}
      migas={migasRegistro(colmena, titulo)}
      identidad={{
        codigo: colmena.codigo,
        apiario: colmena.apiarioNombre,
        tarea: titulo,
        fecha: formatearFechaHoraCorta(borrador.iniciadoEn),
      }}
      interceptarSalida={interceptarSalida}
      {...(guardado
        ? { navegacion: true }
        : {
            barra: (
              <div className="barra-accion">
                <button
                  type="button"
                  className="boton boton--primario"
                  onClick={() => void guardar()}
                  disabled={guardando}
                >
                  <IconoCheck />
                  {guardando ? (
                    'Guardando…'
                  ) : (
                    <span>
                      Guardar en <span className="sin-salto">{colmena.codigo}</span>
                    </span>
                  )}
                </button>
              </div>
            ),
          })}
    >
      {guardado ? (
        <Confirmacion registro={guardado} colmena={colmena} tipo={tipo} />
      ) : (
        <>
          <div className="fila fila--extremos">
            <EstadoGps ubicacion={ubicacion} />
            <DescartarBorrador
              borrador={borrador}
              colmena={colmena}
              tipo={tipo}
              alDescartar={() => {
                terminado.current = true;
              }}
            />
          </div>
          {children}
          <CampoAcompanante valor={acompanante} alCambiar={setAcompanante} />
          {/* El resumen se actualiza al completar cada dato y desaparece solo. */}
          {intentoIncompleto && datosFaltantes > 0 ? (
            <Aviso tipo="error" rol="alert">
              <p>
                {datosFaltantes === 1 ? 'Falta 1 dato' : `Faltan ${String(datosFaltantes)} datos`}.
                Toque las opciones marcadas en rojo.
              </p>
            </Aviso>
          ) : null}
          {problema ? (
            <Aviso tipo="error" rol="alert">
              <p>{problema}</p>
            </Aviso>
          ) : null}
        </>
      )}
      {hoja}
    </MarcoCampo>
  );
}

/** Ícono de la sección para estados vacíos de registro. */
export const IconoRegistro = IconoColmena;
