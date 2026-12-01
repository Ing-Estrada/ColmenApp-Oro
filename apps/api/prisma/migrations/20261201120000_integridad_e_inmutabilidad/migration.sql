-- ColmenApp Oro — integridad de dominio e inmutabilidad de registros
--
-- Esta migración se escribe a mano porque expresa reglas de negocio que Prisma
-- no modela: restricciones CHECK por tipo de registro y triggers que impiden
-- modificar o borrar un registro de campo.
--
-- Requisitos atendidos: RF-07, RNF-08, y la restricción de la tabla 3 del
-- formulario de levantamiento («no puede modificar las acciones y
-- observaciones que se registraron de una visita previa»).
--
-- Aplicar DESPUÉS de la migración inicial generada por Prisma.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Coherencia de columnas por tipo de registro
-- ─────────────────────────────────────────────────────────────────────────────
-- La tabla única `registro_campo` admite tres tipos. Sin estas restricciones,
-- nada impediría una fila de cosecha con temperamento de abejas, lo que
-- corrompería silenciosamente los reportes del administrador.

ALTER TABLE registro_campo
  ADD CONSTRAINT chk_registro_diagnostico_completo CHECK (
    tipo <> 'DIAGNOSTICO' OR (
      estado_camara_cria IS NOT NULL
      AND numero_cuadros IS NOT NULL
      AND postura IS NOT NULL
      AND reservas_miel IS NOT NULL
      AND temperamento IS NOT NULL
    )
  );

ALTER TABLE registro_campo
  ADD CONSTRAINT chk_registro_cosecha_completo CHECK (
    tipo <> 'COSECHA' OR (
      producto IS NOT NULL
      AND cantidad_kg IS NOT NULL
      AND cantidad_kg > 0
      -- El tipo de miel es obligatorio para miel y prohibido para los demás.
      AND ((producto = 'MIEL' AND tipo_miel IS NOT NULL)
           OR (producto <> 'MIEL' AND tipo_miel IS NULL))
    )
  );

ALTER TABLE registro_campo
  ADD CONSTRAINT chk_registro_sanidad_completo CHECK (
    tipo <> 'SANIDAD' OR (
      producto_aplicado IS NOT NULL
      AND motivo IS NOT NULL
      AND dosis IS NOT NULL
      AND dosis > 0
      AND unidad_dosis IS NOT NULL
    )
  );

-- Campos que no pertenecen al tipo deben permanecer nulos.
ALTER TABLE registro_campo
  ADD CONSTRAINT chk_registro_sin_campos_ajenos CHECK (
    (tipo = 'DIAGNOSTICO' OR (estado_camara_cria IS NULL AND numero_cuadros IS NULL
      AND postura IS NULL AND reservas_miel IS NULL AND temperamento IS NULL))
    AND (tipo = 'COSECHA' OR (producto IS NULL AND cantidad_kg IS NULL AND tipo_miel IS NULL))
    AND (tipo = 'SANIDAD' OR (producto_aplicado IS NULL AND motivo IS NULL
      AND dosis IS NULL AND unidad_dosis IS NULL AND dias_retiro IS NULL))
  );

-- Coordenadas válidas en EPSG:4326, o ambas nulas.
ALTER TABLE registro_campo
  ADD CONSTRAINT chk_registro_coordenadas CHECK (
    (latitud IS NULL AND longitud IS NULL)
    OR (latitud BETWEEN -90 AND 90 AND longitud BETWEEN -180 AND 180)
  );

ALTER TABLE registro_campo
  ADD CONSTRAINT chk_registro_numero_cuadros CHECK (
    numero_cuadros IS NULL OR (numero_cuadros >= 0 AND numero_cuadros <= 40)
  );

-- Una tarea programada pertenece a una colmena o a un apiario, nunca a ninguno
-- de los dos ni a los dos a la vez.
ALTER TABLE tarea_programada
  ADD CONSTRAINT chk_tarea_un_solo_ambito CHECK (
    (colmena_id IS NOT NULL AND apiario_id IS NULL)
    OR (colmena_id IS NULL AND apiario_id IS NOT NULL)
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Inmutabilidad de los registros de campo
-- ─────────────────────────────────────────────────────────────────────────────
-- La aplicación ya evita el UPDATE, pero la garantía debe sobrevivir a un
-- defecto de código, a una consola de administración o a un script ad hoc. El
-- control se ubica por tanto en el motor de base de datos.
--
-- La única excepción es `ubicacion_verosimil`: se calcula en el servidor al
-- recibir el registro y puede recalcularse si se corrige el polígono de
-- referencia, sin que ello altere ninguna observación del apicultor.

CREATE OR REPLACE FUNCTION fn_bloquear_modificacion_registro()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION
      'Los registros de campo no se eliminan. Use una enmienda (tabla enmienda).'
      USING ERRCODE = 'restrict_violation';
  END IF;

  -- Se compara la fila completa salvo la columna recalculable.
  IF (to_jsonb(NEW) - 'ubicacion_verosimil') IS DISTINCT FROM
     (to_jsonb(OLD) - 'ubicacion_verosimil') THEN
    RAISE EXCEPTION
      'El registro % es inmutable. Registre una enmienda en lugar de modificarlo.', OLD.id
      USING ERRCODE = 'restrict_violation';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_registro_campo_inmutable
  BEFORE UPDATE OR DELETE ON registro_campo
  FOR EACH ROW
  EXECUTE FUNCTION fn_bloquear_modificacion_registro();

-- Las enmiendas y la bitácora son igualmente de solo inserción: una enmienda
-- editable reabriría la puerta que la inmutabilidad cierra.
CREATE OR REPLACE FUNCTION fn_solo_insercion()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'La tabla % admite únicamente inserciones.', TG_TABLE_NAME
    USING ERRCODE = 'restrict_violation';
END;
$$;

CREATE TRIGGER trg_enmienda_solo_insercion
  BEFORE UPDATE OR DELETE ON enmienda
  FOR EACH ROW
  EXECUTE FUNCTION fn_solo_insercion();

CREATE TRIGGER trg_bitacora_solo_insercion
  BEFORE UPDATE OR DELETE ON bitacora_auditoria
  FOR EACH ROW
  EXECUTE FUNCTION fn_solo_insercion();

CREATE TRIGGER trg_visita_solo_insercion
  BEFORE UPDATE OR DELETE ON visita
  FOR EACH ROW
  EXECUTE FUNCTION fn_solo_insercion();

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Índices de apoyo a los reportes bimensuales
-- ─────────────────────────────────────────────────────────────────────────────
-- El cliente consulta los tres informes cada dos meses. Estos índices
-- parciales sirven esas consultas sin penalizar la escritura en campo.

CREATE INDEX idx_registro_cosecha_producto
  ON registro_campo (producto, fecha_evento DESC)
  WHERE tipo = 'COSECHA';

CREATE INDEX idx_registro_diagnostico_temperamento
  ON registro_campo (temperamento, fecha_evento DESC)
  WHERE tipo = 'DIAGNOSTICO';

CREATE INDEX idx_registro_sanidad_motivo
  ON registro_campo (fecha_evento DESC)
  WHERE tipo = 'SANIDAD';

-- Búsqueda insensible a acentos y mayúsculas sobre notas y códigos (RF-04).
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX idx_colmena_codigo_trgm
  ON colmena USING gin (codigo gin_trgm_ops);

CREATE INDEX idx_registro_notas_trgm
  ON registro_campo USING gin (notas gin_trgm_ops)
  WHERE notas IS NOT NULL;

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Comentarios de documentación en el catálogo
-- ─────────────────────────────────────────────────────────────────────────────

COMMENT ON TABLE registro_campo IS
  'Registros de campo inmutables (diagnóstico, cosecha, sanidad). Corrección mediante la tabla enmienda.';
COMMENT ON COLUMN registro_campo.id_cliente IS
  'UUID generado en el dispositivo. Clave de idempotencia de la sincronización offline.';
COMMENT ON COLUMN registro_campo.capturado_en IS
  'Momento de la captura en campo; puede anteceder a creado_en en días si no hubo red.';
COMMENT ON TABLE bitacora_auditoria IS
  'Bitácora de solo inserción. Responde a quién hizo cada cambio y cuándo (RNF-08).';
