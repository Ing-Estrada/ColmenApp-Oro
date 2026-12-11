# Mapa de navegación

Cómo se mueve el apicultor por la aplicación de campo y el administrador por el panel. Dos patrones de orientación conviven sin mezclarse:

- **Migas de pan** para la jerarquía **Apiario › Colmena › Registro**: dicen _dónde estoy_ y permiten subir de nivel.
- **Indicador de pasos** solo dentro de la **inspección**, que es lineal: dice _cuánto falta_. Los pasos no son niveles de la jerarquía, así que nunca aparecen como migas.

## 1. Estructura

```mermaid
flowchart TD
    I[Ingreso] -->|registrador| A
    I -->|administrador| P[Panel]

    subgraph N[Navegación inferior de campo]
      A[Apiarios]
      T[Actividades]
      E[Envíos]
      C[Cuenta y ajustes]
    end

    A --> AP[Apiario]
    AP --> CO[Colmena]
    CO --> INS[Inspección<br/>pasos 1 a 6]
    CO --> COS[Cosecha]
    CO --> SAN[Sanidad y nutrición]
    CO --> COR[Corregir registro]

    H[Indicador de envío<br/>del encabezado] -.hoja inferior.-> E
    A -.«Continuar inspección»<br/>si hay borrador.-> INS
```

## 2. Qué muestra cada pantalla de campo

| Pantalla                    | Migas (móvil, colapsadas)         | Franja de identidad                  | Indicador de pasos                      | Pie de pantalla                                                            |
| --------------------------- | --------------------------------- | ------------------------------------ | --------------------------------------- | -------------------------------------------------------------------------- |
| Apiarios (inicio)           | — (raíz)                          | —                                    | —                                       | Navegación inferior; «Continuar inspección de BO-2007» si hay borrador     |
| Apiario                     | `Apiarios › Apiario Dos`          | —                                    | —                                       | Navegación inferior + «Inspeccionar BO-2003» (la siguiente sin visita hoy) |
| Colmena                     | `… › Apiario Dos › BO-2007`       | Código y apiario                     | —                                       | Navegación inferior + «Inspeccionar BO-2007» y «Otro registro»             |
| Inspección                  | `… › BO-2007 › Inspección`        | Código, apiario y fecha de la visita | **Sí**: «Paso 3 de 6 · Postura» y barra | Barra de acción: «Atrás» y «Siguiente» o «Guardar en BO-2007»              |
| Cosecha / Sanidad           | `… › BO-2007 › Cosecha`           | Código, apiario y fecha              | No (una sola pantalla)                  | Barra de acción: «Guardar en BO-2007»                                      |
| Corregir registro           | `… › BO-2007 › Corregir registro` | Código, apiario y fecha del registro | No                                      | Barra de acción: «Guardar corrección»                                      |
| Actividades, Envíos, Cuenta | — (secciones raíz)                | —                                    | —                                       | Navegación inferior                                                        |

En pantallas anchas (≥ 600 px) las migas se muestran completas. En móvil siempre se ven el **nivel actual y su padre inmediato**; los niveles superiores se resumen en «…», que lleva al inicio.

## 3. Retroceso predecible

| Desde                        | Gesto o botón «atrás» del sistema              | Botón «Atrás» de la barra                   | Miga del padre                                     |
| ---------------------------- | ---------------------------------------------- | ------------------------------------------- | -------------------------------------------------- |
| Inspección, paso _n_ > 1     | Paso *n*−1                                     | Paso *n*−1                                  | Colmena, con confirmación si hay respuestas        |
| Inspección, paso 1           | Colmena; el borrador queda guardado y se avisa | Colmena, con confirmación si hay respuestas | Colmena, con confirmación si hay respuestas        |
| Cosecha, sanidad, corrección | Colmena                                        | —                                           | Colmena, con confirmación si hay datos sin guardar |
| Colmena                      | Apiario                                        | —                                           | Apiario                                            |
| Apiario                      | Apiarios                                       | —                                           | Apiarios                                           |

Cada paso de la inspección es una entrada del historial (`?paso=3`), de modo que el gesto de retroceso de Android recorre los pasos en orden inverso, como espera el usuario. Al volver a un nivel, la miga restaura el desplazamiento que tenía la pantalla.

## 4. Reanudación

Al abrir la aplicación con una inspección incompleta, lo primero en el inicio es «Continuar inspección de Colmena BO-2007 (paso 3 de 6)», también fijo en el pie de pantalla. El borrador se guarda en el dispositivo en cada paso: sobrevive al cierre de la aplicación, al bloqueo del teléfono y a la falta de red.

## 5. Panel del administrador

El panel es plano: seis secciones en pestañas (Registros y reportes, Más productoras, Actividades, Apiarios y colmenas, Usuarios, Bitácora) y «Mi cuenta» en la franja superior. Se usa en escritorio y con teclado; no lleva migas ni navegación inferior. La identidad y el estado de sincronización de campo no aplican allí.

## 6. Rutas

Las rutas existentes no cambian; los pasos y la restauración de estado viajan en la cadena de consulta.

Las pantallas de campo son estáticas y leen sus datos del teléfono. El service worker las precarga, junto con el contenido de navegación que pide Next.js al cambiar de pantalla. Así, sin red, ir de una pantalla a otra no recarga la página: se conservan las transiciones y los avisos (UX-22). Una ruta de campo nueva se agrega a `RUTAS_DE_CAMPO` en `apps/pwa/next.config.ts`.

| Ruta                                                         | Pantalla                            |
| ------------------------------------------------------------ | ----------------------------------- |
| `/`                                                          | Apiarios (inicio de campo)          |
| `/apiario?id=…`                                              | Apiario                             |
| `/colmena?id=…`                                              | Colmena                             |
| `/registro/diagnostico?colmena=…&paso=1..6`                  | Inspección                          |
| `/registro/cosecha?colmena=…`, `/registro/sanidad?colmena=…` | Cosecha, sanidad                    |
| `/registro/correccion?registro=…&colmena=…`                  | Corregir registro                   |
| `/tareas`, `/sincronizacion`, `/cuenta`                      | Secciones de la navegación inferior |
| `/panel/…`                                                   | Panel del administrador             |
