-- Verificación de requerimientos (2026-12-11).
--
-- 1. Acompañante de la visita (tabla 6 del formulario: «Visita realizada por»,
--    «Realizado por»). Columna nueva y opcional: los registros existentes
--    quedan sin acompañante y siguen siendo inmutables. Agregar una columna
--    es DDL y no dispara trg_registro_campo_inmutable.
ALTER TABLE "registro_campo" ADD COLUMN "acompanante" VARCHAR(120);

-- 2. Autorización para el tratamiento de datos personales (Ley 1581 de 2012,
--    art. 9). Se guarda la versión aceptada y el momento, para poder probarla.
ALTER TABLE "usuario"
  ADD COLUMN "autorizacion_datos_en" TIMESTAMPTZ(3),
  ADD COLUMN "autorizacion_datos_version" VARCHAR(20);

ALTER TABLE "usuario"
  ADD CONSTRAINT "ck_usuario_autorizacion_completa"
  CHECK (("autorizacion_datos_en" IS NULL) = ("autorizacion_datos_version" IS NULL));
