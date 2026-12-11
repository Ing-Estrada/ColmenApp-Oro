'use client';

import {
  type AsientoAuditoriaVista,
  ETIQUETAS,
  ETIQUETAS_CAMPO,
  type Pagina,
} from '@colmenapp/shared';
import { useEffect, useState } from 'react';
import { Aviso, PantallaCarga } from '@/componentes/estado';
import { ErrorApi, apiJson, consulta } from '@/lib/api';
import { formatearFechaHora } from '@/lib/formato';

const ACCIONES: Record<string, string> = {
  INICIO_SESION: 'Inicio de sesión',
  INICIO_SESION_FALLIDO: 'Intento de ingreso fallido',
  CIERRE_SESION: 'Cierre de sesión',
  CREACION: 'Creación',
  ENMIENDA: 'Corrección',
  ACTUALIZACION: 'Actualización',
  EXPORTACION: 'Exportación a Excel',
  CAMBIO_CONTRASENA: 'Cambio de contraseña',
  INTENTO_MODIFICACION_BLOQUEADO: 'Intento de modificación bloqueado',
};

const ENTIDADES: Record<string, string> = {
  usuario: 'Usuario',
  lote_sincronizacion: 'Envío desde dispositivo',
  registro_campo: 'Registros de campo',
  tarea_programada: 'Actividad',
  apiario: 'Apiario',
  colmena: 'Colmena',
};

/** Campos de apiarios, colmenas y usuarios, para «Cambió: …». */
const CAMPOS_ADMINISTRACION: Record<string, string> = {
  nombre: 'Nombre',
  vereda: 'Vereda',
  municipio: 'Municipio',
  departamento: 'Departamento',
  latitud: 'Latitud',
  longitud: 'Longitud',
  altitudMetros: 'Altitud',
  activo: 'Activo',
  codigo: 'Código',
  apiarioId: 'Apiario (traslado)',
  estado: 'Estado',
  instaladaEn: 'Fecha de instalación',
  origen: 'Origen',
  nombreCompleto: 'Nombre completo',
  telefono: 'Teléfono',
  rol: 'Rol',
};

const MOTIVOS: Record<string, string> = {
  reutilizacion_token_refresco: 'Sesiones cerradas por uso sospechoso del token',
  restablecimiento_por_administrador: 'Restablecida por el administrador',
  cambio_por_el_propio_usuario: 'Cambiada por el propio usuario',
  cambio_contrasena_con_actual_incorrecta: 'Intento de cambio con la contraseña actual incorrecta',
  cierre_remoto_por_administrador: 'Cierre remoto por el administrador',
};

function cantidad(valor: unknown, singular: string, plural: string): string {
  const n = typeof valor === 'number' ? valor : 0;
  return `${String(n)} ${n === 1 ? singular : plural}`;
}

/** Estado de colmena o de actividad, y rol, en español. */
function etiqueta(valor: unknown): string {
  const clave = String(valor);
  const catalogos: Record<string, string>[] = [
    ETIQUETAS.estadoColmena,
    ETIQUETAS.estadoTarea,
    ETIQUETAS.rol,
  ];
  for (const c of catalogos) if (c[clave]) return c[clave];
  return clave;
}

function describirDetalle(a: AsientoAuditoriaVista): string {
  const d = a.detalle as Record<string, unknown> | null;
  if (!d)
    return a.entidad === 'usuario' && a.entidadId && a.accion === 'INICIO_SESION_FALLIDO'
      ? `Usuario: ${a.entidadId}`
      : '';
  if (a.entidad === 'lote_sincronizacion') {
    return [
      cantidad(d['aceptados'], 'aceptado', 'aceptados'),
      cantidad(d['duplicados'], 'repetido', 'repetidos'),
      cantidad(d['rechazados'], 'rechazado', 'rechazados'),
    ].join(', ');
  }
  if (a.accion === 'EXPORTACION') return cantidad(d['filas'], 'fila exportada', 'filas exportadas');
  if (d['estadoNuevo'])
    return `Estado: ${etiqueta(d['estadoAnterior'])} → ${etiqueta(d['estadoNuevo'])}`;
  if (d['rolNuevo']) return `Rol: ${etiqueta(d['rolAnterior'])} → ${etiqueta(d['rolNuevo'])}`;
  if (typeof d['motivo'] === 'string') {
    const motivo = MOTIVOS[d['motivo']] ?? d['motivo'];
    return typeof d['usuario'] === 'string' ? `${motivo} (${d['usuario']})` : motivo;
  }
  if (d['origen'] === 'importacion') {
    const quien =
      typeof d['codigo'] === 'string' ? `Colmena ${d['codigo']}` : `Apiario ${String(d['nombre'])}`;
    const fila = typeof d['fila'] === 'number' ? `, fila ${String(d['fila'])}` : '';
    return `${quien} importada de «${String(d['archivo'])}» (hoja ${String(d['hoja'])}${fila})`;
  }
  if (typeof d['codigo'] === 'string') return `Colmena ${d['codigo']}`;
  if (typeof d['nombre'] === 'string') return `Apiario ${d['nombre']}`;
  if (typeof d['activo'] === 'boolean') return d['activo'] ? 'Activado' : 'Desactivado';
  if (Array.isArray(d['campos'])) {
    const campos = (d['campos'] as unknown[]).map(
      (c) => ETIQUETAS_CAMPO[String(c)] ?? CAMPOS_ADMINISTRACION[String(c)] ?? String(c),
    );
    return a.accion === 'ENMIENDA'
      ? `Corrigió: ${campos.join(', ')}`
      : `Cambió: ${campos.join(', ')}`;
  }
  if (typeof d['usuario'] === 'string') return `Usuario ${d['usuario']}`;
  return '';
}

/** Bitácora de auditoría (RF-16, CA-06): quién hizo qué y cuándo. */
export default function PaginaAuditoria() {
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState<Pagina<AsientoAuditoriaVista> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Bitácora · ColmenApp Oro';
  }, []);

  useEffect(() => {
    apiJson<Pagina<AsientoAuditoriaVista>>(`/auditoria${consulta({ pagina })}`)
      .then(setDatos)
      .catch((e: unknown) => setError(e instanceof ErrorApi ? e.message : 'No se pudo cargar.'));
  }, [pagina]);

  const totalPaginas = datos ? Math.max(1, Math.ceil(datos.total / datos.porPagina)) : 1;

  return (
    <main id="contenido" className="contenido">
      <div className="pila pila--compacta">
        <h2>Bitácora de auditoría</h2>
        <p className="texto-suave">
          Cada ingreso, envío de registros, exportación y cambio queda asentado aquí. La bitácora no
          se puede modificar.
        </p>
      </div>

      {error ? (
        <Aviso tipo="error" rol="alert">
          <p>{error}</p>
        </Aviso>
      ) : null}

      {!datos ? (
        error ? null : (
          <PantallaCarga />
        )
      ) : (
        <>
          <div className="tabla-contenedor">
            <table className="tabla">
              <caption className="solo-lectores">
                Asientos de la bitácora, del más reciente al más antiguo
              </caption>
              <thead>
                <tr>
                  <th scope="col">Fecha y hora</th>
                  <th scope="col">Quién</th>
                  <th scope="col">Acción</th>
                  <th scope="col">Sobre</th>
                  <th scope="col">Detalle</th>
                  <th scope="col">Dirección IP</th>
                </tr>
              </thead>
              <tbody>
                {datos.elementos.map((a) => (
                  <tr key={a.id}>
                    <td className="sin-salto">{formatearFechaHora(a.creadoEn)}</td>
                    <td>{a.actor ?? '—'}</td>
                    <td
                      className={
                        a.accion === 'INICIO_SESION_FALLIDO' ||
                        a.accion === 'INTENTO_MODIFICACION_BLOQUEADO'
                          ? 'texto-error'
                          : undefined
                      }
                    >
                      {ACCIONES[a.accion] ?? a.accion}
                    </td>
                    <td>{ENTIDADES[a.entidad] ?? a.entidad}</td>
                    <td>{describirDetalle(a)}</td>
                    <td>{a.direccionIp ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <nav className="paginacion" aria-label="Páginas de la bitácora">
            <button
              type="button"
              className="boton"
              disabled={pagina <= 1}
              onClick={() => setPagina((p) => p - 1)}
            >
              Más recientes
            </button>
            <span>
              Página {pagina} de {totalPaginas} · {datos.total} asientos
            </span>
            <button
              type="button"
              className="boton"
              disabled={pagina >= totalPaginas}
              onClick={() => setPagina((p) => p + 1)}
            >
              Más antiguos
            </button>
          </nav>
        </>
      )}
    </main>
  );
}
