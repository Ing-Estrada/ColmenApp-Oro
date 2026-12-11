# Arquitectura

## 1. Fuerzas que determinan el diseño

La arquitectura no se eligió por preferencia tecnológica, sino por tres restricciones del contexto operativo que, combinadas, descartan la mayoría de las alternativas convencionales:

1. **El trabajo ocurre donde puede no haber red.** Un sistema que requiera conexión para escribir es inservible en el apiario, y perder un registro obliga a repetir un desplazamiento.
2. **Las manos están ocupadas y enguantadas.** La interfaz debe funcionar con toques imprecisos y sin teclado.
3. **El valor del sistema es la trazabilidad, no el volumen.** Son 7 usuarios y unas 15 000 filas a dos años. La complejidad está en las garantías, no en la escala.

## 2. Estilo arquitectónico

**Monolito modular con cliente offline-first.**

Se descartó explícitamente una arquitectura de microservicios: con 7 usuarios concurrentes introduciría latencia de red interna, consistencia eventual y complejidad operativa sin resolver ningún problema existente. La asociación no contratará soporte posterior a la entrega, lo que convierte la simplicidad operativa en un requisito y no en una preferencia. La decisión y las condiciones que la revertirían están en [ADR-0001](adr/ADR-0001-monolito-modular.md).

Dentro del monolito, la organización sigue **arquitectura limpia por capas**, de modo que las reglas de dominio no dependan de NestJS ni de Prisma:

```
apps/api/src/
├── dominio/            Entidades y reglas de negocio puras.
│                       Sin imports de NestJS, Prisma ni HTTP.
├── aplicacion/         Casos de uso que orquestan el dominio.
│                       Dependen de puertos, no de implementaciones.
├── infraestructura/    Prisma, Argon2, ExcelJS, JWT.
│                       Implementa los puertos de la capa de aplicación.
└── presentacion/       Controladores HTTP, guardas, filtros, OpenAPI.
                        Traduce peticiones a casos de uso.
```

La dirección de las dependencias es siempre hacia dentro. Una regla como «un registro de campo es inmutable» vive en `dominio/` y puede probarse sin levantar la aplicación ni la base de datos.

## 3. Vista de componentes

| Componente                | Responsabilidad                                               | Tecnología                                   |
| ------------------------- | ------------------------------------------------------------- | -------------------------------------------- |
| **PWA de campo**          | Captura de registros, cola local, consulta sin red            | Next.js 15, React 19, Dexie, Serwist         |
| **Panel administrativo**  | Reportes, programación de actividades, exportación, auditoría | Misma aplicación, rutas restringidas por rol |
| **API**                   | Autorización, validación, persistencia, generación de XLSX    | NestJS 11                                    |
| **Base de datos**         | Almacenamiento con integridad e inmutabilidad                 | PostgreSQL 17                                |
| **Contratos compartidos** | Esquemas de validación y tipos de dominio                     | `packages/shared`, Zod                       |

## 4. El contrato compartido como pieza arquitectónica

`packages/shared` no es una carpeta de utilidades: es la frontera de corrección del sistema. Toda validación de entrada —desde el número de cuadros de una colmena hasta la regla de que el tipo de miel solo aplica cuando el producto es miel— se declara allí una sola vez y la consumen tanto el formulario de la PWA como el borde de la API.

La consecuencia práctica: no existe la clase de defecto en que el cliente acepta un dato que el servidor rechaza, o viceversa. Y un cambio de regla rompe la compilación en ambos extremos en lugar de fallar en tiempo de ejecución.

## 5. Decisión clave: inmutabilidad en tres capas

La prohibición de modificar una visita previa se hace cumplir en tres niveles independientes, porque es la regla de negocio central del sistema:

| Capa          | Mecanismo                                                          | Qué protege                                                                   |
| ------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Interfaz      | No existe pantalla de edición de registros                         | Al usuario de un error accidental                                             |
| Aplicación    | La matriz de permisos no concede `registro:modificar` a ningún rol | Contra una ruta mal protegida                                                 |
| Base de datos | Triggers que rechazan `UPDATE` y `DELETE`                          | Contra un defecto de código, un script ad hoc o una consola de administración |

La tercera capa es la que da la garantía real, y está verificada por `apps/api/prisma/pruebas/integridad.sql`.

## 6. Flujo de un registro de campo

```
1. El apicultor abre la colmena y toca «Nuevo diagnóstico».
2. La PWA genera un UUID local y captura el GPS en segundo plano.
3. El apicultor selecciona los valores tocando opciones grandes.
4. Al confirmar, el registro se escribe en IndexedDB y se muestra
   «Guardado» —aunque no haya red. Aquí termina la interacción.
5. El trabajador de sincronización envía el lote cuando hay conexión.
6. La API valida con el esquema compartido, calcula la verosimilitud de la
   coordenada, persiste y asienta la auditoría.
7. La respuesta marca cada elemento como ACEPTADO o DUPLICADO y la cola
   local los retira.
```

El paso 4 es el punto donde la arquitectura cumple su promesa: la confirmación al usuario no depende de la red.

## 7. Atributos de calidad y cómo se obtienen

| Atributo (ISO/IEC 25010) | Táctica arquitectónica                                                                |
| ------------------------ | ------------------------------------------------------------------------------------- |
| Tolerancia a fallos      | Escritura local autoritativa; cola con reintento exponencial e idempotencia           |
| Integridad               | Triggers de inmutabilidad, restricciones CHECK por tipo, claves foráneas restrictivas |
| Auditabilidad            | Bitácora de solo inserción con huella criptográfica del payload                       |
| Usabilidad               | Catálogos cerrados que eliminan la escritura libre; objetivos táctiles amplios        |
| Mantenibilidad           | Contrato único compartido; dependencias dirigidas hacia el dominio                    |
| Portabilidad             | PWA instalable; despliegue en contenedores                                            |

## 8. Lo que esta arquitectura deliberadamente no hace

- **No escala horizontalmente sin trabajo adicional.** La API es sin estado y podría replicarse, pero no hay balanceador ni sesiones distribuidas previstas. No se necesitan para 7 usuarios.
- **No resuelve conflictos de escritura concurrente.** No los tiene: los registros son inmutables y cada uno nace con un identificador único de dispositivo.
- **No usa PostGIS.** El sistema registra puntos, no realiza consultas espaciales. Ver [ADR-0004](adr/ADR-0004-postgresql-prisma.md).
- **No sincroniza fotos ni videos.** El cliente los toma hoy, pero no los pidió en el formulario. Está previsto en la hoja de ruta como extensión.
