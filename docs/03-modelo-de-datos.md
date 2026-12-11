# Modelo de datos

Esquema fuente: [`apps/api/prisma/schema.prisma`](../apps/api/prisma/schema.prisma)
Reglas de integridad: [`apps/api/prisma/migrations/20261201120000_integridad_e_inmutabilidad/migration.sql`](../apps/api/prisma/migrations/20261201120000_integridad_e_inmutabilidad/migration.sql)
Verificación: [`apps/api/prisma/pruebas/integridad.sql`](../apps/api/prisma/pruebas/integridad.sql)

## 1. Diagrama de entidades

```
┌──────────┐        ┌──────────┐        ┌───────────────────┐
│ Apiario  │1──────*│ Colmena  │1──────*│  RegistroCampo    │
└────┬─────┘        └────┬─────┘        │  (INMUTABLE)      │
     │                   │              │  tipo:            │
     │1                  │              │   DIAGNOSTICO     │
     │                   │              │   COSECHA         │
     *                   │              │   SANIDAD         │
┌──────────┐             │              └─────┬──────┬──────┘
│  Visita  │1────────────┼────────────────────┘      │1
│(INMUTABLE)│            │                           │
└────┬─────┘             │                           *
     │                   │                    ┌──────────────┐
     │                   │                    │  Enmienda    │
     │                   │                    │ (INMUTABLE)  │
     │                   │                    └──────┬───────┘
     │*                  │*                          │*
     │                   │                           │
┌────┴───────────────────┴───────────────────────────┴────┐
│                        Usuario                          │
│                 (REGISTRADOR | ADMINISTRADOR)           │
└────┬──────────────────────────┬─────────────────────────┘
     │*                         │*
┌────┴──────────────┐   ┌───────┴──────────────┐
│ SesionRefresco    │   │ BitacoraAuditoria    │
└───────────────────┘   │ (SOLO INSERCIÓN)     │
                        └──────────────────────┘
        ┌────────────────────┐
        │ TareaProgramada    │ ──► Apiario o Colmena (exactamente uno)
        └────────────────────┘
```

## 2. Decisión: una tabla para los tres tipos de registro

El formulario describe tres registros con campos distintos. Hay dos formas de modelarlo.

**Tres tablas separadas** sería la opción ortodoxa: cada una con exactamente sus columnas, sin nulos. Pero el caso de uso dominante del cliente es la línea de tiempo de una colmena —«qué le hice» y «qué tocaba hacerle»—, que con tres tablas exige una unión de tres consultas ordenadas por fecha, y complica la exportación a XLSX, que es criterio de aceptación.

**Una tabla con columnas opcionales por tipo** (herencia de tabla única) es la elegida. El riesgo evidente es la incoherencia: nada impediría una fila de cosecha con temperamento de abejas. Ese riesgo se neutraliza con restricciones `CHECK` que la base de datos verifica en cada inserción:

| Restricción                         | Qué garantiza                                                                                                      |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `chk_registro_diagnostico_completo` | Un diagnóstico trae estado de cámara, cuadros, postura, reservas y temperamento                                    |
| `chk_registro_cosecha_completo`     | Una cosecha trae producto y cantidad positiva; el tipo de miel es obligatorio para miel y prohibido para los demás |
| `chk_registro_sanidad_completo`     | Una sanidad trae producto aplicado, motivo, dosis positiva y unidad                                                |
| `chk_registro_sin_campos_ajenos`    | Los campos de otro tipo permanecen nulos                                                                           |
| `chk_registro_coordenadas`          | Las coordenadas son válidas en EPSG:4326 o ambas nulas                                                             |

Las pruebas 5 a 8 de `integridad.sql` verifican cada una. La alternativa completa está en [ADR-0003](adr/ADR-0003-registros-inmutables.md).

## 3. Inmutabilidad

Cuatro tablas rechazan `UPDATE` y `DELETE` mediante triggers: `registro_campo`, `visita`, `enmienda` y `bitacora_auditoria`.

La única excepción es la columna `ubicacion_verosimil` de `registro_campo`. Se deriva en el servidor comparando la coordenada contra el territorio nacional y no es una observación del apicultor, por lo que debe poder recalcularse si se ajusta el polígono de referencia. El trigger compara la fila completa excluyendo esa columna:

```sql
IF (to_jsonb(NEW) - 'ubicacion_verosimil') IS DISTINCT FROM
   (to_jsonb(OLD) - 'ubicacion_verosimil') THEN
  RAISE EXCEPTION 'El registro % es inmutable...'
```

Las enmiendas también son inmutables: una enmienda editable reabriría exactamente la puerta que la inmutabilidad cierra.

## 4. Las tres marcas temporales de un registro

Un registro de campo tiene tres fechas distintas, y confundirlas produce informes erróneos:

| Columna        | Significado                                     | Quién la fija                            |
| -------------- | ----------------------------------------------- | ---------------------------------------- |
| `fecha_evento` | Cuándo ocurrió el hecho en la colmena           | El apicultor (editable en el formulario) |
| `capturado_en` | Cuándo el dispositivo guardó el dato localmente | El dispositivo                           |
| `creado_en`    | Cuándo el servidor recibió el dato              | El servidor                              |

La diferencia entre `capturado_en` y `creado_en` mide el rezago de sincronización y es un indicador operativo útil: un rezago creciente señala problemas de conectividad en un apiario concreto.

Los informes bimensuales se agrupan siempre por `fecha_evento`, nunca por `creado_en`: una jornada de campo del viernes que se sincroniza el lunes pertenece al viernes.

Todas las columnas temporales son `timestamptz`: el dato se almacena en UTC y se presenta en `America/Bogota`. Usar `timestamp` sin zona haría que un cambio de configuración del servidor desplazara silenciosamente el historial completo.

## 5. Precisión numérica

| Dato               | Tipo                    | Razón                                                                                                                                                                      |
| ------------------ | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Latitud y longitud | `Decimal(9,6)`          | Seis decimales equivalen a ~0,11 m, precisión superior a la del GPS de un teléfono. Se usa decimal y no flotante para que el valor almacenado sea exactamente el capturado |
| Cantidad cosechada | `Decimal(8,3)`          | Gramos de resolución sobre cosechas de hasta 99 999 kg                                                                                                                     |
| Dosis              | `Decimal(10,3)`         | Cubre desde mililitros hasta kilogramos sin cambiar de tipo                                                                                                                |
| Número de cuadros  | `Int` con `CHECK 0..40` | Es un conteo; un valor superior a 40 indica error de digitación                                                                                                            |

## 6. Políticas de borrado

Ninguna relación histórica usa `CASCADE`:

| Relación                    | Política   | Razón                                                                                           |
| --------------------------- | ---------- | ----------------------------------------------------------------------------------------------- |
| Colmena → Apiario           | `RESTRICT` | Borrar un apiario con colmenas perdería el historial                                            |
| RegistroCampo → Colmena     | `RESTRICT` | Una colmena con historial no se borra; se marca `PERDIDA` o `TRASLADADA`                        |
| Enmienda → RegistroCampo    | `RESTRICT` | La cadena de correcciones debe permanecer completa                                              |
| BitacoraAuditoria → Usuario | `SET NULL` | El asiento sobrevive al retiro del usuario; se conserva el hecho aunque el actor se dé de baja  |
| TareaProgramada → Colmena   | `CASCADE`  | Una tarea pendiente sobre una colmena inexistente no tiene sentido; no es información histórica |

El ciclo de vida de una colmena se expresa con el enum `EstadoColmena` (`ACTIVA`, `DEBIL`, `EN_RECUPERACION`, `PERDIDA`, `TRASLADADA`), no con borrado físico.

## 7. Índices

| Índice                                    | Consulta que atiende                                              |
| ----------------------------------------- | ----------------------------------------------------------------- |
| `(colmena_id, fecha_evento DESC)`         | Línea de tiempo de una colmena (RF-09), la consulta más frecuente |
| `(tipo, fecha_evento DESC)`               | Los tres informes bimensuales (RF-05)                             |
| `(registrado_por_id, fecha_evento DESC)`  | Filtro por responsable (RF-04)                                    |
| `idx_registro_cosecha_producto` (parcial) | Colmenas más productoras por producto (RF-12)                     |
| `idx_colmena_codigo_trgm` (GIN)           | Búsqueda por código con errores de digitación en campo            |
| `idx_registro_notas_trgm` (GIN, parcial)  | Búsqueda en texto libre de notas (RF-04)                          |

Los índices parciales y de trigrama se limitan a las filas que los necesitan, de modo que la escritura en campo —la operación crítica— no se penaliza.

## 8. Volumetría y retención

Proyección a dos años con las cifras declaradas por el cliente (200 colmenas, visita cada 20 días):

| Tabla                | Filas estimadas |
| -------------------- | --------------- |
| `registro_campo`     | ~11 000         |
| `visita`             | ~400            |
| `colmena`            | 200–400         |
| `bitacora_auditoria` | ~25 000         |

Volumen total estimado por debajo de 100 MB. La retención declarada es de un año; el asunto abierto n.º 7 del SRS consulta si al cumplirse los datos se eliminan o se archivan en un histórico consultable. Hasta su resolución **no se purga nada**: eliminar es irreversible y la duda se resuelve conservando.
