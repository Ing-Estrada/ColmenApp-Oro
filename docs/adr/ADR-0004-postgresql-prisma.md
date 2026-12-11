# ADR-0004 · PostgreSQL con Prisma, sin PostGIS

**Estado:** Aceptada · **Fecha:** 2026-12-01

## Contexto

El sistema almacena registros de campo con coordenadas en EPSG:4326 (WGS-84), tal como el cliente especificó en la tabla 7 del formulario. El volumen proyectado es de unas 15 000 filas a dos años. Los requisitos de integridad son exigentes: inmutabilidad, coherencia de columnas por tipo de registro y auditoría de solo inserción.

## Decisión

**PostgreSQL 17** como motor, **Prisma 6** como capa de acceso y generación de migraciones, y **dos columnas `Decimal(9,6)`** para las coordenadas, sin la extensión PostGIS.

## Alternativas consideradas

### Motor de base de datos

**SQLite.** Atractivo por simplicidad operativa y suficiente para el volumen. Descartado por dos razones: 7 escrituras concurrentes durante una sincronización simultánea son incómodas en su modelo de bloqueo, y el cliente necesita respaldo verificable y acceso concurrente desde la PWA de campo y el panel administrativo.

**MySQL o MariaDB.** Viable. Descartado porque PostgreSQL ofrece lo que este sistema específicamente necesita: triggers en PL/pgSQL con la claridad suficiente para expresar la inmutabilidad de forma auditable, restricciones `CHECK` con expresiones complejas, índices parciales, `pg_trgm` para búsqueda tolerante a errores de digitación y `timestamptz` con manejo correcto de zona horaria.

**MongoDB.** Descartado. El modelo relacional del dominio es claro y las garantías de integridad son el requisito central; un almacén documental trasladaría a la aplicación validaciones que el motor relacional hace mejor.

### Capa de acceso

**Prisma.** Elegido por el esquema declarativo que sirve a la vez como documentación del modelo, por las migraciones versionadas y por el cliente tipado que se integra con el TypeScript estricto del resto del proyecto.

**TypeORM.** Descartado: los decoradores dispersan el modelo entre archivos de entidad y su historial de migraciones es menos predecible.

**SQL directo con una capa fina.** Descartado para el caso general, aunque las reglas de integridad **sí** se escriben en SQL a mano, porque Prisma no modela triggers ni restricciones `CHECK`. Esta mezcla es deliberada: Prisma gobierna la estructura y las consultas; el SQL manual gobierna las reglas que deben vivir en el motor.

### Representación de coordenadas

**PostGIS con `geography(Point, 4326)`.** Descartado. El sistema registra puntos y los muestra; no realiza consultas espaciales —no hay intersecciones, polígonos, ni búsquedas por proximidad en el conjunto de requisitos—. La única operación geométrica es la distancia entre dos puntos para detectar un registro hecho lejos del apiario esperado, y se resuelve con la fórmula del semiverseno en `packages/shared/src/dominio/geolocalizacion.ts`. Añadir PostGIS supondría una extensión que el administrador tendría que mantener al actualizar, sin beneficio actual.

**Punto flotante de doble precisión.** Descartado frente a `Decimal`. Con `double precision`, el valor almacenado puede no ser exactamente el capturado, y en un registro inmutable y auditable conviene que lo leído sea idéntico a lo escrito. `Decimal(9,6)` da una resolución de unos 0,11 m, muy por encima de la precisión real del GPS de un teléfono.

## Consecuencias

**Favorables**

- Las reglas de negocio centrales residen en el motor y son verificables con un script de 13 pruebas.
- Índices parciales y de trigrama atienden las consultas de reportes y la búsqueda tolerante a errores sin penalizar la escritura en campo.
- `timestamptz` evita que un cambio de configuración del servidor desplace el historial.
- El esquema de Prisma funciona como documentación viva del modelo.

**Desfavorables**

- El modelo queda repartido entre el esquema de Prisma y una migración SQL manual. Mitigación: la migración está comentada en detalle y `docs/03-modelo-de-datos.md` explica la división.
- Los triggers son invisibles desde el cliente de Prisma: un `UPDATE` emitido por error falla en tiempo de ejecución, no en compilación. Mitigación: la matriz de permisos no concede el permiso y las pruebas lo verifican.
- Operar PostgreSQL exige más del administrador que SQLite. Mitigación: `docs/07-despliegue-y-operacion.md` documenta respaldo, restauración y actualización paso a paso.

## Condiciones de revisión

1. Si aparecen requisitos espaciales reales —zonas de pastoreo, radio de influencia entre apiarios, mapas de densidad—, incorporar PostGIS. La migración es sencilla: una columna generada `geography` derivada de las dos existentes.
2. Si el volumen crece más de dos órdenes de magnitud, revisar la estrategia de particionamiento por fecha.
