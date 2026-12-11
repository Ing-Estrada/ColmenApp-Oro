# Referencias

Formato APA 7. Todas las fuentes fueron consultadas y verificadas; cada una incluye DOI o URL comprobable.

## Marco legal colombiano

Congreso de la República de Colombia. (2012). _Ley Estatutaria 1581 de 2012, por la cual se dictan disposiciones generales para la protección de datos personales_. Diario Oficial No. 48.587. http://www.secretariasenado.gov.co/senado/basedoc/ley_1581_2012.html

> Aplicada en: `04-seguridad-y-privacidad.md`, sección 1. Fundamenta el principio de minimización en el tratamiento de los datos de los usuarios internos.

## Ingeniería de requisitos y calidad del software

International Organization for Standardization & International Electrotechnical Commission. (2011). _ISO/IEC 25010:2011. Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — System and software quality models_. https://www.iso.org/standard/35733.html

> Aplicada en: `01-especificacion-requisitos-srs.md`, sección 4. Las características de calidad del modelo organizan la clasificación de los requisitos no funcionales.

International Organization for Standardization, International Electrotechnical Commission & Institute of Electrical and Electronics Engineers. (2018). _ISO/IEC/IEEE 29148:2018. Systems and software engineering — Life cycle processes — Requirements engineering_. https://www.iso.org/standard/72089.html

> Aplicada en: estructura completa del SRS, incluida la trazabilidad bidireccional entre requisitos, criterios de aceptación y pruebas.

## Seguridad de aplicaciones

OWASP Foundation. (2021). _OWASP Top 10: The ten most critical web application security risks_. https://owasp.org/Top10/

> Aplicada en: `SECURITY.md`. Tabla de correspondencia entre cada riesgo y el control implementado.

OWASP Foundation. (2025). _OWASP Application Security Verification Standard 5.0.0_. https://owasp.org/www-project-application-security-verification-standard/

> Aplicada en: `04-seguridad-y-privacidad.md`. Criterios de verificación de autenticación, control de acceso y registro de eventos.

Temoshok, D., Fenton, J. L., Choong, Y.-Y., Lefkovitz, N., Regenscheid, A., Galluzzo, R., & Richer, J. P. (2025). _Digital identity guidelines: Authentication and authenticator management_ (NIST Special Publication 800-63B-4). National Institute of Standards and Technology. https://doi.org/10.6028/NIST.SP.800-63B-4

> Aplicada en: `packages/shared/src/dominio/autenticacion.ts`. Fundamenta la política de contraseña basada en longitud mínima en lugar de reglas de composición obligatorias.

Biryukov, A., Dinu, D., Khovratovich, D., & Josefsson, S. (2021). _Argon2 memory-hard function for password hashing and proof-of-work applications_ (RFC 9106). Internet Engineering Task Force. https://doi.org/10.17487/RFC9106

> Aplicada en: elección de Argon2id y sus parámetros de memoria e iteraciones.

Jones, M., Bradley, J., & Sakimura, N. (2015). _JSON Web Token (JWT)_ (RFC 7519). Internet Engineering Task Force. https://doi.org/10.17487/RFC7519

> Aplicada en: estructura del token de acceso y de refresco.

## Arquitectura de software

Martin, R. C. (2017). _Clean architecture: A craftsman's guide to software structure and design_. Prentice Hall.

> Aplicada en: `02-arquitectura.md`, sección 2. Organización en capas con dependencias dirigidas hacia el dominio.

Evans, E. (2003). _Domain-driven design: Tackling complexity in the heart of software_. Addison-Wesley.

> Aplicada en: modelado del lenguaje del dominio apícola en español (apiario, colmena, visita, postura, temperamento) y delimitación del contexto acotado.

Nygard, M. T. (2018). _Release it! Design and deploy production-ready software_ (2nd ed.). Pragmatic Bookshelf.

> Aplicada en: `05-estrategia-offline-y-sincronizacion.md`, sección 5. Patrón de reintento con espera exponencial y dispersión aleatoria.

## Accesibilidad

Kirkpatrick, A., O Connor, J., Campbell, A., & Cooper, M. (Eds.). (2025, 6 de mayo). _Web Content Accessibility Guidelines (WCAG) 2.1_ [Recomendación del W3C]. World Wide Web Consortium. https://www.w3.org/TR/WCAG21/

> Aplicada en: `08-guia-de-estilo-ui.md`, sección 7, y `14-verificacion-ux.md`, sección 9. Criterios 1.3.1, 1.4.1, 1.4.3, 1.4.10, 1.4.11, 2.1.1, 2.4.7, 2.5.3, 3.3.1 y 4.1.3. La versión consultada es la vigente, publicada el 6 de mayo de 2025.

W3C Accessibility Guidelines Working Group. (2025, 16 de septiembre). _Understanding Success Criterion 2.3.3: Animation from Interactions_. W3C Web Accessibility Initiative. https://www.w3.org/WAI/WCAG21/Understanding/animation-from-interactions.html

> Aplicada en: `13-patrones-de-interfaz.md`, sección 9. El movimiento se desactiva por la preferencia del sistema o desde Ajustes, y ninguna información depende de una animación.

W3C Accessibility Guidelines Working Group. (2026a, 6 de septiembre). _Understanding Success Criterion 1.4.4: Resize Text_. W3C Web Accessibility Initiative. https://www.w3.org/WAI/WCAG21/Understanding/resize-text.html

> Aplicada en: escala tipográfica en `rem` y prueba de texto al 200 % (`08-guia-de-estilo-ui.md`, sección 2.2).

W3C Accessibility Guidelines Working Group. (2026b, 4 de octubre). _Understanding Success Criterion 1.4.6: Contrast (Enhanced)_. W3C Web Accessibility Initiative. https://www.w3.org/WAI/WCAG21/Understanding/contrast-enhanced.html

> Aplicada en: meta de 7:1 para todo texto de la interfaz de campo, en los tres temas (`08-guia-de-estilo-ui.md`, sección 2.1; prueba `tokens.prueba.ts`).

W3C Accessibility Guidelines Working Group. (2026c, 6 de septiembre). _Understanding Success Criterion 2.5.5: Target Size_. W3C Web Accessibility Initiative. https://www.w3.org/WAI/WCAG21/Understanding/target-size.html

> Aplicada en: objetivos táctiles de 56 px, por encima de los 44 × 44 px del criterio (`08-guia-de-estilo-ui.md`, sección 3).

W3C Accessibility Guidelines Working Group. (2026d, 4 de octubre). _Understanding Success Criterion 4.1.3: Status Messages_. W3C Web Accessibility Initiative. https://www.w3.org/WAI/WCAG21/Understanding/status-messages.html

> Aplicada en: sello de guardado, avisos temporales e indicador de envío, que se anuncian sin mover el foco.

## Diseño de interacción, movimiento y usabilidad

Apple Inc. (2025a, 9 de junio). _Accessibility_ [Human Interface Guidelines]. Apple Developer. https://developer.apple.com/design/human-interface-guidelines/accessibility

> Aplicada en: `08-guia-de-estilo-ui.md`, sección 3. Tamaño predeterminado de los controles en iOS (44 × 44 pt) y la separación entre controles como parte de su tamaño; la opción Reduce Motion.

Apple Inc. (2025b, 9 de septiembre). _Motion_ [Human Interface Guidelines]. Apple Developer. https://developer.apple.com/design/human-interface-guidelines/motion

> Aplicada en: `13-patrones-de-interfaz.md`, sección 9. Movimiento opcional, breve y con propósito, que nunca es la única vía de comunicar algo.

Apple Inc. (2026, 24 de marzo). _Sheets_ [Human Interface Guidelines]. Apple Developer. https://developer.apple.com/design/human-interface-guidelines/sheets

> Aplicada en: `13-patrones-de-interfaz.md`, secciones 5 y 6. Hoja con asa y cierre por deslizamiento, y confirmación antes de salir con cambios sin guardar.

Budiu, R. (2017, 25 de junio). _Wizards: Definition and design recommendations_. Nielsen Norman Group. https://www.nngroup.com/articles/wizards/

> Aplicada en: inspección en seis pasos con el paso actual a la vista, orden secuencial y salida a mitad con el estado guardado (`13-patrones-de-interfaz.md`, secciones 3 y 5).

Google. (s. f.-a). _Bottom sheets_ [Documentación de Material Components for Android]. GitHub. https://github.com/material-components/material-components-android/blob/master/docs/components/BottomSheet.md

> Aplicada en: asa de arrastre con un objetivo de 48 dp y cierre al tocar fuera de la hoja o al deslizarla hacia abajo (`13-patrones-de-interfaz.md`, sección 6).

Google. (s. f.-b). _Motion_ [Documentación de Material Components for Android]. GitHub. https://github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md

> Aplicada en: tokens de duración de `globals.css` (150 a 400 ms, equivalentes a Short3–Medium4 de Material 3) y curva estándar `cubic-bezier(0.4, 0, 0.2, 1)` (`14-verificacion-ux.md`, sección 6).

Google. (2026, 13 de noviembre). _Make apps more accessible_. Android Developers. https://developer.android.com/guide/topics/ui/accessibility/apps

> Aplicada en: objetivo táctil mínimo de 48 × 48 dp de la plataforma, que la interfaz de campo eleva a 56 px por los guantes (`08-guia-de-estilo-ui.md`, sección 3).

Laubheimer, P. (2018, 23 de diciembre). _Breadcrumbs: 11 design guidelines for desktop and mobile_. Nielsen Norman Group. https://www.nngroup.com/articles/breadcrumbs/

> Aplicada en: migas que reflejan la jerarquía y no el historial, en una sola línea y acortadas a los últimos niveles en el teléfono (`12-mapa-de-navegacion.md`; `13-patrones-de-interfaz.md`, sección 3).

Laubheimer, P. (2020, 9 de febrero). _Executing UX animations: Duration and motion characteristics_. Nielsen Norman Group. https://www.nngroup.com/articles/animation-duration/

> Aplicada en: duraciones de 100 a 500 ms, alrededor de 100 ms para la respuesta al toque y entradas algo más largas que las salidas (`13-patrones-de-interfaz.md`, sección 9).

Laubheimer, P. (2023, 11 de junio). _Bottom sheets: Definition and UX guidelines_. Nielsen Norman Group. https://www.nngroup.com/articles/bottom-sheet/

> Aplicada en: botón de cierre visible además del asa, hojas solo para interacciones cortas y sin apilarlas (`13-patrones-de-interfaz.md`, sección 6).

Nielsen, J. (1994, 24 de abril). _10 usability heuristics for user interface design_ (revisado el 30 de enero de 2024). Nielsen Norman Group. https://www.nngroup.com/articles/ten-usability-heuristics/

> Aplicada en: `11-auditoria-ux.md`. Las heurísticas H1 a H10 clasifican cada hallazgo de la auditoría.

Tankala, S. (2023, 4 de junio). _Skeleton screens 101_. Nielsen Norman Group. https://www.nngroup.com/articles/skeleton-screens/

> Aplicada en: esqueletos con la forma del contenido en lugar de un indicador giratorio, y nada en las cargas breves: la aplicación espera 300 ms antes de mostrarlos (`13-patrones-de-interfaz.md`, sección 10).

## Documentación técnica de las tecnologías empleadas

Mozilla Foundation. (s. f.-a). _IndexedDB API_. MDN Web Docs. https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API

> Aplicada en: decisión de usar IndexedDB en lugar de `localStorage` para la cola de sincronización y los borradores.

Mozilla Foundation. (s. f.-b). _Progressive web apps_. MDN Web Docs. https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps

> Aplicada en: `ADR-0002`. Estrategia de instalación y funcionamiento sin conexión.

Mozilla Foundation. (2024, 11 de abril). _Vibration API_. MDN Web Docs. https://developer.mozilla.org/en-US/docs/Web/API/Vibration_API

> Aplicada en: vibración corta al elegir y patrón al guardar; la API no hace nada si el dispositivo no vibra (`13-patrones-de-interfaz.md`, sección 8).

Mozilla Foundation. (2025a, 7 de noviembre). _Animation performance and frame rate_. MDN Web Docs. https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/Animation_performance_and_frame_rate

> Aplicada en: meta de 60 cuadros por segundo (16,7 ms por cuadro) y animación solo de `transform` y `opacity` (`14-verificacion-ux.md`, sección 6).

Mozilla Foundation. (2025b, 3 de abril). _Web Locks API_. MDN Web Docs. https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API

> Aplicada en: refresco de sesión serializado entre pestañas, disponible solo en contextos seguros (`apps/pwa/src/lib/api.ts`).

Mozilla Foundation. (2026a, 10 de noviembre). _&lt;dialog&gt; HTML dialog element_. MDN Web Docs. https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog

> Aplicada en: hoja inferior sobre `<dialog>` modal, que se cierra con Escape (`13-patrones-de-interfaz.md`, sección 6).

Mozilla Foundation. (2026b, 16 de noviembre). _overflow CSS property_. MDN Web Docs. https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/overflow

> Aplicada en: recorte `overflow-x: clip` del contenedor de la aplicación, que a diferencia de `hidden` no crea un contenedor de desplazamiento (UX-23).

Mozilla Foundation. (2026c, 10 de junio). _prefers-reduced-motion CSS media feature_. MDN Web Docs. https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion

> Aplicada en: movimiento reducido según la preferencia del sistema.

Mozilla Foundation. (2026d, 26 de junio). _RequestInit_. MDN Web Docs. https://developer.mozilla.org/en-US/docs/Web/API/RequestInit

> Aplicada en: refresco de sesión con `keepalive`, que el navegador no aborta si la página se cierra o se recarga (UX-25).

Mozilla Foundation. (2026e, 28 de septiembre). _View Transition API_. MDN Web Docs. https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API

> Aplicada en: elemento compartido entre la tarjeta de la colmena y la franja de identidad, como mejora progresiva.

PostgreSQL Global Development Group. (2025). _PostgreSQL 17 documentation_. https://www.postgresql.org/docs/17/

> Aplicada en: triggers de inmutabilidad, restricciones CHECK, índices parciales y de trigrama.

Prisma Data. (s. f.). _Prisma ORM documentation_. https://www.prisma.io/docs

> Aplicada en: definición del esquema y gestión de migraciones.

NestJS. (s. f.). _NestJS documentation_. https://docs.nestjs.com

> Aplicada en: estructura modular de la API, guardas de autorización y filtros de excepción.

Vercel. (s. f.). _Next.js documentation_. https://nextjs.org/docs

> Aplicada en: estructura de la PWA con App Router.

## Dominio apícola

FAO, IZSLT, Apimondia & CAAS. (2021). _Good beekeeping practices for sustainable apiculture_ (FAO Animal Production and Health Guidelines No. 25). Food and Agriculture Organization of the United Nations. https://openknowledge.fao.org/handle/20.500.14283/cb5353en

> Aplicada en: definición de los catálogos de diagnóstico y en el fundamento de la trazabilidad como buena práctica apícola reconocida. El documento identifica el registro sistemático de las intervenciones en la colmena como elemento de las buenas prácticas de producción.

FAO. (2020). _Good beekeeping practices: Practical manual on how to identify and control the main diseases of the honeybee (Apis mellifera)_ (TECA — Technologies and practices for small agricultural producers No. 1). Food and Agriculture Organization of the United Nations. https://doi.org/10.4060/ca9182en

> Aplicada en: campos del registro de sanidad y nutrición, incluido el concepto de días de retiro previo a la cosecha.

## Fuente primaria del proyecto

Asociación de Apicultores Botón de Oro. (2026, 1 de diciembre). _Formulario de levantamiento de requerimientos de software_ [Documento interno diligenciado por L. Á. Pérez Sáenz]. La Argentina, Huila, Colombia.

> Fuente de todos los requisitos funcionales y no funcionales de este proyecto. Las citas textuales del cliente que aparecen en la documentación provienen de este documento.

---

## Nota sobre la verificabilidad

Las normas ISO/IEC e ISO/IEC/IEEE son de acceso pagado; las URL remiten a la ficha oficial del organismo, donde se verifica el número, el título y el año de la norma. El resto de las fuentes son de acceso libre.

Las páginas de documentación que cambian con el tiempo (W3C, MDN, Apple, Google, Nielsen Norman Group) se consultaron el 1 de diciembre de 2026. La fecha de cada una es la de su última modificación según la propia página, o «s. f.» si no la muestra. Las guías de Material Design 3 (m3.material.io) no se citan porque su contenido no se pudo leer para verificarlo. En su lugar se cita la documentación oficial de Material Components, también de Google, que publica los mismos valores de movimiento y de hojas inferiores.

Ninguna referencia de este documento fue generada sin verificación. Si alguna fuente resultara inaccesible, debe reportarse como defecto de documentación.
