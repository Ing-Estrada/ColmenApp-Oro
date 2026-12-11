# ADR-0002 · PWA offline-first en lugar de aplicación nativa

**Estado:** Aceptada · **Fecha:** 2026-12-01

## Contexto

Del formulario de levantamiento:

| Pregunta                                         | Respuesta del cliente                                                         |
| ------------------------------------------------ | ----------------------------------------------------------------------------- |
| ¿Desde dónde se usará?                           | En el campo                                                                   |
| ¿Debe funcionar sin internet?                    | Sí                                                                            |
| ¿En qué equipos se usará?                        | Computador de escritorio o portátil, celular Android                          |
| ¿Celular iPhone?                                 | No marcado                                                                    |
| ¿Qué le quita más tiempo o le causa más errores? | Llevar los registros en campo; sacar la libreta obliga a quitarse los guantes |

Dos requisitos se combinan: funcionamiento sin red y uso en dos clases de dispositivo, sin iOS entre ellas.

## Decisión

Una **aplicación web progresiva (PWA)** construida con Next.js 15, instalable en Android y en escritorio, con IndexedDB (mediante Dexie) como almacenamiento local autoritativo en el momento de la captura y un trabajador de servicio para la operación sin conexión.

## Alternativas consideradas

### Aplicación nativa de Android

**Descartada.** Exigiría una segunda aplicación para el escritorio del administrador, con lo que habría dos bases de código. Además introduciría el ciclo de publicación en Google Play: cada corrección tardaría días en llegar al apicultor, y durante la fase de ajuste de la interfaz de campo —donde se esperan varias iteraciones a partir de las pruebas de usabilidad con guantes— esa latencia es un costo real. La asociación tampoco tiene cuenta de desarrollador.

### Aplicación multiplataforma (React Native, Flutter)

**Descartada.** Resolvería el problema de la doble base de código, pero mantiene el ciclo de tienda y añade una cadena de compilación nativa que el administrador tendría que poder reconstruir sin soporte. El cliente no pidió ninguna capacidad que exija acceso nativo: la geolocalización y el almacenamiento local están disponibles en la plataforma web.

### Aplicación web convencional, sin capacidad offline

**Descartada.** Incumple un requisito explícito. Vale la pena nombrar por qué incumplirlo sería grave y no solo incómodo: el cliente indicó que la alternativa a registrar en el momento es confiar en la memoria, y que ya comprobaron que la memoria falla «incluso con apicultores experimentados». Un registro perdido significa volver al apiario o perder el dato.

## Consecuencias

**Favorables**

- Una sola base de código para campo y oficina.
- Despliegue inmediato: una corrección llega al apicultor al recargar.
- Instalable sin tienda de aplicaciones ni cuenta de desarrollador.
- El escritorio del administrador obtiene la misma aplicación sin trabajo adicional.

**Desfavorables**

- Sin iOS plenamente soportado. El cliente no lo pidió, pero si en el futuro aparece un iPhone, las limitaciones de almacenamiento y de notificaciones de Safari obligarían a revisar esta decisión.
- El almacenamiento del navegador puede ser desalojado bajo presión de espacio. Mitigación: se solicita `navigator.storage.persist()`.
- La Background Sync API no está disponible en todos los navegadores, por lo que la sincronización no puede depender de ella; se usa como refuerzo oportunista y los disparadores principales son los eventos de red y de apertura de la aplicación.

## Condiciones de revisión

1. Aparición de dispositivos iOS en la operación de la asociación.
2. Necesidad de capacidades sin equivalente web, como acceso a Bluetooth de básculas de colmena o cámara con control de exposición.
3. Si las pruebas de campo revelan desalojo real del almacenamiento del navegador, lo que convertiría el riesgo teórico en un defecto.
