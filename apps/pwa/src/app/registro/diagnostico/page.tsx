'use client';

import {
  ESTADOS_CAMARA_CRIA,
  ETIQUETAS,
  type EstadoCamaraCria,
  NIVELES_RESERVA_MIEL,
  type NivelReservaMiel,
  POSTURAS,
  type Postura,
  type RegistroCampo,
  TEMPERAMENTOS,
  type Temperamento,
  esquemaRegistroCampo,
} from '@colmenapp/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { useRouter, useSearchParams } from 'next/navigation';
import { type ReactNode, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  CampoAcompanante,
  DictadoNotas,
  GrupoOpciones,
  Pulsador,
  SeleccionMultiple,
  recordarAcompanante,
} from '@/componentes/campos';
import { Esqueleto } from '@/componentes/esqueleto';
import { Aviso } from '@/componentes/estado';
import {
  IconoAbejas,
  IconoBloqueo,
  IconoCeldaVacia,
  IconoCheck,
  IconoFlecha,
  IconoNivel,
  IconoPanal,
  IconoPolen,
  IconoAtras,
  TAMANO_ICONO,
} from '@/componentes/iconos';
import { MarcoCampo } from '@/componentes/marco-campo';
import {
  Confirmacion,
  DescartarBorrador,
  EstadoGps,
  PaginaRegistro,
  avisarBorradorPendiente,
  migasRegistro,
  problemasDeValidacion,
  useSalidaConBorrador,
} from '@/componentes/marco-registro';
import { IndicadorPasos } from '@/componentes/pasos';
import { obtenerTokenAcceso } from '@/lib/api';
import { type ColmenaLocal, bdLocal } from '@/lib/bd-local';
import { type EstadoBorrador, useBorrador } from '@/lib/borradores';
import { sincronizar } from '@/lib/cola-sincronizacion';
import { formatearFechaHoraCorta } from '@/lib/formato';
import { useUbicacion } from '@/lib/gps';
import {
  TOTAL_PASOS,
  type ValoresInspeccion,
  aRegistroDiagnostico,
  definicionPaso,
  pasoRespondido,
  pasoValido,
  pasosFaltantes,
  primerPasoPendiente,
  respuestasDadas,
} from '@/lib/inspeccion';
import { anotarDireccion, claseDeEntrada, tomarDireccion } from '@/lib/navegacion';
import { FALTANTES } from '@/lib/opciones';

const useEfectoDeDiseno = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Pausa tras elegir: el apicultor ve (y siente) la selección antes de avanzar. */
const PAUSA_AVANCE_MS = 250;

const t = TAMANO_ICONO.l;

const ICONOS_CAMARA: Record<EstadoCamaraCria, ReactNode> = {
  BUENO: <IconoNivel nivel={3} tamano={t} />,
  REGULAR: <IconoNivel nivel={2} tamano={t} />,
  MALO: <IconoNivel nivel={1} tamano={t} />,
  BLOQUEO: <IconoBloqueo tamano={t} />,
};

const ICONOS_POSTURA: Record<Postura, ReactNode> = {
  BUENA_POSTURA: <IconoPanal tamano={t} />,
  BLOQUEADA: <IconoBloqueo tamano={t} />,
  SIN_RESERVAS_MIEL: <IconoCeldaVacia tamano={t} />,
  CON_PAN_DE_ABEJA: <IconoPolen tamano={t} />,
};

const ICONOS_RESERVAS: Record<NivelReservaMiel, ReactNode> = {
  ABUNDANTE: <IconoNivel nivel={3} tamano={t} />,
  SUFICIENTE: <IconoNivel nivel={2} tamano={t} />,
  ESCASA: <IconoNivel nivel={1} tamano={t} />,
  NULA: <IconoNivel nivel={0} tamano={t} />,
};

const ICONOS_TEMPERAMENTO: Record<Temperamento, ReactNode> = {
  NOBLE: <IconoAbejas cantidad={1} tamano={t} />,
  DEFENSIVO: <IconoAbejas cantidad={2} tamano={t} />,
  ALTAMENTE_DEFENSIVO: <IconoAbejas cantidad={3} tamano={t} />,
};

/** Valor de cada paso en el resumen, en el español del apicultor. */
function respuesta(paso: number, v: ValoresInspeccion): string {
  switch (definicionPaso(paso).clave) {
    case 'estadoCamaraCria':
      return v.estadoCamaraCria ? ETIQUETAS.estadoCamaraCria[v.estadoCamaraCria] : 'Falta';
    case 'numeroCuadros':
      return v.numeroCuadros !== undefined ? `${String(v.numeroCuadros)} cuadros` : 'Falta';
    case 'postura':
      return v.postura ? ETIQUETAS.postura[v.postura] : 'Falta';
    case 'reservasMiel':
      return v.reservasMiel ? ETIQUETAS.nivelReservaMiel[v.reservasMiel] : 'Falta';
    case 'temperamento':
      return v.temperamento ? ETIQUETAS.temperamento[v.temperamento] : 'Falta';
    default:
      return '';
  }
}

function useCuadrosPrevios(colmenaId: string): number {
  // El último conteo conocido de la colmena: casi siempre es el mismo o difiere
  // en uno, y ahorra toques (RNF-11, < 90 s por colmena).
  const previos = useLiveQuery(async () => {
    const lista = await bdLocal.registros
      .filter((r) => r.datos.colmenaId === colmenaId && r.datos.tipo === 'DIAGNOSTICO')
      .toArray();
    const ultimo = lista.sort((a, b) => b.creadoEn - a.creadoEn)[0];
    return ultimo?.datos.tipo === 'DIAGNOSTICO' ? ultimo.datos.numeroCuadros : 10;
  }, [colmenaId]);
  return previos ?? 10;
}

function PasosInspeccion({
  colmena,
  borrador,
  inicial,
}: {
  colmena: ColmenaLocal;
  borrador: EstadoBorrador;
  inicial: ValoresInspeccion;
}) {
  const router = useRouter();
  const parametros = useSearchParams();
  const ubicacion = useUbicacion();
  const cuadrosPrevios = useCuadrosPrevios(colmena.id);
  const [valores, setValores] = useState<ValoresInspeccion>(inicial);
  const [cuadros, setCuadros] = useState<number | null>(inicial.numeroCuadros ?? null);
  const [guardado, setGuardado] = useState<RegistroCampo | null>(null);
  const [problema, setProblema] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const avance = useRef<number | null>(null);
  /** Pasos agregados al historial en esta visita: «Atrás» los recorre con history.back(). */
  const enHistorial = useRef(0);
  const terminado = useRef(false);
  const ultimos = useRef(valores);
  ultimos.current = valores;

  const pedido = Number(parametros.get('paso')) || null;
  const paso = pasoValido(pedido, valores);
  const definicion = definicionPaso(paso);
  const url = (n: number) => `${window.location.pathname}?colmena=${colmena.id}&paso=${String(n)}`;
  const { fijarCoordenadas, guardar, guardarPronto } = borrador;

  // La URL siempre dice el paso real (un enlace viejo o un salto no válido se corrigen).
  const pasoEnUrl = parametros.get('paso');
  useEffect(() => {
    if (guardado || pasoEnUrl === String(paso)) return;
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}?colmena=${colmena.id}&paso=${String(paso)}`,
    );
  }, [paso, guardado, pasoEnUrl, colmena.id]);

  useEffect(() => {
    const alRetroceder = () => {
      enHistorial.current = Math.max(0, enHistorial.current - 1);
    };
    window.addEventListener('popstate', alRetroceder);
    return () => window.removeEventListener('popstate', alRetroceder);
  }, []);

  useEffect(() => {
    if (ubicacion.estado === 'lista' || ubicacion.estado === 'imprecisa') {
      fijarCoordenadas(ubicacion.coordenadas);
    }
  }, [ubicacion, fijarCoordenadas]);

  useEffect(
    () => () => {
      if (avance.current !== null) window.clearTimeout(avance.current);
    },
    [],
  );

  // Salir sin terminar, incluso con el gesto del sistema: el borrador queda y
  // la pantalla de llegada lo anuncia con «Continuar».
  const contexto = useRef({ colmena, router });
  contexto.current = { colmena, router };
  useEffect(
    () => () => {
      if (terminado.current || respuestasDadas(ultimos.current) === 0) return;
      const c = contexto.current;
      avisarBorradorPendiente('DIAGNOSTICO', c.colmena, () => {
        anotarDireccion('adelante');
        c.router.push(`/registro/diagnostico?colmena=${c.colmena.id}`);
      });
    },
    [],
  );

  // Transición entre pasos: avanzar entra desde la derecha, retroceder desde la
  // izquierda. No se anima el primer paso mostrado (lo anima el marco).
  const contenido = useRef<HTMLDivElement>(null);
  const pasoPrevio = useRef<number | null>(null);
  useEfectoDeDiseno(() => {
    const previo = pasoPrevio.current;
    pasoPrevio.current = paso;
    if (previo === null || previo === paso) return;
    tomarDireccion();
    const clase = claseDeEntrada(paso > previo ? 'adelante' : 'atras');
    if (clase) contenido.current?.classList.add(clase);
    window.scrollTo({ top: 0 });
  }, [paso]);

  const irA = (n: number) => {
    if (n === paso) return;
    enHistorial.current += 1;
    window.history.pushState(null, '', url(n));
  };

  /** Registra una respuesta, la guarda en el teléfono y pasa al siguiente paso pendiente. */
  const responder = (cambio: Partial<ValoresInspeccion>, avanzarSolo: boolean) => {
    const nuevos = { ...valores, ...cambio };
    setValores(nuevos);
    setProblema(null);
    const siguiente = primerPasoPendiente(nuevos);
    void guardar(nuevos as Record<string, unknown>, siguiente);
    if (avance.current !== null) window.clearTimeout(avance.current);
    if (avanzarSolo) avance.current = window.setTimeout(() => irA(siguiente), PAUSA_AVANCE_MS);
  };

  const { interceptarSalida, hoja } = useSalidaConBorrador(
    respuestasDadas(valores) > 0 && !guardado,
    `Las respuestas de la colmena ${colmena.codigo} quedan guardadas en el teléfono (paso ${String(paso)} de ${String(TOTAL_PASOS)}). Puede continuar después desde Apiarios.`,
  );

  const atras = () => {
    if (paso <= 1) {
      const colmenaHref = `/colmena?id=${colmena.id}`;
      if (!interceptarSalida(colmenaHref)) {
        anotarDireccion('atras');
        router.push(colmenaHref);
      }
      return;
    }
    if (enHistorial.current > 0) {
      window.history.back();
    } else {
      window.history.replaceState(null, '', url(paso - 1));
    }
  };

  const siguiente = () => {
    if (definicion.clave === 'numeroCuadros') {
      responder({ numeroCuadros: cuadros ?? cuadrosPrevios }, false);
      irA(primerPasoPendiente({ ...valores, numeroCuadros: cuadros ?? cuadrosPrevios }));
      return;
    }
    if (pasoRespondido(paso, valores)) irA(primerPasoPendiente(valores));
  };

  const guardarInspeccion = async () => {
    const faltan = pasosFaltantes(valores);
    if (faltan.length > 0) {
      setProblema(`Falta responder: ${faltan.map((p) => p.titulo).join(', ')}.`);
      return;
    }
    const coordenadas =
      ubicacion.estado === 'lista' || ubicacion.estado === 'imprecisa'
        ? ubicacion.coordenadas
        : borrador.leerCoordenadas();
    const resultado = esquemaRegistroCampo.safeParse(
      aRegistroDiagnostico(
        {
          id: borrador.id,
          colmenaId: colmena.id,
          iniciadoEn: borrador.iniciadoEn,
          coordenadas,
          valores,
        },
        new Date(),
      ),
    );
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
      void sincronizar(obtenerTokenAcceso);
    } catch {
      setProblema(
        'No se pudo guardar en el teléfono. Revise que tenga espacio libre e intente de nuevo.',
      );
    } finally {
      setGuardando(false);
    }
  };

  const identidad = {
    codigo: colmena.codigo,
    apiario: colmena.apiarioNombre,
    tarea: 'Inspección',
    fecha: formatearFechaHoraCorta(borrador.iniciadoEn),
  };

  if (guardado) {
    return (
      <MarcoCampo
        titulo={`Inspección · ${colmena.codigo}`}
        migas={migasRegistro(colmena, 'Inspección')}
        identidad={identidad}
        navegacion
      >
        <Confirmacion registro={guardado} colmena={colmena} tipo="DIAGNOSTICO" />
      </MarcoCampo>
    );
  }

  const esCierre = definicion.clave === 'cierre';
  const puedeSeguir = definicion.clave === 'numeroCuadros' || pasoRespondido(paso, valores);

  const barra = (
    <div className="barra-accion">
      <div className="barra-accion__fila">
        <button type="button" className="boton boton--secundario" onClick={atras}>
          <IconoAtras />
          Atrás
        </button>
        {esCierre ? (
          <button
            type="button"
            className="boton boton--primario"
            onClick={() => void guardarInspeccion()}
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
        ) : (
          <button
            type="button"
            className="boton boton--primario"
            onClick={siguiente}
            disabled={!puedeSeguir}
          >
            Siguiente
            <IconoFlecha />
          </button>
        )}
      </div>
    </div>
  );

  let campo: ReactNode;
  switch (definicion.clave) {
    case 'estadoCamaraCria':
      campo = (
        <GrupoOpciones
          id="estadoCamaraCria"
          etiqueta={definicion.pregunta}
          opciones={ESTADOS_CAMARA_CRIA}
          etiquetas={ETIQUETAS.estadoCamaraCria}
          iconos={ICONOS_CAMARA}
          valor={valores.estadoCamaraCria ?? null}
          alCambiar={(v) => responder({ estadoCamaraCria: v }, true)}
          dosColumnas
        />
      );
      break;
    case 'numeroCuadros':
      campo = (
        <Pulsador
          id="numeroCuadros"
          etiqueta={definicion.pregunta}
          ayuda="Ajuste con + y −; mantenga presionado para avanzar rápido."
          valor={cuadros ?? cuadrosPrevios}
          alCambiar={setCuadros}
          min={0}
          max={40}
          paso={1}
          unidad="cuadros"
        />
      );
      break;
    case 'postura':
      campo = (
        <GrupoOpciones
          id="postura"
          etiqueta={definicion.pregunta}
          opciones={POSTURAS}
          etiquetas={ETIQUETAS.postura}
          iconos={ICONOS_POSTURA}
          valor={valores.postura ?? null}
          alCambiar={(v) => responder({ postura: v }, true)}
          dosColumnas
        />
      );
      break;
    case 'reservasMiel':
      campo = (
        <GrupoOpciones
          id="reservasMiel"
          etiqueta={definicion.pregunta}
          opciones={NIVELES_RESERVA_MIEL}
          etiquetas={ETIQUETAS.nivelReservaMiel}
          iconos={ICONOS_RESERVAS}
          valor={valores.reservasMiel ?? null}
          alCambiar={(v) => responder({ reservasMiel: v }, true)}
          dosColumnas
        />
      );
      break;
    case 'temperamento':
      campo = (
        <GrupoOpciones
          id="temperamento"
          etiqueta={definicion.pregunta}
          opciones={TEMPERAMENTOS}
          etiquetas={ETIQUETAS.temperamento}
          iconos={ICONOS_TEMPERAMENTO}
          valor={valores.temperamento ?? null}
          alCambiar={(v) => responder({ temperamento: v }, true)}
        />
      );
      break;
    case 'cierre':
      campo = (
        <>
          <section className="pila" aria-labelledby="titulo-resumen">
            <h2 id="titulo-resumen">Resumen · toque un dato para cambiarlo</h2>
            <div className="resumen-inspeccion">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  className="resumen-inspeccion__fila"
                  onClick={() => irA(n)}
                >
                  <span>{definicionPaso(n).titulo}</span>
                  <strong>{respuesta(n, valores)}</strong>
                </button>
              ))}
            </div>
          </section>
          <SeleccionMultiple
            id="faltantes"
            etiqueta="¿Qué le falta a la colmena?"
            ayuda="Opcional. Toque todo lo que haga falta llevar en la próxima visita."
            opciones={FALTANTES}
            valores={valores.faltantes ?? []}
            alCambiar={(faltantes) => {
              const nuevos = { ...valores, faltantes };
              setValores(nuevos);
              guardarPronto(nuevos as Record<string, unknown>, TOTAL_PASOS);
            }}
          />
          <CampoAcompanante
            valor={valores.acompanante ?? ''}
            alCambiar={(acompanante) => {
              const nuevos = { ...valores, acompanante };
              setValores(nuevos);
              guardarPronto(nuevos as Record<string, unknown>, TOTAL_PASOS);
            }}
          />
          <DictadoNotas
            id="notas"
            etiqueta="Notas"
            ayuda="Opcional. Dicte la nota con el micrófono o escríbala."
            valor={valores.notas ?? ''}
            alCambiar={(notas) => {
              const nuevos = { ...valores, notas };
              setValores(nuevos);
              guardarPronto(nuevos as Record<string, unknown>, TOTAL_PASOS);
            }}
            maximo={2_000}
          />
          <EstadoGps ubicacion={ubicacion} />
        </>
      );
      break;
  }

  return (
    <MarcoCampo
      titulo={`Inspección · ${colmena.codigo}`}
      migas={migasRegistro(colmena, 'Inspección')}
      identidad={identidad}
      barra={barra}
      alPie={!esCierre}
      interceptarSalida={interceptarSalida}
    >
      <div className="arriba">
        <DescartarBorrador
          borrador={borrador}
          colmena={colmena}
          tipo="DIAGNOSTICO"
          alDescartar={() => {
            terminado.current = true;
          }}
        />
      </div>
      <IndicadorPasos
        actual={paso}
        total={TOTAL_PASOS}
        titulo={definicion.titulo}
        guardadoEn={borrador.guardadoEn}
      />
      <div key={paso} ref={contenido} className="pila pila--amplia">
        {paso === 1 ? <EstadoGps ubicacion={ubicacion} /> : null}
        {campo}
      </div>
      {problema ? (
        <Aviso tipo="error" rol="alert">
          <p>{problema}</p>
        </Aviso>
      ) : null}
      {hoja}
    </MarcoCampo>
  );
}

/** RF-01 · Inspección de la colmena, en seis pasos con borrador. */
function Inspeccion({ colmena }: { colmena: ColmenaLocal }) {
  const borrador = useBorrador(colmena.id, 'DIAGNOSTICO');
  if (borrador.cargado === undefined) {
    return (
      <MarcoCampo titulo="Inspección" migas={migasRegistro(colmena, 'Inspección')} listo={false}>
        <Esqueleto forma="formulario" />
      </MarcoCampo>
    );
  }
  return (
    <PasosInspeccion
      colmena={colmena}
      borrador={borrador}
      inicial={(borrador.cargado?.valores ?? {}) as ValoresInspeccion}
    />
  );
}

export default function PaginaInspeccion() {
  return (
    <Suspense fallback={null}>
      <PaginaRegistro titulo="Inspección" Formulario={Inspeccion} />
    </Suspense>
  );
}
