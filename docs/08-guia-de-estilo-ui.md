# Guía de estilo de interfaz

## 1. Principio rector

> Este sistema se usa de pie, al sol, con guantes de apicultura y una colmena abierta al frente.

Toda decisión visual se resuelve contra esa frase. Si una elección estética compromete la operación en esas condiciones, se descarta.

## 2. Identidad visual

El cliente aportó su paleta: dorado `#FFD700` y los tonos `#C9C34F`, `#C3C94F` y `#5C4118`. Señaló como referencia su propio sitio web y valoró de él «un diseño sencillo y una paleta de colores que combina con el dorado».

### 2.1 Tokens de color

Los colores son tokens semánticos en `apps/pwa/src/app/globals.css`. Los de marca (`--marca-*`) solo alimentan a los semánticos, y los componentes usan siempre los semánticos (`--color-*`). Así cada tema cambia los valores sin tocar un solo componente. Valores del tema predeterminado, «Claro de campo»:

| Token                       | Valor              | Uso                           |
| --------------------------- | ------------------ | ----------------------------- |
| `--color-fondo`             | `#fffdf5` (crema)  | Fondo de la aplicación        |
| `--color-superficie`        | `#ffffff`          | Tarjetas y hojas              |
| `--color-superficie-suave`  | `#fbf6e4`          | Bloques secundarios           |
| `--color-superficie-realce` | `#fff3bf`          | Aviso «Sin conexión»          |
| `--color-texto`             | `#1c1a14` (carbón) | Texto principal               |
| `--color-texto-suave`       | `#4a4232`          | Texto secundario              |
| `--color-acento`            | `#5c4118` (tierra) | Enlaces y acentos             |
| `--color-primario`          | `#ffd700` (dorado) | Fondo del botón principal     |
| `--color-exito`             | `#145a30`          | «Sincronizado»                |
| `--color-advertencia`       | `#6e4700`          | Advertencias                  |
| `--color-error`             | `#9a1d13`          | Errores y «Requiere revisión» |
| `--color-pendiente`         | `#5c4118`          | «Guardado en el dispositivo»  |
| `--color-borde`             | `#7a5a28`          | Contorno de los controles     |

**Meta de contraste: 7:1 para todo texto**, en los tres temas. Es la meta AAA (WCAG 1.4.6), no la AA de 4,5:1: la pantalla se lee al sol y a través de la careta. La prueba `src/app/__pruebas__/tokens.prueba.ts` la verifica en cada cambio, junto con 3:1 para los bordes. Las cifras están en [`14-verificacion-ux.md`](14-verificacion-ux.md), sección 2.

**Nota de marca.** El dorado `#FFD700` sobre blanco ofrece 1,4:1. Por eso el dorado es **superficie y acento, nunca color de texto**: es el fondo del botón principal, con texto carbón encima (12,40:1). Mantener la identidad del cliente y la legibilidad bajo el sol no está en conflicto si el color de marca va en el lugar correcto.

### 2.2 Tipografía

| Uso                              | Token                       | Tamaño                      |
| -------------------------------- | --------------------------- | --------------------------- |
| Cuerpo de la interfaz de campo   | `--texto-m`                 | 18 px (1,125 rem)           |
| Mínimo en campo (ayudas, sellos) | `--texto-s`                 | 17 px                       |
| Títulos                          | `--texto-l` a `--texto-3xl` | 20 a 40 px                  |
| Panel administrativo             | `--texto-panel`             | 16 px                       |
| Tablas del panel                 | `--texto-xs`                | 15 px, con cifras tabulares |

Familia: Inter variable, servida por la propia aplicación (funciona sin red), con las fuentes del sistema como respaldo. Los pesos también son tokens (`--peso-*`).

El cuerpo de 18 px en campo supera el habitual de 16 px: la pantalla se mira a distancia de brazo, con el sol de frente y, con frecuencia, a través de la rejilla de la careta. Todos los tamaños están en `rem`, así que crecen con el tamaño de letra que elija la persona en el teléfono. Al 200 % no se pierde contenido ni aparece desplazamiento horizontal (prueba de punta a punta).

## 3. Objetivos táctiles

| Elemento                                        | Tamaño mínimo | Separación     | Tokens                                      |
| ----------------------------------------------- | ------------- | -------------- | ------------------------------------------- |
| Opción de catálogo (postura, temperamento)      | 56 × 56 px    | 12 px          | `--toque-min`, `--separacion-opcion`        |
| Botón principal                                 | 64 px de alto | 16 px          | `--toque-primario`, `--separacion-primario` |
| Incremento y decremento numérico                | 64 × 64 px    | 16 px          | `--toque-primario`                          |
| Destinos de la navegación inferior              | 64 px de alto | 4 px de margen | `--toque-primario`                          |
| Íconos tocables (volver, envío, asa de la hoja) | 56 × 56 px    | —              | `--toque-min`                               |

WCAG pide 44 × 44 px (criterio 2.5.5), igual que Apple; Google pide 48 × 48 dp. Aquí se eleva a 56 px porque un guante de cuero de apicultura reduce de forma apreciable la precisión del toque y el área de contacto es mayor y menos definida que la de un dedo desnudo. Los tokens se definen como `max(56px, 3.5rem)`: si la persona agranda la letra, los objetivos crecen con ella.

**Zona del pulgar.** La acción principal de cada pantalla va fija en el tercio inferior, sobre la navegación inferior. Arriba quedan solo la identidad, las migas y el estado de envío. Lo destructivo nunca va en la zona del pulgar.

**Separación obligatoria.** Dos opciones adyacentes sin margen producen selecciones erróneas con guante. El margen de 12 px no es decorativo.

## 4. Patrones de captura

### 4.1 Selección antes que escritura

Ningún campo obligatorio del registro de campo es de texto libre. Los catálogos cerrados de `packages/shared` existen precisamente para que todo valor obligatorio se obtenga tocando una opción.

```text
Temperamento de la colonia

┌──────────────┐ ┌──────────────┐ ┌──────────────────┐
│    Noble     │ │  Defensivo   │ │    Altamente     │
│              │ │              │ │    defensivo     │
└──────────────┘ └──────────────┘ └──────────────────┘
```

### 4.2 Conteo con pulsadores, no con teclado

El número de cuadros se ajusta con dos pulsadores de 64 px y un valor central grande. Teclear «8» en un teclado numérico con guantes es más lento y más propenso a error que tocar dos veces un botón amplio.

### 4.3 Notas por voz

El campo de notas, que es opcional, ofrece dictado mediante la API de reconocimiento de voz del navegador. Es la única vía realista de capturar texto libre con guantes. Si el navegador no la soporta, el campo sigue disponible por teclado y permanece opcional.

### 4.4 Confirmación inmediata y explícita

Al guardar, el mensaje es «Guardado en el dispositivo», no «Guardando…». La diferencia importa: el apicultor necesita saber que puede cerrar la colmena y seguir. La sincronización posterior se refleja con un cambio de estado discreto, sin bloquear nada.

## 5. Estados de sincronización

| Estado                     | Indicador                       | Significado para el usuario                      |
| -------------------------- | ------------------------------- | ------------------------------------------------ |
| Guardado en el dispositivo | Punto `--pendiente`             | El dato está a salvo; se enviará solo            |
| Sincronizado               | Marca de verificación `--exito` | Confirmado en el servidor                        |
| Requiere revisión          | Triángulo `--error`             | Necesita atención; nunca se descartó en silencio |

Los tres estados se distinguen por **forma además de color**, no solo por color: el uso bajo luz solar directa degrada la discriminación cromática, y la dependencia exclusiva del color incumple WCAG 2.1 AA.

## 6. Temas

Tres temas derivados de los mismos tokens. Se eligen en Cuenta › Ajustes, quedan guardados en el teléfono y se aplican antes del primer pintado, sin destello del tema equivocado:

| Tema                            | Para qué                                                | Qué cambia                                                               |
| ------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------ |
| Claro de campo (predeterminado) | La jornada normal                                       | Paleta de la sección 2.1, todo texto ≥ 7:1                               |
| Alto contraste (sol fuerte)     | Las horas de sol directo de la jornada de 07:00 a 12:00 | Carbón sobre crema (17:1), bordes de 3 px, sin sombras ni transparencias |
| Oscuro (de noche)               | La revisión de registros por la noche                   | Fondo oscuro, texto ≥ 7:1, el dorado como acento                         |

El alto contraste no es un modo de accesibilidad opcional sino una herramienta de trabajo.

## 7. Accesibilidad

| Criterio WCAG 2.1                                 | Cómo se cumple                                                                       |
| ------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 1.4.1 Uso del color                               | Los estados se distinguen por forma e ícono además de color                          |
| 1.4.3 Contraste mínimo y 1.4.6 Contraste mejorado | Todo texto ≥ 7:1 en los tres temas; el dorado solo como superficie                   |
| 1.4.4 Cambio de tamaño del texto                  | Escala en `rem`; al 200 % no se pierde contenido                                     |
| 1.4.10 Reajuste                                   | Sin desplazamiento horizontal en el teléfono, tampoco al 200 %                       |
| 1.4.11 Contraste de lo que no es texto            | Bordes de 2 px en los controles, ≥ 5,6:1                                             |
| 2.1.1 Teclado                                     | Grupos de opciones recorribles con flechas; el panel es operable por teclado         |
| 2.3.3 Animación por interacción                   | Movimiento reducido por preferencia del sistema o desde Ajustes                      |
| 2.5.3 Etiqueta en el nombre                       | El nombre accesible de cada control contiene su texto visible                        |
| 2.5.5 Tamaño del objetivo                         | 56 px en campo, por encima de los 44 px del criterio                                 |
| 3.3.1 Identificación de errores                   | El mensaje indica el campo y la corrección esperada, en español llano                |
| 4.1.3 Mensajes de estado                          | Guardado, avisos y estados de envío se anuncian en regiones vivas, sin mover el foco |

Qué se verificó, cómo y qué falta: [`14-verificacion-ux.md`](14-verificacion-ux.md), sección 9.

El cliente declaró que ningún usuario tiene limitación visual, auditiva o motriz. Se aplica igualmente el nivel AA: un guante de apicultura y el sol de mediodía producen, temporalmente, una limitación motriz y visual sobre la que estas pautas ya tienen respuesta.

## 8. Mensajes de error

Mal: «Error de validación en el campo numeroCuadros.»
Bien: «El número de cuadros debe ser un número entero. Toque los botones + o − para ajustarlo.»

Reglas: nombrar el campo como lo ve el usuario, decir qué hacer, no culpar, no exponer nombres técnicos ni códigos internos.

## 9. Movimiento

El movimiento explica de dónde viene cada pantalla; no decora. Las duraciones son tokens: de 150 a 200 ms para respuestas al toque, de 250 a 300 ms para pantallas y hojas, y 400 ms como tope. Lo que entra desacelera y lo que sale acelera. Solo se animan `transform` y `opacity`, y la franja superior y la navegación inferior nunca se mueven. Con «reducir movimiento» en el teléfono o en Ajustes, nada se anima. Las reglas completas están en [`13-patrones-de-interfaz.md`](13-patrones-de-interfaz.md), sección 9.

## 10. Patrones de construcción

Cómo se arma una pantalla de campo (marco, migas, pasos, borradores, hojas inferiores, acciones destructivas, estados y tokens): [`13-patrones-de-interfaz.md`](13-patrones-de-interfaz.md).
