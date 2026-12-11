'use client';

import {
  type CambioCampo,
  ESTADOS_CAMARA_CRIA,
  ETIQUETAS,
  NIVELES_RESERVA_MIEL,
  POSTURAS,
  PRODUCTOS_COSECHA,
  type RegistroVista,
  TEMPERAMENTOS,
  TIPOS_MIEL,
  UNIDADES_DOSIS,
  type ValoresRegistro,
  describirCambio,
  describirValor,
  esquemaEnmienda,
  validarCorreccion,
  MENSAJE_VISITA_PREVIA,
  evaluarVentanaCorreccion,
} from '@colmenapp/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import {
  DictadoNotas,
  GrupoOpciones,
  OpcionSugerida,
  Pulsador,
  SeleccionMultiple,
} from '@/componentes/campos';
import { EnlaceCampo } from '@/componentes/enlace-campo';
import { Esqueleto } from '@/componentes/esqueleto';
import { Aviso, EstadoError, IndicadorEstado } from '@/componentes/estado';
import { IconoCheck } from '@/componentes/iconos';
import { MarcoCampo } from '@/componentes/marco-campo';
import { migasRegistro, useSalidaConBorrador } from '@/componentes/marco-registro';
import { Protegida } from '@/componentes/protegida';
import { ErrorApi, apiJson, obtenerTokenAcceso } from '@/lib/api';
import { type ColmenaLocal, bdLocal, guardarEnmiendaLocal } from '@/lib/bd-local';
import { sincronizar } from '@/lib/cola-sincronizacion';
import { useEnLinea } from '@/lib/conexion';
import { combinar, diferencias } from '@/lib/correcciones';
import { detallesDeValores, formatearFechaHora, formatearFechaHoraCorta } from '@/lib/formato';
import { FALTANTES, MOTIVOS_CORRECCION, MOTIVOS_SANIDAD, PRODUCTOS_SANIDAD } from '@/lib/opciones';
import { VIBRACION, vibrar } from '@/lib/hapticos';
import { useSesion } from '@/lib/sesion';
import { nuevoUuid } from '@/lib/uuid';

/** «Registrado: Bueno», o «Antes: Bueno» cuando el apicultor ya lo cambió. */
function ayuda(campo: string, vigentes: ValoresRegistro, editados: ValoresRegistro): string {
  const antes = (vigentes as unknown as Record<string, unknown>)[campo];
  const ahora = (editados as unknown as Record<string, unknown>)[campo];
  const cambiado = JSON.stringify(antes) !== JSON.stringify(ahora);
  return `${cambiado ? 'Cambiado. Antes' : 'Registrado'}: ${describirValor(campo, antes)}`;
}

/**
 * Campos del registro, con los mismos controles del formulario original y
 * partiendo de los valores vigentes: el apicultor solo toca lo que cambia.
 */
function CamposCorreccion({
  vigentes,
  editados,
  cambiar,
  notas,
  setNotas,
}: {
  vigentes: ValoresRegistro;
  editados: ValoresRegistro;
  cambiar: (parcial: Partial<ValoresRegistro>) => void;
  notas: string;
  setNotas: (v: string) => void;
}) {
  const notasCampo = (
    <DictadoNotas
      id="notas"
      etiqueta="Notas"
      ayuda={`Registrado: ${describirValor('notas', vigentes.notas)}`}
      valor={notas}
      alCambiar={setNotas}
      maximo={vigentes.tipo === 'DIAGNOSTICO' ? 2_000 : 1_000}
    />
  );

  if (editados.tipo === 'DIAGNOSTICO') {
    const opcionesFaltantes = [
      ...FALTANTES,
      ...editados.faltantes.filter((f) => !(FALTANTES as readonly string[]).includes(f)),
    ];
    return (
      <>
        <GrupoOpciones
          id="estadoCamaraCria"
          etiqueta="Estado de la cámara de cría"
          ayuda={ayuda('estadoCamaraCria', vigentes, editados)}
          opciones={ESTADOS_CAMARA_CRIA}
          etiquetas={ETIQUETAS.estadoCamaraCria}
          valor={editados.estadoCamaraCria}
          alCambiar={(v) => cambiar({ estadoCamaraCria: v })}
          dosColumnas
        />
        <Pulsador
          id="numeroCuadros"
          etiqueta="Número de cuadros"
          ayuda={ayuda('numeroCuadros', vigentes, editados)}
          valor={editados.numeroCuadros}
          alCambiar={(v) => cambiar({ numeroCuadros: v })}
          min={0}
          max={40}
          paso={1}
          unidad="cuadros"
        />
        <GrupoOpciones
          id="postura"
          etiqueta="Postura"
          ayuda={ayuda('postura', vigentes, editados)}
          opciones={POSTURAS}
          etiquetas={ETIQUETAS.postura}
          valor={editados.postura}
          alCambiar={(v) => cambiar({ postura: v })}
          dosColumnas
        />
        <GrupoOpciones
          id="reservasMiel"
          etiqueta="Reservas de miel"
          ayuda={ayuda('reservasMiel', vigentes, editados)}
          opciones={NIVELES_RESERVA_MIEL}
          etiquetas={ETIQUETAS.nivelReservaMiel}
          valor={editados.reservasMiel}
          alCambiar={(v) => cambiar({ reservasMiel: v })}
          dosColumnas
        />
        <GrupoOpciones
          id="temperamento"
          etiqueta="Temperamento de la colonia"
          ayuda={ayuda('temperamento', vigentes, editados)}
          opciones={TEMPERAMENTOS}
          etiquetas={ETIQUETAS.temperamento}
          valor={editados.temperamento}
          alCambiar={(v) => cambiar({ temperamento: v })}
        />
        <SeleccionMultiple
          id="faltantes"
          etiqueta="¿Qué le falta a la colmena?"
          ayuda={ayuda('faltantes', vigentes, editados)}
          opciones={opcionesFaltantes}
          valores={[...editados.faltantes]}
          alCambiar={(v) => cambiar({ faltantes: v })}
        />
        {notasCampo}
      </>
    );
  }

  if (editados.tipo === 'COSECHA') {
    return (
      <>
        <GrupoOpciones
          id="producto"
          etiqueta="Producto cosechado"
          ayuda={ayuda('producto', vigentes, editados)}
          opciones={PRODUCTOS_COSECHA}
          etiquetas={ETIQUETAS.productoCosecha}
          valor={editados.producto}
          alCambiar={(v) =>
            // El tipo de miel solo existe para miel (misma regla del registro).
            cambiar(v === 'MIEL' ? { producto: v } : { producto: v, tipoMiel: null })
          }
        />
        {editados.producto === 'MIEL' ? (
          <GrupoOpciones
            id="tipoMiel"
            etiqueta="Tipo de miel"
            ayuda={ayuda('tipoMiel', vigentes, editados)}
            opciones={TIPOS_MIEL}
            etiquetas={ETIQUETAS.tipoMiel}
            valor={editados.tipoMiel}
            alCambiar={(v) => cambiar({ tipoMiel: v })}
          />
        ) : null}
        <Pulsador
          id="cantidadKg"
          etiqueta="Cantidad cosechada"
          ayuda={ayuda('cantidadKg', vigentes, editados)}
          valor={editados.cantidadKg}
          alCambiar={(v) => cambiar({ cantidadKg: v })}
          min={0}
          max={100}
          paso={1}
          pasoFino={0.1}
          decimales={2}
          unidad="kg"
          permitirTeclado
        />
        {notasCampo}
      </>
    );
  }

  return (
    <>
      <OpcionSugerida
        id="productoAplicado"
        etiqueta="Producto aplicado"
        ayuda={ayuda('productoAplicado', vigentes, editados)}
        sugerencias={PRODUCTOS_SANIDAD}
        valor={editados.productoAplicado}
        alCambiar={(v) => cambiar({ productoAplicado: v })}
        maximo={120}
      />
      <OpcionSugerida
        id="motivo"
        etiqueta="Enfermedad o motivo"
        ayuda={ayuda('motivo', vigentes, editados)}
        sugerencias={MOTIVOS_SANIDAD}
        valor={editados.motivo}
        alCambiar={(v) => cambiar({ motivo: v })}
        maximo={200}
      />
      <Pulsador
        id="dosis"
        etiqueta="Dosis"
        ayuda={ayuda('dosis', vigentes, editados)}
        valor={editados.dosis}
        alCambiar={(v) => cambiar({ dosis: v })}
        min={0}
        max={100_000}
        paso={1}
        pasoFino={0.5}
        decimales={2}
        unidad={ETIQUETAS.unidadDosis[editados.unidadDosis]}
        permitirTeclado
      />
      <GrupoOpciones
        id="unidadDosis"
        etiqueta="Unidad de la dosis"
        ayuda={ayuda('unidadDosis', vigentes, editados)}
        opciones={UNIDADES_DOSIS}
        etiquetas={ETIQUETAS.unidadDosis}
        valor={editados.unidadDosis}
        alCambiar={(v) => cambiar({ unidadDosis: v })}
      />
      <Pulsador
        id="diasRetiro"
        etiqueta="Días de retiro antes de cosechar"
        ayuda={ayuda('diasRetiro', vigentes, editados)}
        valor={editados.diasRetiro ?? 0}
        alCambiar={(v) => cambiar({ diasRetiro: v })}
        min={0}
        max={365}
        paso={1}
        unidad="días"
      />
      {notasCampo}
    </>
  );
}

function Confirmacion({ cambios, colmena }: { cambios: CambioCampo[]; colmena: ColmenaLocal }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => titulo.current?.focus(), []);
  return (
    <div className="confirmacion">
      <span className="confirmacion__icono">
        <IconoCheck tamano={56} />
      </span>
      <h2 ref={titulo} tabIndex={-1}>
        Corrección guardada en el dispositivo
      </h2>
      <ul className="lista-sin-estilo texto-izquierda">
        {cambios.map((c) => (
          <li key={c.campo}>{describirCambio(c)}</li>
        ))}
      </ul>
      <p>
        El registro original se conserva; el administrador verá ambos. Se enviará solo cuando haya
        señal.
      </p>
      <div className="botonera ancho-completo">
        <EnlaceCampo href={`/colmena?id=${colmena.id}`} className="boton boton--primario">
          Volver a la colmena {colmena.codigo}
        </EnlaceCampo>
      </div>
    </div>
  );
}

function FormularioCorreccion({
  idCliente,
  colmena,
  vigentes,
  fechaEvento,
}: {
  idCliente: string;
  colmena: ColmenaLocal;
  vigentes: ValoresRegistro;
  fechaEvento: string;
}) {
  // Lo que se lleva corregido sobrevive a salir y volver en la misma sesión
  // (incluido el gesto «atrás» del sistema); se borra al guardar.
  const clave = `colmenapp:correccion:${idCliente}`;
  const [previo] = useState(() => leerEnCurso(clave));
  const [editados, setEditados] = useState<ValoresRegistro>(previo?.editados ?? vigentes);
  const [notas, setNotas] = useState(previo?.notas ?? vigentes.notas ?? '');
  const [motivo, setMotivo] = useState(previo?.motivo ?? '');
  const [problema, setProblema] = useState<string | null>(null);
  const [errorMotivo, setErrorMotivo] = useState<string | undefined>(undefined);
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState<CambioCampo[] | null>(null);

  const cambiar = (parcial: Partial<ValoresRegistro>) =>
    setEditados((anterior) => ({ ...anterior, ...parcial }) as ValoresRegistro);

  const hayCambios =
    Object.keys(
      diferencias(vigentes, { ...editados, notas: notas.trim() || null } as ValoresRegistro),
    ).length > 0 || motivo.trim() !== '';

  useEffect(() => {
    if (guardado) return;
    try {
      if (hayCambios) sessionStorage.setItem(clave, JSON.stringify({ editados, notas, motivo }));
      else sessionStorage.removeItem(clave);
    } catch {
      // Sin almacenamiento de sesión: la corrección dura lo que dure la pantalla.
    }
  }, [clave, editados, notas, motivo, hayCambios, guardado]);

  const { interceptarSalida, hoja } = useSalidaConBorrador(
    hayCambios && !guardado,
    `Lo que lleva corregido de este registro de ${colmena.codigo} se conserva mientras la aplicación siga abierta.`,
  );

  const guardar = async () => {
    setProblema(null);
    const finales = { ...editados, notas: notas.trim() || null } as ValoresRegistro;
    const correcciones = diferencias(vigentes, finales);

    if (Object.keys(correcciones).length === 0) {
      setProblema('No cambió ningún dato. Toque el valor correcto antes de guardar.');
      return;
    }
    if (motivo.trim().length < 3) {
      setErrorMotivo('Toque el motivo de la corrección o escriba cuál en «Otro».');
      document.getElementById('campo-motivoCorreccion')?.scrollIntoView({ block: 'center' });
      return;
    }

    const resultado = validarCorreccion(vigentes, correcciones);
    if (!resultado.valido) {
      setProblema(resultado.mensaje);
      return;
    }

    const enmienda = esquemaEnmienda.safeParse({
      idCliente: nuevoUuid(),
      idClienteOriginal: idCliente,
      motivo: motivo.trim(),
      capturadoEn: new Date().toISOString(),
      correcciones: resultado.correcciones,
    });
    if (!enmienda.success) {
      setProblema(enmienda.error.issues[0]?.message ?? 'La corrección no es válida.');
      return;
    }

    setGuardando(true);
    try {
      await guardarEnmiendaLocal(enmienda.data);
      try {
        sessionStorage.removeItem(clave);
      } catch {
        // Nada que limpiar.
      }
      vibrar(VIBRACION.guardado);
      setGuardado(resultado.cambios);
      window.scrollTo({ top: 0 });
      void sincronizar(obtenerTokenAcceso);
    } catch {
      setProblema('No se pudo guardar en el dispositivo. Revise que tenga espacio libre.');
    } finally {
      setGuardando(false);
    }
  };

  const marco = {
    titulo: `Corregir registro · ${colmena.codigo}`,
    migas: migasRegistro(colmena, 'Corregir registro'),
    identidad: {
      codigo: colmena.codigo,
      apiario: colmena.apiarioNombre,
      tarea: `Corrección de ${ETIQUETAS.tipoRegistro[vigentes.tipo].toLowerCase()}`,
      fecha: formatearFechaHoraCorta(fechaEvento),
    },
  };

  if (guardado) {
    return (
      <MarcoCampo {...marco} navegacion>
        <Confirmacion cambios={guardado} colmena={colmena} />
      </MarcoCampo>
    );
  }

  return (
    <MarcoCampo
      {...marco}
      interceptarSalida={interceptarSalida}
      barra={
        <div className="barra-accion">
          <button
            type="button"
            className="boton boton--primario"
            onClick={() => void guardar()}
            disabled={guardando}
          >
            <IconoCheck />
            {guardando ? 'Guardando…' : 'Guardar corrección'}
          </button>
        </div>
      }
    >
      <Aviso tipo="info" titulo="El registro original no se borra">
        <p>
          {ETIQUETAS.tipoRegistro[vigentes.tipo]} del {formatearFechaHora(fechaEvento)}:{' '}
          {detallesDeValores(vigentes).join(' · ')}. Toque solo lo que hay que cambiar; la
          corrección queda junto al original con su motivo.
        </p>
      </Aviso>

      <CamposCorreccion
        vigentes={vigentes}
        editados={editados}
        cambiar={cambiar}
        notas={notas}
        setNotas={setNotas}
      />

      <OpcionSugerida
        id="motivoCorreccion"
        etiqueta="¿Por qué corrige?"
        ayuda="Obligatorio: queda junto a la corrección."
        sugerencias={MOTIVOS_CORRECCION}
        valor={motivo}
        alCambiar={(v) => {
          setMotivo(v);
          setErrorMotivo(undefined);
        }}
        error={errorMotivo}
        maximo={500}
      />

      {problema ? (
        <Aviso tipo="error" rol="alert">
          <p>{problema}</p>
        </Aviso>
      ) : null}
      {hoja}
    </MarcoCampo>
  );
}

/** Corrección en curso guardada en la sesión, si la hay. */
function leerEnCurso(
  clave: string,
): { editados: ValoresRegistro; notas: string; motivo: string } | null {
  try {
    const crudo = typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem(clave);
    return crudo
      ? (JSON.parse(crudo) as { editados: ValoresRegistro; notas: string; motivo: string })
      : null;
  } catch {
    return null;
  }
}

/**
 * RF-07 · Corregir un registro propio sin modificarlo: se guarda una enmienda
 * con los datos que cambian y el motivo. Funciona sin señal para lo guardado
 * en el dispositivo, como los demás registros de campo.
 */
function Correccion() {
  const parametros = useSearchParams();
  const idCliente = parametros.get('registro') ?? '';
  const colmenaId = parametros.get('colmena') ?? '';
  const enLinea = useEnLinea();
  const { usuario } = useSesion();
  const [remoto, setRemoto] = useState<RegistroVista | null | undefined>(undefined);
  const [errorRemoto, setErrorRemoto] = useState<string | null>(null);

  const local = useLiveQuery(async () => {
    const [registro, enmiendas, colmena] = await Promise.all([
      bdLocal.registros.get(idCliente),
      bdLocal.enmiendas.filter((e) => e.datos.idClienteOriginal === idCliente).toArray(),
      bdLocal.colmenas.get(colmenaId),
    ]);
    return { registro, enmiendas, colmena: colmena ?? null };
  }, [idCliente, colmenaId]);

  // Con señal se consulta el servidor: puede haber correcciones hechas desde
  // otro dispositivo, y los valores vigentes deben incluirlas.
  useEffect(() => {
    if (!enLinea || !idCliente) {
      setRemoto(null);
      return;
    }
    let vigente = true;
    apiJson<RegistroVista>(`/registros/por-cliente/${idCliente}`)
      .then((r) => {
        if (vigente) setRemoto(r);
      })
      .catch((e: unknown) => {
        if (!vigente) return;
        setRemoto(null);
        if (!(e instanceof ErrorApi && e.estado === 404)) {
          setErrorRemoto(e instanceof ErrorApi ? e.message : 'No se pudo consultar el servidor.');
        }
      });
    return () => {
      vigente = false;
    };
  }, [enLinea, idCliente]);

  if (!local || remoto === undefined) {
    return (
      <MarcoCampo
        titulo="Corregir registro"
        migas={[{ etiqueta: 'Apiarios', href: '/' }, { etiqueta: 'Corregir registro' }]}
        listo={false}
      >
        <Esqueleto forma="formulario" />
      </MarcoCampo>
    );
  }

  const elemento = combinar(
    local.registro,
    remoto ?? undefined,
    local.enmiendas,
    usuario?.id ?? null,
  );

  let contenido;
  if (!local.colmena || !elemento) {
    contenido = (
      <EstadoError
        titulo="No se encontró el registro"
        causa={
          (enLinea
            ? 'El registro no está en este teléfono ni en el servidor.'
            : 'Este registro no está guardado en el teléfono. Conéctese a internet para corregirlo.') +
          (errorRemoto ? ` ${errorRemoto}` : '')
        }
      />
    );
  } else if (!elemento.propio) {
    contenido = (
      <Aviso tipo="advertencia" titulo="Solo quien hizo el registro puede corregirlo">
        <p>
          Este registro lo hizo {elemento.registradoPor ?? 'otra persona'}. Si hay un error, avísele
          para que lo corrija.
        </p>
      </Aviso>
    );
  } else if (
    !evaluarVentanaCorreccion({
      fechaEventoOriginal: elemento.fechaEvento,
      capturadaEn: new Date(),
    }).permitida
  ) {
    // RF-07: se corrige lo anotado en la misma visita; el servidor aplica la
    // misma regla, esto solo evita llenar un formulario que sería rechazado.
    contenido = (
      <Aviso tipo="info" titulo="Este registro es de una visita anterior">
        <p>{MENSAJE_VISITA_PREVIA}</p>
      </Aviso>
    );
  } else if (elemento.estado === 'REQUIERE_REVISION') {
    contenido = (
      <Aviso tipo="advertencia" titulo="Este registro no llegó al servidor">
        <p>Resuelva primero su envío en «Envíos».</p>
        <IndicadorEstado estado={elemento.estado} />
      </Aviso>
    );
  } else {
    // La clave es solo el registro: al guardar, la corrección nueva cambia los
    // valores vigentes y no debe desmontar la confirmación.
    return (
      <FormularioCorreccion
        key={idCliente}
        idCliente={idCliente}
        colmena={local.colmena}
        vigentes={elemento.valores}
        fechaEvento={elemento.fechaEvento}
      />
    );
  }

  return (
    <MarcoCampo
      titulo="Corregir registro"
      migas={
        local.colmena
          ? migasRegistro(local.colmena, 'Corregir registro')
          : [{ etiqueta: 'Apiarios', href: '/' }, { etiqueta: 'Corregir registro' }]
      }
      navegacion
    >
      {contenido}
    </MarcoCampo>
  );
}

export default function PaginaCorreccion() {
  return (
    <Protegida rol="REGISTRADOR">
      <Suspense fallback={null}>
        <Correccion />
      </Suspense>
    </Protegida>
  );
}
