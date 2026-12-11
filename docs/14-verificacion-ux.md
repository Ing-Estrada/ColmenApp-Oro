# Verificación de la interfaz de campo

Resultado de verificar el rediseño de la interfaz de campo contra la especificación de interfaz y contra la auditoría ([`11-auditoria-ux.md`](11-auditoria-ux.md)). Cada fila dice qué se midió, con qué prueba y qué salió. Lo que todavía no se pudo verificar está en la sección 10, sin maquillar.

**Entorno de la medición (2026-12-01).** Compilación de producción de la PWA (Next.js 15.5, con service worker), API compilada y PostgreSQL 17 local. Microsoft Edge 158 (Chromium) controlado por Playwright 1.65.2, emulando un Pixel 7: 412 × 839 px, densidad 2,625, pantalla táctil, `es-CO`, zona horaria America/Bogota. Las pruebas de punta a punta se corrieron tres veces, la última sobre la versión final, y las tres dieron 11 de 11.

## 1. Resumen

| Pedido de la especificación            | Meta                                                 | Resultado medido                                                                                       | Prueba                                  |
| -------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| Identidad siempre visible al capturar  | Código, apiario y fecha a la vista                   | Visible en los seis pasos, al retroceder y al reanudar                                                 | E2E «inspección completa en modo avión» |
| Migas permanentes, colapsadas en móvil | `… › Colmena BO-2001 › Inspección`                   | El nivel actual y su padre a la vista; «Volver a BO-2001» nombra el destino                            | Unitarias de `Migas` y E2E              |
| Indicador de pasos sin migas mezcladas | «Paso 3 de 6» y barra                                | Barra de progreso accesible (3 de 6), aparte de las migas                                              | Unitaria de `IndicadorPasos` y E2E      |
| Guardado por paso                      | «Guardado localmente · 10:42»                        | Aparece al responder el paso 1                                                                         | Unitaria de `SelloGuardado` y E2E       |
| Reanudación explícita                  | «Continuar inspección de X» primero                  | Es el primer enlace de Apiarios tras cerrar y reabrir sin red, y reanuda en el paso 3                  | E2E                                     |
| Retroceso predecible                   | Nunca salir con cambios sin confirmar                | Gesto del sistema y «Atrás» recorren los pasos; salir pide confirmar en una hoja                       | E2E                                     |
| Sin conexión primero                   | Todo el flujo sin red                                | Inspección completa en modo avión; 4 de 4 cambios de pantalla sin recargar (antes del arreglo, 0 de 4) | E2E y verificación por HTTPS            |
| Estado global de envío                 | «N pendientes», tocable, envío forzado               | Hoja con detalle y «Enviar ahora»; un error 503 se explica y no se pierde nada                         | E2E «recuperación de un error de envío» |
| Objetivos táctiles                     | ≥ 56 × 56 px, separación ≥ 12 px                     | 0 objetivos por debajo de 56 px en 6 pantallas; separación de 12 px                                    | E2E                                     |
| Zona del pulgar                        | Acción principal en el tercio inferior               | En Colmena, Inspección y Envíos, el centro del botón queda por debajo de los 2/3 del alto              | E2E                                     |
| Navegación inferior fija               | Sin menús en esquinas, sin cajón                     | 4 destinos fijos; la barra no se mueve durante las transiciones (1 sola posición medida)               | E2E (UX-23)                             |
| Contraste                              | Texto ≥ 7:1 en los tres temas                        | Mínimo 7,19:1 (oscuro) y 7,57:1 (claro de campo); bordes ≥ 5,64:1                                      | Unitaria `tokens`                       |
| Texto                                  | Base ≥ 17 px; 200 % sin pérdida                      | Cuerpo de 18 px, mínimo de 17 px; 0 px de desborde horizontal al 200 %                                 | `tokens` y E2E                          |
| Movimiento                             | 150–200 ms micro, 250–300 ms pantalla, máximo 400 ms | Duraciones de 150, 200, 250, 300 y 400 ms en tokens; solo `transform` y `opacity`                      | Unitaria `tokens`                       |
| Movimiento reducido                    | Respetar la preferencia y un interruptor propio      | Con «reducir movimiento» el flujo funciona sin animaciones de entrada                                  | E2E                                     |
| Rendimiento                            | 60 cps con degradación                               | Con la CPU 4 veces más lenta: mediana de 8,3 ms por cuadro, p95 entre 8,6 y 16,6 ms                    | E2E (anotación de rendimiento)          |
| Acciones destructivas                  | Confirmación y «Deshacer» de 5 s                     | Hoja de confirmación; «Deshacer» restaura el borrador; el aviso se va solo a los 5 s                   | Unitaria y E2E                          |
| Nunca descartar solo                   | Ni borradores ni registros                           | 0 borradores tras guardar y tras descartar; el registro rechazado queda para revisión                  | Unitarias `borradores` y E2E (UX-24)    |
| Sesión estable                         | Recargar no saca al usuario                          | 20 de 20 recargas con un refresco de sesión en vuelo conservan la sesión (antes: se perdía en la 2.ª)  | Unitarias `api` y E2E (UX-25)           |

## 2. Contraste por tema

Cifras calculadas con la fórmula de luminancia relativa de WCAG 2.1, a partir de los tokens de `apps/pwa/src/app/globals.css`. La prueba `src/app/__pruebas__/tokens.prueba.ts` exige estas mismas cifras: falla si un texto baja de 7:1 o un borde de 3:1.

### Claro de campo (predeterminado)

| Texto                   | sobre fondo | sobre superficie | sobre superficie-suave |      Mínimo |
| ----------------------- | ----------: | ---------------: | ---------------------: | ----------: |
| `texto` (#1c1a14)       |     17,08:1 |          17,40:1 |                16,07:1 | **16,07:1** |
| `texto-suave` (#4a4232) |      9,74:1 |           9,92:1 |                 9,17:1 |  **9,17:1** |
| `acento` (#5c4118)      |      9,27:1 |           9,44:1 |                 8,72:1 |  **8,72:1** |
| `exito` (#145a30)       |      8,13:1 |           8,28:1 |                 7,65:1 |  **7,65:1** |
| `advertencia` (#6e4700) |      8,04:1 |           8,19:1 |                 7,57:1 |  **7,57:1** |
| `error` (#9a1d13)       |      8,06:1 |           8,21:1 |                 7,58:1 |  **7,58:1** |
| `pendiente` (#5c4118)   |      9,27:1 |           9,44:1 |                 8,72:1 |  **8,72:1** |

| Par fijo                                   | Uso                                       | Contraste |
| ------------------------------------------ | ----------------------------------------- | --------: |
| `sobre-primario` sobre `primario`          | Texto del botón principal sobre el dorado |   12,40:1 |
| `sobre-encabezado` sobre `encabezado`      | Franja superior (migas, envío)            |    9,27:1 |
| `seleccion-texto` sobre `seleccion-fondo`  | Opción elegida                            |   12,40:1 |
| `texto` sobre `superficie-realce`          | Aviso sin conexión                        |   15,59:1 |
| `borde` sobre fondo y superficies (mínimo) | Contorno de los controles                 |    5,84:1 |
| `seleccion-borde` sobre `superficie`       | Contorno de la opción elegida             |    9,44:1 |

### Alto contraste (sol fuerte)

Todo el texto, los bordes y los pares fijos usan carbón sobre crema: **17,08:1**. Los colores de estado conservan su tono para distinguirse: `exito` 9,77:1, `advertencia` 10,11:1 y `error` 9,22:1, iguales sobre las tres superficies.

### Oscuro (de noche)

| Texto                   | sobre fondo | sobre superficie | sobre superficie-suave |      Mínimo |
| ----------------------- | ----------: | ---------------: | ---------------------: | ----------: |
| `texto` (#f6f0e1)       |     16,46:1 |          15,11:1 |                13,44:1 | **13,44:1** |
| `texto-suave` (#d8cfb9) |     12,07:1 |          11,08:1 |                 9,85:1 |  **9,85:1** |
| `acento` (#ffd700)      |     13,34:1 |          12,25:1 |                10,89:1 | **10,89:1** |
| `exito` (#7ddc9f)       |     11,24:1 |          10,32:1 |                 9,17:1 |  **9,17:1** |
| `advertencia` (#f2c14e) |     11,15:1 |          10,24:1 |                 9,10:1 |  **9,10:1** |
| `error` (#ff9585)       |      8,81:1 |           8,09:1 |                 7,19:1 |  **7,19:1** |
| `pendiente` (#e8d3a8)   |     12,76:1 |          11,71:1 |                10,41:1 | **10,41:1** |

| Par fijo                                   | Uso                           | Contraste |
| ------------------------------------------ | ----------------------------- | --------: |
| `sobre-primario` sobre `primario`          | Texto del botón principal     |   12,40:1 |
| `sobre-encabezado` sobre `encabezado`      | Franja superior               |   17,29:1 |
| `seleccion-texto` sobre `seleccion-fondo`  | Opción elegida                |   12,40:1 |
| `texto` sobre `superficie-realce`          | Aviso sin conexión            |   11,15:1 |
| `borde` sobre fondo y superficies (mínimo) | Contorno de los controles     |    5,64:1 |
| `seleccion-borde` sobre `superficie`       | Contorno de la opción elegida |   12,25:1 |

Ninguna separación depende solo de una transparencia: los bordes de los controles son de 2 px y superan 3:1 en los tres temas.

## 3. Objetivos táctiles y alcance del pulgar

| Medida                                                                                                          | Resultado                                                                                                                |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Elementos tocables por debajo de 56 × 56 px en Apiarios, Apiario, Colmena, Inspección (paso 1), Envíos y Cuenta | **0**. La prueba recorre todo enlace, botón, opción y campo visible                                                      |
| Altura mínima de una opción del paso 1                                                                          | 89,6 px                                                                                                                  |
| Pulsadores de conteo (+ y −)                                                                                    | 64 × 64 px                                                                                                               |
| Acción principal del pie                                                                                        | 64 px de alto                                                                                                            |
| Separación entre opciones                                                                                       | 12 px (`--separacion-opcion`)                                                                                            |
| Posición de la acción principal en Colmena, Inspección y Envíos                                                 | Su centro queda por debajo de los 2/3 del alto de la pantalla                                                            |
| Acciones destructivas                                                                                           | «Descartar borrador» va arriba del contenido, con bajo énfasis, fuera de la zona del pulgar, y siempre pide confirmación |

## 4. Navegación e identidad

| Comprobación                                                     | Resultado                                                                                                          |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Identidad (código, apiario, fecha) en cada paso de la inspección | Visible y dentro de la pantalla en los 6 pasos, tras retroceder y tras reanudar                                    |
| Migas en un teléfono de 412 px                                   | «… › BO-2001 › Inspección». «…» lleva a Apiarios y el padre es un enlace                                           |
| Botón de volver                                                  | Nombra el destino («Volver a BO-2001») y, con una inspección a medias, pide confirmar en una hoja                  |
| Gesto atrás del sistema dentro de la inspección                  | Retrocede un paso, no sale del formulario                                                                          |
| Restauración del desplazamiento al volver                        | Implementada: se guarda por pantalla y se aplica cuando los datos ya están. Sin prueba automática                  |
| Cambio de pantalla sin red                                       | Sin recarga en 4 de 4 cambios (inicio → apiario → colmena → inspección → atrás). También por HTTPS en la red local |
| Barra inferior durante una transición                            | Una sola posición medida, cuadro a cuadro, durante dos cambios de pantalla                                         |

## 5. Persistencia, sin conexión y sincronización

Todo esto corre en una sola sesión del navegador, como en un teléfono real, en la prueba `apps/pwa/pruebas-e2e/campo.e2e.ts`:

1. Con señal: ingreso y service worker activo.
2. **En modo avión:** apiario → colmena → inspección; paso 1 (avanza solo); paso 2; gesto atrás; «Atrás»; «Siguiente».
3. **Salir a mitad:** la miga pide confirmar; «Salir y continuar después»; aviso «Inspección de BO-2001 guardada como borrador · Continuar».
4. **Cerrar y reabrir la aplicación, aún sin red:** «Continuar inspección de BO-2001» es lo primero de Apiarios y reanuda en el paso 3.
5. Pasos 3 a 6; desde el resumen se corrige «Cuadros» sin rehacer nada; nota; «Guardar en BO-2001»; «1 registro pendiente de enviar». Ningún borrador queda en el teléfono.
6. **Recuperación de un error:** vuelve la señal, pero el servidor responde 503. «Enviar ahora» explica que no pudo conectar y que todo sigue en el teléfono; el registro sigue pendiente.
7. **Sincronización posterior:** el servidor se recupera; «1 registro enviado.»; «Todo está enviado»; la línea de tiempo muestra la inspección «Sincronizado» con 12 cuadros.
8. **Descartar y deshacer:** en una cosecha, «Descartar borrador» pide confirmación y «Deshacer» la restaura; descartarla otra vez enseguida no deja borrador.
9. **Registro rechazado:** un registro de una colmena inexistente queda en «Requieren revisión», con «Por qué:» y «Reintentar el envío». No se descarta.
10. **Sesión:** cinco recargas con el refresco de sesión en vuelo no cierran la sesión.

## 6. Movimiento y rendimiento

| Token              | Valor                          | Uso                                    | Equivalente en Material 3              |
| ------------------ | ------------------------------ | -------------------------------------- | -------------------------------------- |
| `--dur-micro`      | 150 ms                         | Estado presionado, cambios de estado   | Short3                                 |
| `--dur-corta`      | 200 ms                         | Salida de hojas y avisos               | Short4                                 |
| `--dur-pantalla`   | 250 ms                         | Entrada de pantalla y de paso          | Medium1                                |
| `--dur-larga`      | 300 ms                         | Entrada de hoja inferior, confirmación | Medium2                                |
| `--dur-maxima`     | 400 ms                         | Tope del elemento compartido           | Medium4                                |
| `--curva-estandar` | `cubic-bezier(0.4, 0, 0.2, 1)` | Movimiento general                     | `motionEasingStandard` (FastOutSlowIn) |
| `--curva-entrada`  | `cubic-bezier(0, 0, 0.2, 1)`   | Lo que entra: desacelera               | —                                      |
| `--curva-salida`   | `cubic-bezier(0.4, 0, 1, 1)`   | Lo que sale: acelera                   | —                                      |

Las equivalencias de duración y la curva estándar son las de la documentación de movimiento de Material Components (Google, s. f.-b); los rangos coinciden con la recomendación de 100 a 500 ms de Laubheimer (2020). La prueba `tokens` comprueba que las animaciones por fotogramas solo cambian `transform` y `opacity`, que las transiciones solo animan `transform`, y que con movimiento reducido toda duración es de 1 ms.

**Medición de fluidez.** Durante un cambio de paso de la inspección, con la CPU emulada 4 veces más lenta (Chrome DevTools Protocol), se registró la duración de 89 cuadros:

| Corrida | Mediana |     p95 | Cuadros por encima de 33 ms |
| ------- | ------: | ------: | --------------------------: |
| 1       |  8,3 ms |  8,6 ms |                           2 |
| 2       |  8,3 ms | 16,6 ms |                           2 |
| 3       |  8,3 ms | 16,4 ms |                           1 |

La prueba exige un p95 por debajo de 34 ms (dos cuadros a 60 cps) en esas condiciones. En equipos modestos (mediana de cuadro por encima de 28 ms al abrir, o 2 GB de memoria o menos, o 2 núcleos o menos) la aplicación pasa sola a movimiento reducido.

**Peso de las pantallas de campo** (JavaScript de la primera carga, compilación de producción): entre 173 y 185 kB, de los que 104 kB son compartidos. Después de la primera visita todo sale del service worker.

## 7. Texto, temas y legibilidad

| Comprobación                                            | Resultado                                                                                                                                                                                                     |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tamaño de letra                                         | Escala en `rem`: cuerpo de campo 18 px, mínimo 17 px; panel 16 px; tablas 15 px                                                                                                                               |
| Texto al 200 % en Apiarios, Envíos, Cuenta e Inspección | 0 px de desborde horizontal; «Siguiente» sigue dentro de la pantalla                                                                                                                                          |
| Temas                                                   | Claro de campo (predeterminado), Alto contraste y Oscuro, derivados de los mismos tokens. Se eligen en Cuenta › Ajustes, persisten y se aplican antes del primer pintado: no hay destello del tema equivocado |
| Persistencia del tema                                   | El alto contraste sigue activo tras recargar (prueba de regresión)                                                                                                                                            |

## 8. Los siete estados de la interfaz

| Estado           | Cómo se ve                                                                                                           | Cómo se comprobó                                                                                                   |
| ---------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **Carga**        | Esqueleto con la forma del contenido (lista, rejilla, línea de tiempo o formulario), solo si la carga pasa de 300 ms | Implementado en `Esqueleto` y `PantallaCarga`. Sin prueba automática: con datos locales la carga no llega a 300 ms |
| **Vacío**        | Ícono, explicación y acción: «Aún no hay inspecciones en esta colmena · Registrar la primera»                        | E2E (colmena sin inspecciones, sin red)                                                                            |
| **Error**        | Causa en lenguaje claro y «Reintentar»; la captura nunca se bloquea                                                  | E2E (error 503 al enviar)                                                                                          |
| **Sin conexión** | Franja «Sin conexión · los datos se guardan en el dispositivo» y aviso en la línea de tiempo                         | E2E                                                                                                                |
| **Pendiente**    | Indicador «N pendientes» en la franja superior y estado «Guardado en el dispositivo»                                 | E2E                                                                                                                |
| **Conflicto**    | Registro rechazado por el servidor: «Requieren revisión», con la causa y la decisión del usuario                     | E2E                                                                                                                |
| **Éxito**        | «Guardado en el dispositivo» con vibración de confirmación, y después «Sincronizado»                                 | E2E                                                                                                                |

Ninguno descarta datos solo, y ninguno impide seguir capturando.

## 9. WCAG 2.1: criterios revisados

| Criterio                               | Nivel              | Cómo se cumple                                                                                        | Verificación                                                                         |
| -------------------------------------- | ------------------ | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 1.3.1 Información y relaciones         | A                  | Título por pantalla, regiones con encabezado, grupos de opciones con nombre                           | Automática: las pruebas encuentran los controles por su rol y nombre                 |
| 1.4.1 Uso del color                    | A                  | Los estados se distinguen por forma e ícono además de color                                           | Revisión de componentes                                                              |
| 1.4.3 Contraste (mínimo)               | AA                 | Superado con holgura: todo texto ≥ 7:1                                                                | Automática (`tokens`)                                                                |
| 1.4.6 Contraste (mejorado)             | AAA, meta de campo | Todo texto ≥ 7:1 en los tres temas                                                                    | Automática (`tokens`)                                                                |
| 1.4.4 Cambio de tamaño del texto       | AA                 | Escala en `rem`; al 200 % no se pierde contenido ni función                                           | Automática (E2E)                                                                     |
| 1.4.10 Reajuste del contenido          | AA                 | Sin desplazamiento horizontal a 412 px ni al 200 %                                                    | Automática (E2E)                                                                     |
| 1.4.11 Contraste de lo que no es texto | AA                 | Bordes de controles ≥ 5,64:1                                                                          | Automática (`tokens`)                                                                |
| 2.1.1 Teclado                          | A                  | Grupos de opciones con flechas; las hojas son `<dialog>` nativos, que se cierran con Escape           | Parcial: unitaria de las flechas en las opciones; sin recorrido completo por teclado |
| 2.3.3 Animación por interacción        | AAA                | Preferencia del sistema y un interruptor propio en Ajustes                                            | Automática (E2E y `tokens`)                                                          |
| 2.4.7 Foco visible                     | AA                 | Contorno de foco con token propio, también sobre la franja oscura                                     | Sin prueba automática                                                                |
| 2.5.3 Etiqueta en el nombre            | A                  | El nombre de cada control contiene su texto visible; el indicador de envío empieza con lo que muestra | Unitaria (`estado-envio`, UX-26)                                                     |
| 2.5.5 Tamaño del objetivo              | AAA                | 56 px como mínimo, por encima de los 44 px del criterio                                               | Automática (E2E)                                                                     |
| 3.3.1 Identificación de errores        | A                  | «Faltan N datos», con los campos marcados en rojo; el foco va al primero                              | Regresión de cosecha (el mensaje); el foco, sin prueba automática                    |
| 4.1.3 Mensajes de estado               | AA                 | Avisos, sello de guardado y estados de envío en regiones vivas, sin mover el foco                     | Unitaria (rol `status` del sello de guardado)                                        |

## 10. Lo que queda por verificar en un teléfono real

Las pruebas emulan un teléfono, pero no sustituyen al campo:

- **Versión mínima de Android: sin definir** (la especificación la dejó como «[COMPLETAR]»). Se trabajó con mejora progresiva: las transiciones con elemento compartido, la vibración, los cerrojos entre pestañas y el recorte `overflow: clip` tienen alternativa cuando el navegador no los ofrece. Hay que definir la versión con la asociación y probar en el teléfono más viejo que usen.
- **Guantes de cuero y sol del mediodía:** los tamaños y contrastes están medidos, pero el toque con guante y la lectura al sol solo se validan en un apiario (prueba de usabilidad, [`06-plan-de-pruebas.md`](06-plan-de-pruebas.md), sección 5).
- **Vibración:** el navegador de escritorio no vibra; hay que sentirla en el teléfono.
- **Lector de pantalla (TalkBack):** los nombres y roles están verificados por las pruebas, pero no se hizo un recorrido con TalkBack.
- **Rendimiento en un equipo de gama baja real:** la CPU emulada 4 veces más lenta es una aproximación.
- **Tiempo por colmena:** la inspección mínima son 8 toques. Los menos de 90 s por colmena (RNF-11) se miden con apicultores, no con un robot.

## 11. Cómo repetir la verificación

```bash
# Pruebas unitarias de la PWA: tokens, contraste, pasos, migas, hojas, avisos,
# borradores, refresco de sesión e indicador de envío (56 pruebas)
pnpm --filter @colmenapp/pwa test

# Punta a punta (11 pruebas) contra la compilación de producción, que es la
# que tiene service worker. Necesita la API y la PWA corriendo:
pnpm build
pnpm --filter @colmenapp/api start &
pnpm --filter @colmenapp/pwa start &
E2E_CONTRASENA='…' pnpm --filter @colmenapp/pwa test:e2e
# Con E2E_CANAL=msedge (o chrome) usa un navegador instalado en lugar del
# Chromium de Playwright (npx playwright install chromium).
```

La medición de rendimiento queda como anotación en el informe de Playwright (`--reporter=json` o `html`).
