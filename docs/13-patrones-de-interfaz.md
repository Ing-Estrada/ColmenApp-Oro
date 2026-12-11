# Patrones de la interfaz de campo

Cómo se construye una pantalla de campo en ColmenApp Oro: qué componente usar en cada caso y qué reglas no se rompen. Es para quien mantenga la PWA. La guía de estilo ([`08-guia-de-estilo-ui.md`](08-guia-de-estilo-ui.md)) dice cómo se ve la interfaz; este documento dice cómo se arma. El porqué de cada regla está en la auditoría ([`11-auditoria-ux.md`](11-auditoria-ux.md)), la estructura de pantallas en el mapa ([`12-mapa-de-navegacion.md`](12-mapa-de-navegacion.md)) y lo medido en la verificación ([`14-verificacion-ux.md`](14-verificacion-ux.md)).

> Se usa de pie, al sol, con guantes de apicultura, una mano ocupada y, casi siempre, sin señal.

## 1. Antes de abrir un cambio

- [ ] La pantalla va dentro de `MarcoCampo`: identidad, migas y envío arriba; la acción principal abajo.
- [ ] Toda captura usa `useBorrador`. Nunca se llama `completarBorrador` ni `descartarBorrador` directamente.
- [ ] Lo destructivo pide confirmación en una hoja y ofrece «Deshacer» durante 5 s.
- [ ] Solo se animan `transform` y `opacity`, con los tokens de duración y curva.
- [ ] No hay colores, tamaños, espacios, radios ni duraciones literales: la prueba `tokens` falla si los hay.
- [ ] Si es una pantalla de campo nueva, está en `RUTAS_DE_CAMPO` (`apps/pwa/next.config.ts`). Si no, no abre ni se navega sin red.
- [ ] El nombre accesible de cada control contiene su texto visible.
- [ ] `pnpm --filter @colmenapp/pwa test` pasa, y la prueba de punta a punta cubre el flujo nuevo.

## 2. El marco de campo

`MarcoCampo` (`src/componentes/marco-campo.tsx`) divide toda pantalla de campo en tres zonas:

| Zona                          | Qué va                                                                                                               | Qué no va                                          |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Arriba                        | Migas y botón de volver, estado de envío, identidad de la colmena, aviso «Sin conexión»                              | Acciones principales: con el pulgar no se alcanzan |
| Centro                        | El contenido                                                                                                         | —                                                  |
| Abajo, fijo (zona del pulgar) | `barra` (acciones de un formulario) o `accionFija` (la acción principal de la pantalla) sobre la navegación inferior | Acciones destructivas                              |

| Propiedad           | Para qué                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------ |
| `titulo`            | Título de la pestaña y `<h1>` para lectores de pantalla                                    |
| `migas`             | Ruta jerárquica; el último nivel va sin `href`                                             |
| `identidad`         | Código, apiario, fecha y tarea; obligatoria en toda captura                                |
| `barra`             | Barra de acción de un formulario; reemplaza la navegación inferior                         |
| `accionFija`        | Acción principal de una pantalla de consulta («Inspeccionar BO-2007»), sobre la navegación |
| `navegacion`        | Muestra la navegación inferior: Apiarios, Actividades, Envíos, Cuenta                      |
| `alPie`             | Apoya el contenido abajo, en tareas lineales cortas                                        |
| `listo`             | `true` cuando los datos ya están: entonces se restaura el desplazamiento                   |
| `interceptarSalida` | Permite a un formulario pedir confirmación antes de salir por las migas                    |

El marco publica la altura del pie como `--alto-pie`, para que el contenido y los avisos temporales no queden debajo.

```tsx
<MarcoCampo
  titulo={`Colmena ${codigo}`}
  migas={[
    { etiqueta: 'Apiarios', href: '/' },
    { etiqueta: apiario, href: `/apiario?id=${apiarioId}` },
    { etiqueta: codigo },
  ]}
  identidad={{ codigo, apiario }}
  navegacion
  listo={datos !== undefined}
  accionFija={
    <EnlaceCampo href={inspeccionar} className="boton boton--primario">
      Inspeccionar
    </EnlaceCampo>
  }
>
  …
</MarcoCampo>
```

## 3. Migas y pasos: dos indicadores distintos

- **Migas = dónde estoy** en la jerarquía: Apiarios › Apiario › Colmena › Inspección. En el teléfono, `Migas` muestra solo el nivel actual y su padre, y resume el resto en «…». El botón de volver nombra el destino: «Volver a BO-2007».
- **Pasos = cuánto falta** dentro de una tarea lineal: `IndicadorPasos` muestra «Paso 3 de 6 · Postura» y una barra de progreso. Los pasos nunca se mezclan con las migas.
- **Volver es jerárquico:** va al padre, no a la pantalla anterior del historial. Dentro de la inspección, cada paso es una entrada del historial: el gesto atrás del sistema retrocede un paso y no saca del formulario.

## 4. Identidad de la colmena

Registrar en la colmena equivocada es el error más caro del dominio (UX-01). Por eso:

- Toda captura pasa `identidad` al marco: el código, el apiario y la fecha se ven siempre.
- El botón final nombra la colmena: «Guardar en BO-2007». El código va en `<span className="sin-salto">` para que no se parta en el guion.
- La tarjeta de la colmena y la franja de identidad comparten el elemento visual del código (ver la sección 9).

## 5. Borradores, salida y reanudación

`useBorrador(colmenaId, tipo)` (`src/lib/borradores.ts`) es la única puerta para escribir lo capturado:

| Función                        | Cuándo                                                         |
| ------------------------------ | -------------------------------------------------------------- |
| `guardar(valores, paso)`       | De inmediato: al elegir una opción o al avanzar de paso        |
| `guardarPronto(valores, paso)` | Tras 400 ms sin cambios: texto que se escribe o se dicta       |
| `completar(registro)`          | Convertir el borrador en registro de la cola de envío          |
| `descartar()`                  | Borrar el borrador; devuelve lo borrado para «Deshacer»        |
| `fijarCoordenadas(c)`          | Primera lectura buena del GPS; las siguientes no la reemplazan |

**`completar` y `descartar` cancelan el guardado en espera y no admiten más** (UX-24). Antes, la nota dictada justo antes de «Guardar» revivía el borrador de un registro ya guardado, y Apiarios ofrecía «Continuar» algo terminado. Si el registro no se pudo guardar (por ejemplo, sin espacio), el borrador sigue y vuelve a guardar lo último capturado.

Reglas de salida y reanudación:

1. Salir a mitad por una miga o por volver pide confirmar: `useSalidaConBorrador(activa, descripcion)` devuelve `interceptarSalida` (para el marco) y `hoja` (la hoja «¿Salir de este registro?»).
2. Al salir sin terminar, incluido el gesto del sistema, la pantalla de llegada muestra «Inspección de BO-2007 guardada como borrador · Continuar».
3. Apiarios ofrece primero el borrador más reciente: «Continuar inspección de BO-2007».
4. La fecha del evento es la del inicio del borrador, no la de guardar.

## 6. Hojas inferiores

`HojaInferior` (`src/componentes/hoja-inferior.tsx`) es el único modal de campo. Está hecha sobre `<dialog>` nativo. Se cierra de cuatro formas: deslizando el asa hacia abajo, tocando el fondo, con Escape o con un botón.

- Siempre hay un botón para cerrar: el asa misma es un botón («Cerrar. También puede deslizar hacia abajo.»), y sin `acciones` aparece «Cerrar» al pie. El gesto nunca es la única vía: Nielsen Norman Group recomienda no depender del asa (Laubheimer, 2023).
- El título es la pregunta o el tema: «¿Salir de este registro?», «Estado de envío».
- Con `acciones`, la hoja pone sus propios botones. La opción segura va primero y como principal: «Seguir aquí», «No, conservarlo».
- No se apilan hojas: una hoja no abre otra.
- Con movimiento reducido, cierra sin animación.

## 7. Acciones destructivas y «Deshacer»

Ningún registro de campo se borra ni se modifica: un registro guardado se corrige con una enmienda (RF-07). Lo único destructivo en campo es **descartar un borrador**, y sigue tres reglas:

1. **Lejos del pulgar:** el botón va arriba del contenido, con bajo énfasis (`boton boton--texto boton--peligro`).
2. **Confirmación:** una hoja con «No, conservarlo» (principal) y «Sí, descartar».
3. **Deshacer durante 5 s:**

```ts
const previo = await borrador.descartar();
mostrarAviso(`Borrador de cosecha de ${codigo} descartado`, {
  accion: { etiqueta: 'Deshacer', alActivar: () => void restaurarBorrador(previo) },
});
```

El aviso (`src/lib/avisos.ts`) vive fuera de React: sobrevive al cambio de pantalla y lo muestra el marco de la pantalla de llegada.

## 8. Retroalimentación al tocar

- **Presión visible en menos de 100 ms:** los controles se encogen a `--escala-presion` (0,97) en `:active`, sin transición de entrada.
- **Vibración:** `vibrar()` (`src/lib/hapticos.ts`) da un toque corto (`VIBRACION.toque`, 12 ms) al elegir y un patrón (`VIBRACION.guardado`) al confirmar el guardado. Respeta el ajuste «Vibrar al confirmar» y no hace nada si el teléfono no vibra.
- La vibración acompaña; nunca es la única señal.

## 9. Movimiento

| Uso                           | Token            | Valor  |
| ----------------------------- | ---------------- | ------ |
| Presión, cambios de estado    | `--dur-micro`    | 150 ms |
| Salidas, avisos               | `--dur-corta`    | 200 ms |
| Entrada de pantalla o de paso | `--dur-pantalla` | 250 ms |
| Entrada de hoja, confirmación | `--dur-larga`    | 300 ms |
| Tope absoluto                 | `--dur-maxima`   | 400 ms |

Curvas: `--curva-entrada` (desacelera) para lo que entra, `--curva-salida` (acelera) para lo que sale, y `--curva-estandar` para lo demás.

Reglas:

- **Solo `transform` y `opacity`.** No provocan recálculo de diseño. La prueba `tokens` revisa cada `@keyframes`.
- **Lo persistente no se mueve.** La franja superior y la navegación inferior quedan quietas; solo entra el contenido. El recorte `overflow-x: clip` de `.app` es necesario: sin él, el desplazamiento de la transición ensancha el viewport del teléfono y la barra inferior baja y sube bajo el dedo (UX-23).
- **Dirección según la jerarquía:** avanzar entra desde la derecha y retroceder desde la izquierda. Se navega con `EnlaceCampo`, que anota la dirección y guarda el desplazamiento; para navegar desde código, se llama a `anotarDireccion()` antes de `router.push()`.
- **Elemento compartido:** con `compartido`, `EnlaceCampo` lleva el código de la colmena de la tarjeta a la franja de identidad (API View Transitions). Es mejora progresiva: sin la API, sin red o con movimiento reducido, navega sin más, y nunca espera más de 300 ms.
- **Movimiento reducido:** la preferencia del sistema o el ajuste propio ponen `data-movimiento="reducido"` y todas las duraciones pasan a 1 ms. En código, se consulta `animacionPermitida()` antes de animar. Un teléfono que no alcanza unos 35 cuadros por segundo al abrir pasa solo a movimiento reducido.

## 10. Los siete estados

| Estado       | Componente                                                                       | Regla                                                                                                |
| ------------ | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Carga        | `Esqueleto` (`lista`, `rejilla`, `linea-tiempo`, `formulario`) o `PantallaCarga` | Solo aparecen si la carga pasa de 300 ms; con la forma del contenido, no un giro a pantalla completa |
| Vacío        | `EstadoVacio`                                                                    | Ícono, explicación y la acción que lo resuelve: «Registrar la primera»                               |
| Error        | `EstadoError`                                                                    | Causa en lenguaje claro y `alReintentar`; nunca bloquea la captura                                   |
| Sin conexión | El marco, automático                                                             | Franja «Sin conexión · los datos se guardan en el dispositivo»                                       |
| Pendiente    | `EstadoEnvio` (franja superior) e `IndicadorEstado`                              | «3 pendientes» tocable, con «Enviar ahora»                                                           |
| Conflicto    | Envíos › «Requieren revisión»                                                    | El servidor rechazó un registro: causa, dato local y decisión del usuario. Nada se descarta solo     |
| Éxito        | `Confirmacion`                                                                   | «Guardado en el dispositivo», vibración y luego «Sincronizado»                                       |

## 11. Tokens de diseño

Todos viven en `apps/pwa/src/app/globals.css`: la sección 1 tiene los tokens y la sección 2 los temas.

| Prefijo                                                                   | Qué                                                                                                           |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `--color-*`                                                               | Colores semánticos: `texto`, `fondo`, `superficie`, `primario`, `exito`, `error`… Nunca de marca directamente |
| `--texto-*`, `--peso-*`, `--interlineado*`                                | Escala tipográfica en `rem` (cuerpo de campo 18 px, mínimo 17 px)                                             |
| `--esp-1` a `--esp-9`                                                     | Espaciado de 4 en 4 px (en `rem`)                                                                             |
| `--toque-min`, `--toque-primario`                                         | 56 y 64 px, que crecen con el texto                                                                           |
| `--separacion-opcion`, `--separacion-primario`                            | 12 y 16 px entre objetivos                                                                                    |
| `--radio-*`, `--elevacion-*`, `--icono-*`                                 | Radios, sombras y tamaños de ícono (16, 20, 24, 32 y 56 px; `TAMANO_ICONO` en código)                         |
| `--dur-*`, `--curva-*`, `--escala-presion`, `--desplazamiento-transicion` | Movimiento                                                                                                    |

- Un color nuevo se define en los **tres temas** (claro de campo, alto contraste y oscuro). La prueba exige texto ≥ 7:1 y bordes ≥ 3:1 en cada uno.
- Las únicas excepciones en línea son valores que vienen de los datos: `--progreso` (barra de pasos) y `--proporcion` (barras del panel).
- El tema y el movimiento se aplican con un guion en el `<head>`, antes del primer pintado. Si cambia `leerPreferencias`, cambia también `GUION_PREFERENCIAS`.

## 12. Captura sin teclado

| Necesidad                   | Componente          | Nota                                                                                              |
| --------------------------- | ------------------- | ------------------------------------------------------------------------------------------------- |
| Elegir entre 3 y 5 opciones | `GrupoOpciones`     | Texto e ícono (`iconos`); las escalas ordinales llevan un ícono de nivel; se recorren con flechas |
| Contar                      | `Pulsador`          | Botones de 64 px; mantener presionado repite; `pasoFino` para decimales                           |
| Elegir varias               | `SeleccionMultiple` | Opciones de 56 px como mínimo que se marcan y desmarcan                                           |
| Nota libre                  | `DictadoNotas`      | Dictado primero; el teclado queda como alternativa                                                |
| Ir a una colmena            | `BuscarColmena`     | Teclado numérico grande en una hoja; sin teclado del sistema                                      |

En una escala, elegir avanza solo al siguiente paso tras 250 ms, y el paso se guarda en el teléfono en ese momento.

## 13. Sin conexión: navegación y sesión

- **Pantallas estáticas:** las pantallas de campo no piden datos al servidor al construirse. Leen IndexedDB y los parámetros de la URL (`useSearchParams`). Por eso una sola copia sirve para cualquier `?id=…`.
- **Pantalla nueva:** se agrega a `RUTAS_DE_CAMPO` en `next.config.ts`. Al instalarse, el service worker precarga su HTML **y su contenido de navegación**, el que pide Next.js al cambiar de pantalla. Sin el segundo, cada cambio de pantalla sin red recarga la página entera (UX-22).
- **La API nunca se guarda en caché:** sin red, una pantalla muestra lo que hay en el teléfono y lo dice.
- **Sesión:** el refresco pasa siempre por `refrescarSesion()` (`src/lib/api.ts`), que lo serializa entre pestañas, lo envía con `keepalive` y reintenta una vez si el rechazo es una carrera (UX-25). No se agregan otras llamadas a `/auth/refresco`.

## 14. Accesibilidad en cada cambio

- El nombre accesible **empieza o contiene el texto visible**. Con `aria-label`, se incluye lo que se ve: «3 pendientes. 3 registros pendientes de enviar…» (WCAG 2.5.3, UX-26).
- Los mensajes que aparecen solos (guardado, avisos, envío) van en `role="status"`; los errores que piden atención, en `role="alert"`.
- Los estados se distinguen por forma o ícono, no solo por color.
- Toda pantalla tiene un `<h1>`, aunque sea solo para lectores de pantalla (lo pone el marco).
- Al confirmar, el foco va al título de la confirmación.
- Los objetivos táctiles no bajan de `--toque-min`, ni siquiera los íconos.

## 15. Pruebas

| Qué                                                                                                 | Dónde                                                 |
| --------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Tokens, contraste de los tres temas, literales prohibidos, propiedades animadas                     | `src/app/__pruebas__/tokens.prueba.ts`                |
| Migas, indicador de pasos, sello de guardado, hoja inferior, aviso con Deshacer, opciones con ícono | `src/componentes/__pruebas__/componentes.prueba.tsx`  |
| Nombre accesible del indicador de envío                                                             | `src/componentes/__pruebas__/estado-envio.prueba.tsx` |
| Borrador: guardado diferido, completar, descartar, falla al guardar                                 | `src/lib/__pruebas__/borradores.prueba.ts`            |
| Refresco de sesión: `keepalive`, reintento, sin red                                                 | `src/lib/__pruebas__/api.prueba.ts`                   |
| Pasos de la inspección, navegación, preferencias                                                    | `src/lib/__pruebas__/`                                |
| El flujo completo en un teléfono emulado, en modo avión                                             | `pruebas-e2e/campo.e2e.ts`                            |

La prueba de punta a punta corre contra la compilación de producción, que es la que tiene service worker. Cómo correrla está en [`14-verificacion-ux.md`](14-verificacion-ux.md), sección 11.
