# ADR-0005 · Contratos de validación compartidos con Zod

**Estado:** Aceptada · **Fecha:** 2026-12-01

## Contexto

El sistema valida los mismos datos en dos lugares con propósitos distintos:

- **En la PWA**, antes de escribir en IndexedDB. La validación tiene que ocurrir ahí porque el apicultor está frente a la colmena abierta: un rechazo del servidor horas después, ya en la oficina, es inútil.
- **En la API**, antes de persistir. Nunca se confía en el cliente.

Si cada extremo declara sus propias reglas, aparece una clase de defecto específica: el cliente acepta un dato que el servidor rechaza —y el registro queda atrapado en la cola— o el cliente rechaza algo que el servidor aceptaría, y el apicultor no puede registrar lo que vio.

## Decisión

Un paquete del monorepo, **`packages/shared`**, declara con **Zod** todos los esquemas de validación, catálogos de dominio y tipos. Lo consumen la API y la PWA. Ninguno de los dos declara reglas de validación propias.

## Alternativas consideradas

### Duplicar las reglas en cada extremo

**Descartada.** Es la fuente exacta del defecto descrito. Además, toda regla de negocio tendría que recordarse en dos lugares al cambiar.

### Generar tipos del cliente desde OpenAPI

Describir la API con OpenAPI y generar un cliente tipado.

**Descartada como mecanismo principal.** Transporta la **forma** de los datos, pero no las **reglas**: un esquema OpenAPI no expresa que el tipo de miel es obligatorio cuando el producto es miel y prohibido cuando no lo es. El cliente generado conocería los campos y no las restricciones, de modo que el formulario de campo seguiría necesitando su propia validación. La API **sí** publica OpenAPI, pero para documentación, no como fuente de verdad.

### Validar únicamente en el servidor

**Descartada.** Incompatible con la operación sin conexión: en campo no hay servidor al que preguntar.

### class-validator con decoradores

El enfoque idiomático de NestJS.

**Descartada.** Los decoradores requieren `experimentalDecorators` y metadatos de reflexión, lo que complica su uso en el cliente. Zod funciona igual en ambos entornos, infiere los tipos de TypeScript desde el esquema —en lugar de exigir que se declaren dos veces— y permite expresar reglas cruzadas entre campos con naturalidad.

## Consecuencias

**Favorables**

- Una sola definición de cada regla. Cambiarla rompe la compilación en ambos extremos, que es el momento correcto para enterarse.
- Los tipos se derivan del esquema con `z.infer`, de modo que no pueden desincronizarse del validador.
- Las reglas de dominio se prueban en aislamiento, sin levantar la API ni la base de datos: `packages/shared/src/dominio/__pruebas__/`.
- Los catálogos cerrados habilitan directamente la interfaz de campo sin teclado, que es un requisito de usabilidad (RNF-01).

**Desfavorables**

- Añade un paquete al monorepo y un paso de compilación previo a la API y la PWA. Turborepo lo gestiona, pero el grafo de dependencias deja de ser trivial.
- Las reglas que necesitan consultar la base de datos —por ejemplo, que la colmena exista— no pueden vivir aquí. Residen en la capa de aplicación de la API, y la frontera entre ambos tipos de validación debe respetarse para que el paquete compartido siga siendo puro.

## Lección aprendida durante la implementación

La primera versión del esquema aplicaba la regla cruzada de cosecha con `.superRefine()` encadenado al objeto. Como `z.discriminatedUnion` solo admite `ZodObject`, armar la unión obligaba a desenvolver el esquema con `.innerType()`, lo que **desactivaba silenciosamente la regla** en ese camino de validación: precisamente el que usan la cola de sincronización y el borde de la API. Los tipos compilaban y las pruebas del esquema individual pasaban.

La corrección fue extraer la regla a una función reutilizable, aplicarla tanto al esquema individual como a la unión, y añadir una prueba de regresión que valida por la unión y no solo por el esquema suelto.

Vale la pena dejarlo asentado: una validación que se desactiva en silencio es peor que una ausente, porque el sistema parece estar protegido. La restricción `CHECK` equivalente en la base de datos (`chk_registro_cosecha_completo`) es la segunda barrera que habría atrapado el dato de todos modos, y es una razón más para no confiar la integridad a una sola capa.

## Condiciones de revisión

1. Si la API llegara a ser consumida por clientes de terceros, el contrato OpenAPI tendría que ganar peso como fuente de verdad del transporte, manteniendo Zod para las reglas.
2. Si el paquete compartido empieza a necesitar acceso a datos, es señal de que una regla está en la capa equivocada.
