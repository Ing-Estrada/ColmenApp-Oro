# ADR-0003 · Registros inmutables con enmienda, en tabla única

**Estado:** Aceptada · **Fecha:** 2026-12-01

## Contexto

La tabla 3 del formulario de levantamiento asigna a **ambos** roles la misma prohibición en la columna «¿Qué NO debe poder hacer?»:

> «Modificar las acciones y observaciones que se registraron de una visita previa.»

Esto no es una restricción de permisos entre roles: es una propiedad del sistema. Nadie, en ningún rol, modifica una observación de campo ya asentada. El motivo lo da el objetivo 3 del cliente: la trazabilidad es el valor principal del sistema, y un historial editable no es un historial.

Al mismo tiempo, el cliente registra tres tipos de observación con campos distintos (diagnóstico, cosecha, sanidad) y su consulta dominante es la línea de tiempo de una colmena: «qué le hice» y «qué tocaba hacerle».

## Decisión

Dos decisiones acopladas:

1. **Los registros de campo son inmutables.** No existe `UPDATE` ni `DELETE` sobre ellos. Un error se corrige con una **enmienda**: un asiento nuevo que referencia al original, exige un motivo y conserva ambos. La regla se hace cumplir en tres capas, siendo la de base de datos la que da la garantía real.

2. **Los tres tipos viven en una sola tabla** (`registro_campo`) con un discriminante `tipo` y columnas opcionales por tipo, cuya coherencia garantizan restricciones `CHECK`.

## Alternativas consideradas

### Para la inmutabilidad

**Permitir edición con historial de versiones.** Guardar cada versión y mostrar la última.

Descartada. Es funcionalmente equivalente desde el punto de vista del dato, pero no desde el del usuario: si la interfaz permite editar, el apicultor percibe el registro como mutable, y la pregunta «¿qué anoté realmente ese día?» deja de tener una respuesta visible. La enmienda explícita con motivo obligatorio conserva la intención original del cliente: que el registro previo sea un hecho, no un borrador.

**Permitir edición durante una ventana de gracia** de, por ejemplo, 30 minutos tras la captura.

Descartada, aunque es la alternativa más razonable. Resolvería con elegancia el caso del dedo que toca la opción equivocada con el guante puesto. Se descarta porque crea dos clases de registro con reglas distintas, complica la sincronización offline —¿la ventana corre desde la captura o desde el envío?— y choca con la redacción del cliente, que no admite excepción temporal. Queda anotada como propuesta a validar con el cliente: si la prueba de usabilidad CA-05 revela que la corrección inmediata es frecuente, vale la pena reabrir la discusión.

**Hacer cumplir la inmutabilidad solo en la aplicación.**

Descartada. Un defecto de código, un script de mantenimiento o una consola de administración bastarían para alterar el historial, y el sistema no podría demostrar que no ocurrió. Como la trazabilidad es el valor central, la garantía debe residir donde ninguna capa superior pueda eludirla.

### Para la estructura de tablas

**Tres tablas separadas**, una por tipo de registro.

Es la opción ortodoxa: cada tabla con exactamente sus columnas y sin nulos. Descartada por el caso de uso dominante: la línea de tiempo de una colmena exigiría una unión de tres consultas ordenadas por fecha en cada visualización, y la exportación a XLSX —que es criterio de aceptación del cliente— tendría que coordinar tres orígenes. El beneficio de la normalización no compensa ese costo con tres tipos estables y bien delimitados.

**Una tabla con los atributos en un campo JSON.**

Descartada. Resolvería la flexibilidad, pero renunciaría a la validación en la base de datos: no habría forma de que el motor garantizara que una cosecha de miel trae su tipo de miel. Dado que la integridad es el requisito central, perderla para ganar flexibilidad que nadie pidió es un mal intercambio.

## Consecuencias

**Favorables**

- El historial es demostrablemente íntegro: ni un atacante con credenciales de aplicación puede alterarlo.
- Desaparece la clase de conflicto más difícil de los sistemas offline: sin edición no hay versiones divergentes que fusionar. Ver [ADR-0002](ADR-0002-pwa-offline-first.md) y `docs/05-estrategia-offline-y-sincronizacion.md`.
- La línea de tiempo y la exportación se resuelven con una sola consulta.

**Desfavorables**

- Corregir un error de digitación exige una enmienda, lo que es más lento que editar. Es el costo deliberado de la garantía. Mitigación: la capacitación dedica un módulo específico a explicarlo, porque un usuario que no entienda la enmienda interpretará el sistema como defectuoso la primera vez que se equivoque.
- La tabla única admite nulos por tipo, lo que obliga a mantener cuatro restricciones `CHECK` cuya corrección hay que verificar. Mitigación: las pruebas 5 a 8 de `integridad.sql`.
- Agregar un cuarto tipo de registro implica ampliar la tabla y sus restricciones, no crear una tabla nueva. Con tres tipos estables es asumible; con diez sería un problema.

## Verificación

`apps/api/prisma/pruebas/integridad.sql`, pruebas 1, 2, 3, 5, 6, 7, 8 y 10. Última ejecución: 13 de 13 cumplidas.

## Condiciones de revisión

1. Si el cliente requiere un cuarto o quinto tipo de registro, reevaluar la tabla única.
2. Si la prueba de usabilidad CA-05 muestra que la corrección inmediata tras un toque errado es frecuente, discutir con el cliente la ventana de gracia.
3. Si alguna vez se requiere borrar datos por obligación legal, la inmutabilidad entraría en conflicto y habría que diseñar un mecanismo de anonimización que preserve la cadena.
