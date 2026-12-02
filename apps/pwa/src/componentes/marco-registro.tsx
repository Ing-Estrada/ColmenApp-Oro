'use client';

import {
  ETIQUETAS,
  type RegistroCampo,
  type TipoRegistro,
  esquemaRegistroCampo,
} from '@colmenapp/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { type ComponentType, type ReactNode, useEffect, useRef, useState } from 'react';
import { obtenerTokenAcceso } from '@/lib/api';
import { type ColmenaLocal, bdLocal, guardarRegistroLocal } from '@/lib/bd-local';
import { sincronizar } from '@/lib/cola-sincronizacion';
import { formatearNumero } from '@/lib/formato';
import { type EstadoUbicacion, useUbicacion } from '@/lib/gps';
import { nuevoUuid } from '@/lib/uuid';
import { Encabezado } from './encabezado';
import { Aviso, IndicadorEstado, PantallaCarga } from './estado';
import { IconoCheck, IconoFlecha, IconoUbicacion } from './iconos';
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

export type Errores = Partial<Record<string, string>>;

/**
 * Enlace a la misma página con otra colmena. Cambia la URL con
 * `history.pushState`, que Next.js integra con `useSearchParams` sin pedir
 * nada al servidor: pasar a la siguiente colmena funciona sin señal y sin
 * recargar la página.
 */
function EnlaceOtraColmena({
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
        window.history.pushState(null, '', destino);
        window.scrollTo({ top: 0 });
      }}
    >
      {children}
    </a>
  );
}

function EstadoGps({ ubicacion }: { ubicacion: EstadoUbicacion }) {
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
      <IconoUbicacion tamano={20} />
      {texto}
    </p>
  );
}

function SelectorColmena() {
  const datos = useLiveQuery(async () => {
    const [apiarios, colmenas] = await Promise.all([
      bdLocal.apiarios.orderBy('nombre').toArray(),
      bdLocal.colmenas.orderBy('codigo').toArray(),
    ]);
    return { apiarios, colmenas };
  }, []);

  if (!datos) return <PantallaCarga />;
  if (datos.colmenas.length === 0) {
    return (
      <Aviso tipo="advertencia" titulo="No hay colmenas en este dispositivo">
        <p>Conéctese a internet y abra la aplicación para descargar el catálogo de colmenas.</p>
      </Aviso>
    );
  }

  return (
    <div className="pila" style={{ gap: 24 }}>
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
    </div>
  );
}

/**
 * Página de registro: resuelve la colmena de la URL y monta el formulario.
 * El formulario se monta con `key` por colmena para que «Siguiente colmena»
 * empiece en limpio, con un GPS nuevo.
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
        <>
          <Encabezado titulo={titulo} volverA="/" />
          <main id="contenido" className="contenido">
            <SelectorColmena />
          </main>
        </>
      ) : colmena === undefined ? (
        <PantallaCarga />
      ) : colmena === null ? (
        <>
          <Encabezado titulo={titulo} volverA="/" />
          <main id="contenido" className="contenido">
            <Aviso tipo="error" titulo="No se encontró la colmena">
              <p>
                La colmena no está en el catálogo de este dispositivo. Vuelva al inicio y elíjala
                de la lista.
              </p>
            </Aviso>
          </main>
        </>
      ) : (
        <Formulario key={colmena.id} colmena={colmena} />
      )}
    </Protegida>
  );
}

function Confirmacion({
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

  useEffect(() => titulo.current?.focus(), []);

  return (
    <div className="confirmacion">
      <span className="confirmacion__icono">
        <IconoCheck tamano={56} />
      </span>
      <h2 ref={titulo} tabIndex={-1}>
        Guardado en el dispositivo
      </h2>
      <p>
        {ETIQUETAS.tipoRegistro[tipo]} de la colmena <strong>{colmena.codigo}</strong>. Puede
        cerrar la colmena y seguir: se enviará solo cuando haya señal.
      </p>
      {datos ? <IndicadorEstado estado={datos.estado} /> : null}

      <div className="botonera" style={{ width: '100%', marginTop: 16 }}>
        {datos?.siguiente ? (
          <EnlaceOtraColmena colmenaId={datos.siguiente.id} className="boton boton--primario">
            Siguiente colmena: {datos.siguiente.codigo}
            <IconoFlecha />
          </EnlaceOtraColmena>
        ) : datos ? (
          <p className="texto-suave">Era la última colmena de {colmena.apiarioNombre}.</p>
        ) : null}
        <Link href={`/colmena?id=${colmena.id}`} className="boton boton--secundario">
          Otro registro en {colmena.codigo}
        </Link>
        <Link href={`/apiario?id=${colmena.apiarioId}`} className="boton boton--secundario">
          Volver a {colmena.apiarioNombre}
        </Link>
      </div>
    </div>
  );
}

/**
 * Formulario común de los tres registros de campo.
 *
 * Valida con el esquema de `packages/shared` antes de escribir en el
 * dispositivo: un dato inválido nunca entra en la cola, porque un rechazo del
 * servidor horas después, en la oficina, ya no se puede corregir frente a la
 * colmena (docs/05, sección 2).
 */
export function FormularioRegistro({
  tipo,
  titulo,
  colmena,
  construir,
  datosFaltantes,
  children,
}: {
  tipo: TipoRegistro;
  titulo: string;
  colmena: ColmenaLocal;
  /** Devuelve los campos del tipo, o `null` si faltan datos (y marca los errores). */
  construir: () => Record<string, unknown> | null;
  /** Campos marcados en rojo que siguen sin completar. */
  datosFaltantes: number;
  children: ReactNode;
}) {
  const ubicacion = useUbicacion();
  const [guardado, setGuardado] = useState<RegistroCampo | null>(null);
  const [problema, setProblema] = useState<string | null>(null);
  const [intentoIncompleto, setIntentoIncompleto] = useState(false);
  const [guardando, setGuardando] = useState(false);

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

    const ahora = new Date().toISOString();
    const coordenadas =
      ubicacion.estado === 'lista' || ubicacion.estado === 'imprecisa'
        ? ubicacion.coordenadas
        : undefined;

    const resultado = esquemaRegistroCampo.safeParse({
      ...campos,
      tipo,
      idCliente: nuevoUuid(),
      colmenaId: colmena.id,
      fechaEvento: ahora,
      capturadoEn: ahora,
      ...(coordenadas ? { coordenadas } : {}),
    });

    if (!resultado.success) {
      const mensajes = resultado.error.issues.map((i) => {
        const campo = String(i.path[0] ?? '');
        return `${NOMBRE_CAMPO[campo] ?? 'Un dato'}: ${i.message}`;
      });
      setProblema(mensajes.join(' · '));
      return;
    }

    setGuardando(true);
    try {
      await guardarRegistroLocal(resultado.data);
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
    <>
      <Encabezado titulo={titulo} volverA={`/colmena?id=${colmena.id}`} />
      <main id="contenido" className="contenido">
        {guardado ? (
          <Confirmacion registro={guardado} colmena={colmena} tipo={tipo} />
        ) : (
          <>
            <div className="rotulo-colmena">
              <div>
                <p className="texto-suave">{colmena.apiarioNombre}</p>
                <p className="rotulo-colmena__codigo">{colmena.codigo}</p>
              </div>
              <span className="insignia insignia--oro">{ETIQUETAS.tipoRegistro[tipo]}</span>
            </div>
            <EstadoGps ubicacion={ubicacion} />
            {children}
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
      </main>
      {!guardado ? (
        <div className="barra-accion">
          <button
            type="button"
            className="boton boton--primario"
            onClick={() => void guardar()}
            disabled={guardando}
          >
            <IconoCheck />
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      ) : null}
    </>
  );
}
