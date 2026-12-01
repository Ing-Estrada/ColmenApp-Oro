# Guía de estilo de interfaz

## 1. Principio rector

> Este sistema se usa de pie, al sol, con guantes de apicultura y una colmena abierta al frente.

Toda decisión visual se resuelve contra esa frase. Si una elección estética compromete la operación en esas condiciones, se descarta.

## 2. Identidad visual

El cliente aportó su paleta: dorado `#FFD700` y los tonos `#C9C34F`, `#C3C94F` y `#5C4118`. Señaló como referencia su propio sitio web y valoró de él «un diseño sencillo y una paleta de colores que combina con el dorado».

### 2.1 Tokens de color

```css
:root {
  /* Marca, tomados del cliente */
  --oro:          #FFD700;  /* acento principal */
  --oro-apagado:  #C9C34F;  /* superficies de acento */
  --oliva:        #C3C94F;  /* acento secundario */
  --tierra:       #5C4118;  /* texto sobre fondos claros, barras */

  /* Derivados para cumplir contraste */
  --oro-oscuro:   #8A6D00;  /* texto sobre fondo claro: 4.6:1 */
  --tierra-claro: #7A5A28;
  --crema:        #FFFDF5;  /* fondo */
  --carbon:       #1C1A14;  /* texto principal: 15.8:1 sobre crema */

  /* Estado */
  --exito:        #1B6B3A;
  --advertencia:  #8A5A00;
  --error:        #A32015;
  --pendiente:    #5C4118;
}
```

**Nota de contraste.** El dorado `#FFD700` sobre blanco ofrece 1.4:1, muy por debajo del 4.5:1 que exige WCAG 2.1 AA. Por eso el dorado se usa como **superficie y acento, nunca como color de texto**; para texto se emplea `--oro-oscuro`. Mantener la identidad del cliente y la legibilidad bajo sol no son objetivos en conflicto si el color de marca se asigna al lugar correcto.

### 2.2 Tipografía

| Uso | Familia | Tamaño mínimo |
|---|---|---|
| Interfaz de campo | Inter (variable) | 18 px |
| Valores de selección | Inter Semibold | 20 px |
| Panel administrativo | Inter | 16 px |
| Datos tabulares | Inter con cifras tabulares | 15 px |

El cuerpo base de 18 px en campo es superior al habitual de 16 px: la pantalla se mira a distancia de brazo, con el sol de frente y, con frecuencia, a través de la rejilla de la careta.

## 3. Objetivos táctiles

| Elemento | Tamaño mínimo | Separación |
|---|---|---|
| Opción de catálogo (postura, temperamento) | 56 × 56 px | 12 px |
| Botón primario | 64 px de alto, ancho completo | 16 px |
| Incremento y decremento numérico | 64 × 64 px | 16 px |
| Icono de navegación | 48 × 48 px | 8 px |

La recomendación de las pautas de accesibilidad es 44 × 44 px. Aquí se eleva a 56 px porque un guante de cuero de apicultura reduce de forma apreciable la precisión del toque y el área de contacto es mayor y menos definida que la de un dedo desnudo.

**Separación obligatoria.** Dos opciones adyacentes sin margen producen selecciones erróneas con guante. El margen de 12 px no es decorativo.

## 4. Patrones de captura

### 4.1 Selección antes que escritura

Ningún campo obligatorio del registro de campo es de texto libre. Los catálogos cerrados de `packages/shared` existen precisamente para que todo valor obligatorio se obtenga tocando una opción.

```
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

| Estado | Indicador | Significado para el usuario |
|---|---|---|
| Guardado en el dispositivo | Punto `--pendiente` | El dato está a salvo; se enviará solo |
| Sincronizado | Marca de verificación `--exito` | Confirmado en el servidor |
| Requiere revisión | Triángulo `--error` | Necesita atención; nunca se descartó en silencio |

Los tres estados se distinguen por **forma además de color**, no solo por color: el uso bajo luz solar directa degrada la discriminación cromática, y la dependencia exclusiva del color incumple WCAG 2.1 AA.

## 6. Modo de alto contraste para exteriores

Conmutador persistente que sustituye la paleta por carbón sobre crema, elimina sombras y transparencias y aumenta el grosor de los bordes. No es un modo de accesibilidad opcional sino una herramienta de trabajo para las horas de sol fuerte, dentro de la jornada declarada de 07:00 a 12:00.

## 7. Accesibilidad

| Criterio WCAG 2.1 AA | Cómo se cumple |
|---|---|
| 1.4.3 Contraste mínimo | Dorado restringido a superficies; texto con `--oro-oscuro` o `--carbon` |
| 1.4.1 Uso del color | Los estados se distinguen por forma e icono además de color |
| 1.4.11 Contraste de elementos no textuales | Bordes de 2 px en controles, con contraste mínimo 3:1 |
| 2.5.5 Tamaño del objetivo | 56 px en campo, por encima del mínimo exigido |
| 2.1.1 Teclado | El panel administrativo es operable íntegramente por teclado |
| 3.3.1 Identificación de errores | El mensaje indica el campo y la corrección esperada, en español llano |
| 4.1.3 Mensajes de estado | Los cambios de estado de sincronización se anuncian por región activa |

El cliente declaró que ningún usuario tiene limitación visual, auditiva o motriz. Se aplica igualmente el nivel AA: un guante de apicultura y el sol de mediodía producen, temporalmente, una limitación motriz y visual sobre la que estas pautas ya tienen respuesta.

## 8. Mensajes de error

Mal: «Error de validación en el campo numeroCuadros.»
Bien: «El número de cuadros debe ser un número entero. Toque los botones + o − para ajustarlo.»

Reglas: nombrar el campo como lo ve el usuario, decir qué hacer, no culpar, no exponer nombres técnicos ni códigos internos.
