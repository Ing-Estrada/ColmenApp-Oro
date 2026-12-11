# ADR-0001 · Monolito modular en lugar de microservicios

**Estado:** Aceptada · **Fecha:** 2026-12-01 · **Decide:** Hector Jaime Estrada Toledo

## Contexto

El sistema atiende a una asociación de apicultores con los siguientes parámetros declarados en el formulario de levantamiento:

- 2 roles y 1 usuario por rol hoy; 7 usuarios simultáneos como máximo previsto.
- 200 colmenas proyectadas a dos años; alrededor de 15 000 filas en la tabla principal.
- Tolerancia a indisponibilidad de **una semana**.
- **Sin soporte ni mantenimiento contratado** después de la entrega.
- Sin servicio de alojamiento contratado y sin presupuesto definido.

El último punto es el determinante: quien operará el sistema es el Apicultor Administrador, no un equipo de plataforma.

## Decisión

Se construye un **monolito modular** desplegado como un único contenedor de API más uno de interfaz, con una base de datos PostgreSQL. La organización interna sigue arquitectura limpia por capas (`dominio`, `aplicacion`, `infraestructura`, `presentacion`), con dependencias dirigidas hacia el dominio.

## Alternativas consideradas

### Microservicios

Separar registros, reportes, autenticación y sincronización en servicios independientes.

**Descartada.** Introduciría comunicación de red interna, consistencia eventual, descubrimiento de servicios, trazas distribuidas y varios despliegues coordinados. Ninguno de esos elementos resuelve un problema que el sistema tenga: no hay equipos que necesiten desplegar por separado, no hay componentes con perfiles de escala divergentes y no hay carga que justifique escalar una parte sin la otra. El costo operativo recaería sobre un administrador sin soporte técnico.

### Funciones sin servidor

Desplegar cada caso de uso como función administrada.

**Descartada.** Dos razones concretas. Primera: el arranque en frío castiga justamente la operación crítica, el envío del lote de sincronización al recuperar señal en el campo. Segunda: el modelo de costo por invocación es impredecible para una asociación sin presupuesto definido, mientras que un servidor pequeño tiene costo fijo y conocido.

### Monolito sin separación por capas

Controladores que invocan directamente a Prisma.

**Descartada.** Las reglas de dominio del sistema son su valor principal —la inmutabilidad, la validación cruzada de cosecha, la verosimilitud de la coordenada— y deben poder probarse sin levantar la aplicación ni la base de datos. Acoplarlas al ORM las haría imposibles de verificar de forma aislada.

## Consecuencias

**Favorables**

- Un solo artefacto que desplegar, respaldar y actualizar.
- Transacciones locales: un lote de sincronización se persiste de forma atómica sin coordinación distribuida.
- Depuración trivial comparada con un sistema distribuido.
- Costo de alojamiento mínimo y previsible.

**Desfavorables**

- Todo el sistema se despliega junto; un cambio en reportes obliga a redesplegar la API completa. Aceptable: la ventana de mantenimiento es amplia y la tolerancia a indisponibilidad es de una semana.
- La escalabilidad horizontal exige trabajo adicional (balanceador, sesiones). La API es sin estado, de modo que ese trabajo es posible, pero no está hecho.

## Condiciones de revisión

Esta decisión debería reconsiderarse si se cumple alguna de estas condiciones:

1. Los usuarios simultáneos superan los 100.
2. La asociación contrata un equipo técnico con capacidad de operación continua.
3. Un componente adquiere un perfil de carga radicalmente distinto; por ejemplo, el procesamiento de fotografías de colmenas, previsto como extensión candidata.

Mientras ninguna se cumpla, separar el sistema sería añadir complejidad sin obtener nada a cambio.
