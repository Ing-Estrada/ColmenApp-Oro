# Referencias

Formato APA 7. Todas las fuentes fueron consultadas y verificadas; cada una incluye DOI o URL comprobable.

## Marco legal colombiano

Congreso de la República de Colombia. (2012). *Ley Estatutaria 1581 de 2012, por la cual se dictan disposiciones generales para la protección de datos personales*. Diario Oficial No. 48.587. http://www.secretariasenado.gov.co/senado/basedoc/ley_1581_2012.html

> Aplicada en: `04-seguridad-y-privacidad.md`, sección 1. Fundamenta el principio de minimización en el tratamiento de los datos de los usuarios internos.

## Ingeniería de requisitos y calidad del software

International Organization for Standardization & International Electrotechnical Commission. (2011). *ISO/IEC 25010:2011. Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — System and software quality models*. https://www.iso.org/standard/35733.html

> Aplicada en: `01-especificacion-requisitos-srs.md`, sección 4. Las características de calidad del modelo organizan la clasificación de los requisitos no funcionales.

International Organization for Standardization, International Electrotechnical Commission & Institute of Electrical and Electronics Engineers. (2018). *ISO/IEC/IEEE 29148:2018. Systems and software engineering — Life cycle processes — Requirements engineering*. https://www.iso.org/standard/72089.html

> Aplicada en: estructura completa del SRS, incluida la trazabilidad bidireccional entre requisitos, criterios de aceptación y pruebas.

## Seguridad de aplicaciones

OWASP Foundation. (2021). *OWASP Top 10: The ten most critical web application security risks*. https://owasp.org/Top10/

> Aplicada en: `SECURITY.md`. Tabla de correspondencia entre cada riesgo y el control implementado.

OWASP Foundation. (2025). *OWASP Application Security Verification Standard 5.0.0*. https://owasp.org/www-project-application-security-verification-standard/

> Aplicada en: `04-seguridad-y-privacidad.md`. Criterios de verificación de autenticación, control de acceso y registro de eventos.

Temoshok, D., Fenton, J. L., Choong, Y.-Y., Lefkovitz, N., Regenscheid, A., Galluzzo, R., & Richer, J. P. (2025). *Digital identity guidelines: Authentication and authenticator management* (NIST Special Publication 800-63B-4). National Institute of Standards and Technology. https://doi.org/10.6028/NIST.SP.800-63B-4

> Aplicada en: `packages/shared/src/dominio/autenticacion.ts`. Fundamenta la política de contraseña basada en longitud mínima en lugar de reglas de composición obligatorias.

Biryukov, A., Dinu, D., Khovratovich, D., & Josefsson, S. (2021). *Argon2 memory-hard function for password hashing and proof-of-work applications* (RFC 9106). Internet Engineering Task Force. https://doi.org/10.17487/RFC9106

> Aplicada en: elección de Argon2id y sus parámetros de memoria e iteraciones.

Jones, M., Bradley, J., & Sakimura, N. (2015). *JSON Web Token (JWT)* (RFC 7519). Internet Engineering Task Force. https://doi.org/10.17487/RFC7519

> Aplicada en: estructura del token de acceso y de refresco.

## Arquitectura de software

Martin, R. C. (2017). *Clean architecture: A craftsman's guide to software structure and design*. Prentice Hall.

> Aplicada en: `02-arquitectura.md`, sección 2. Organización en capas con dependencias dirigidas hacia el dominio.

Evans, E. (2003). *Domain-driven design: Tackling complexity in the heart of software*. Addison-Wesley.

> Aplicada en: modelado del lenguaje del dominio apícola en español (apiario, colmena, visita, postura, temperamento) y delimitación del contexto acotado.

Nygard, M. T. (2018). *Release it! Design and deploy production-ready software* (2nd ed.). Pragmatic Bookshelf.

> Aplicada en: `05-estrategia-offline-y-sincronizacion.md`, sección 5. Patrón de reintento con espera exponencial y dispersión aleatoria.

## Accesibilidad

World Wide Web Consortium. (2018). *Web Content Accessibility Guidelines (WCAG) 2.1*. https://www.w3.org/TR/WCAG21/

> Aplicada en: `08-guia-de-estilo-ui.md`, sección 7. Criterios 1.4.1, 1.4.3, 1.4.11, 2.1.1, 2.5.5, 3.3.1 y 4.1.3.

## Documentación técnica de las tecnologías empleadas

Mozilla Foundation. (s. f.). *IndexedDB API*. MDN Web Docs. https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API

> Aplicada en: decisión de usar IndexedDB en lugar de `localStorage` para la cola de sincronización.

Mozilla Foundation. (s. f.). *Progressive web apps*. MDN Web Docs. https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps

> Aplicada en: `ADR-0002`. Estrategia de instalación y funcionamiento sin conexión.

PostgreSQL Global Development Group. (2025). *PostgreSQL 17 documentation*. https://www.postgresql.org/docs/17/

> Aplicada en: triggers de inmutabilidad, restricciones CHECK, índices parciales y de trigrama.

Prisma Data. (s. f.). *Prisma ORM documentation*. https://www.prisma.io/docs

> Aplicada en: definición del esquema y gestión de migraciones.

NestJS. (s. f.). *NestJS documentation*. https://docs.nestjs.com

> Aplicada en: estructura modular de la API, guardas de autorización y filtros de excepción.

Vercel. (s. f.). *Next.js documentation*. https://nextjs.org/docs

> Aplicada en: estructura de la PWA con App Router.

## Dominio apícola

FAO, IZSLT, Apimondia & CAAS. (2021). *Good beekeeping practices for sustainable apiculture* (FAO Animal Production and Health Guidelines No. 25). Food and Agriculture Organization of the United Nations. https://openknowledge.fao.org/handle/20.500.14283/cb5353en

> Aplicada en: definición de los catálogos de diagnóstico y en el fundamento de la trazabilidad como buena práctica apícola reconocida. El documento identifica el registro sistemático de las intervenciones en la colmena como elemento de las buenas prácticas de producción.

FAO. (2020). *Good beekeeping practices: Practical manual on how to identify and control the main diseases of the honeybee (Apis mellifera)* (TECA — Technologies and practices for small agricultural producers No. 1). Food and Agriculture Organization of the United Nations. https://doi.org/10.4060/ca9182en

> Aplicada en: campos del registro de sanidad y nutrición, incluido el concepto de días de retiro previo a la cosecha.

## Fuente primaria del proyecto

Asociación de Apicultores Botón de Oro. (2026, 1 de diciembre). *Formulario de levantamiento de requerimientos de software* [Documento interno diligenciado por L. Á. Pérez Sáenz]. La Argentina, Huila, Colombia.

> Fuente de todos los requisitos funcionales y no funcionales de este proyecto. Las citas textuales del cliente que aparecen en la documentación provienen de este documento.

---

## Nota sobre la verificabilidad

Las normas ISO/IEC e ISO/IEC/IEEE son de acceso pagado; las URL remiten a la ficha oficial del organismo, donde se verifica el número, el título y el año de la norma. El resto de las fuentes son de acceso libre.

Ninguna referencia de este documento fue generada sin verificación. Si alguna fuente resultara inaccesible, debe reportarse como defecto de documentación.
