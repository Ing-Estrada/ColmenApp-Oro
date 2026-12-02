-- Verificación de las reglas de integridad e inmutabilidad del modelo de datos.
--
-- Ejecutar contra una base de datos con el esquema de Prisma y la migración
-- 20261201120000_integridad_e_inmutabilidad ya aplicados:
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/prisma/pruebas/integridad.sql
--
-- Cada bloque comprueba una regla de negocio y aborta con un mensaje explícito
-- si la regla no se cumple. Todo ocurre dentro de una transacción que se
-- revierte al final, por lo que el script no deja datos en la base.

BEGIN;

-- ── Datos mínimos de prueba ──────────────────────────────────────────────────
-- Nombres propios del script: no deben chocar con los datos reales ni con la
-- carga inicial (que crea «Apiario El Jardín»), para que el script pueda
-- correr sobre cualquier base sin fallar por unicidad.


INSERT INTO usuario (id, usuario, nombre_completo, rol, contrasena_hash, creado_en, actualizado_en)
VALUES ('11111111-1111-4111-8111-111111111111', 'verificacion.integridad',
        'Registrador de Prueba', 'REGISTRADOR', 'hash-de-prueba', now(), now());

INSERT INTO apiario (id, nombre, vereda, creado_en, actualizado_en)
VALUES ('22222222-2222-4222-8222-222222222222', 'Apiario de verificación de integridad', 'Betania', now(), now());

INSERT INTO colmena (id, codigo, apiario_id, creado_en, actualizado_en)
VALUES ('33333333-3333-4333-8333-333333333333', 'VERIF-INTEGRIDAD-001',
        '22222222-2222-4222-8222-222222222222', now(), now());

INSERT INTO registro_campo (
  id, id_cliente, tipo, colmena_id, registrado_por_id,
  fecha_evento, capturado_en,
  estado_camara_cria, numero_cuadros, postura, reservas_miel, temperamento
) VALUES (
  '44444444-4444-4444-8444-444444444444', '55555555-5555-4555-8555-555555555555',
  'DIAGNOSTICO', '33333333-3333-4333-8333-333333333333',
  '11111111-1111-4111-8111-111111111111',
  now(), now(),
  'BUENO', 8, 'BUENA_POSTURA', 'SUFICIENTE', 'NOBLE'
);

-- ── Prueba 1 · Un registro de campo no se puede modificar ────────────────────

DO $$
BEGIN
  UPDATE registro_campo SET numero_cuadros = 10
  WHERE id = '44444444-4444-4444-8444-444444444444';
  RAISE EXCEPTION 'FALLO prueba 1: se permitió modificar un registro inmutable';
EXCEPTION
  WHEN restrict_violation THEN
    RAISE NOTICE 'OK prueba 1: el UPDATE sobre registro_campo fue bloqueado';
END $$;

-- ── Prueba 2 · Un registro de campo no se puede eliminar ─────────────────────

DO $$
BEGIN
  DELETE FROM registro_campo WHERE id = '44444444-4444-4444-8444-444444444444';
  RAISE EXCEPTION 'FALLO prueba 2: se permitió eliminar un registro inmutable';
EXCEPTION
  WHEN restrict_violation THEN
    RAISE NOTICE 'OK prueba 2: el DELETE sobre registro_campo fue bloqueado';
END $$;

-- ── Prueba 3 · La columna recalculable sí admite actualización ───────────────
-- ubicacion_verosimil se deriva en el servidor y no es una observación del
-- apicultor, por lo que debe poder recalcularse sin violar la inmutabilidad.

DO $$
BEGIN
  UPDATE registro_campo SET ubicacion_verosimil = true
  WHERE id = '44444444-4444-4444-8444-444444444444';
  RAISE NOTICE 'OK prueba 3: ubicacion_verosimil se puede recalcular';
EXCEPTION
  WHEN restrict_violation THEN
    RAISE EXCEPTION 'FALLO prueba 3: el recálculo de ubicacion_verosimil fue bloqueado';
END $$;

-- ── Prueba 4 · Idempotencia: id_cliente es único ────────────────────────────
-- Garantiza que un reenvío de la cola de sincronización no duplique el dato.

DO $$
BEGIN
  INSERT INTO registro_campo (
    id, id_cliente, tipo, colmena_id, registrado_por_id,
    fecha_evento, capturado_en,
    estado_camara_cria, numero_cuadros, postura, reservas_miel, temperamento
  ) VALUES (
    gen_random_uuid(), '55555555-5555-4555-8555-555555555555',
    'DIAGNOSTICO', '33333333-3333-4333-8333-333333333333',
    '11111111-1111-4111-8111-111111111111', now(), now(),
    'REGULAR', 6, 'BLOQUEADA', 'ESCASA', 'DEFENSIVO'
  );
  RAISE EXCEPTION 'FALLO prueba 4: se aceptó un id_cliente duplicado';
EXCEPTION
  WHEN unique_violation THEN
    RAISE NOTICE 'OK prueba 4: el id_cliente duplicado fue rechazado';
END $$;

-- ── Prueba 5 · Un diagnóstico incompleto se rechaza ─────────────────────────

DO $$
BEGIN
  INSERT INTO registro_campo (
    id, id_cliente, tipo, colmena_id, registrado_por_id, fecha_evento, capturado_en,
    estado_camara_cria
  ) VALUES (
    gen_random_uuid(), gen_random_uuid(), 'DIAGNOSTICO',
    '33333333-3333-4333-8333-333333333333',
    '11111111-1111-4111-8111-111111111111', now(), now(), 'BUENO'
  );
  RAISE EXCEPTION 'FALLO prueba 5: se aceptó un diagnóstico sin postura ni temperamento';
EXCEPTION
  WHEN check_violation THEN
    RAISE NOTICE 'OK prueba 5: el diagnóstico incompleto fue rechazado';
END $$;

-- ── Prueba 6 · Cosecha de miel sin tipo de miel se rechaza ──────────────────

DO $$
BEGIN
  INSERT INTO registro_campo (
    id, id_cliente, tipo, colmena_id, registrado_por_id, fecha_evento, capturado_en,
    producto, cantidad_kg
  ) VALUES (
    gen_random_uuid(), gen_random_uuid(), 'COSECHA',
    '33333333-3333-4333-8333-333333333333',
    '11111111-1111-4111-8111-111111111111', now(), now(), 'MIEL', 12.5
  );
  RAISE EXCEPTION 'FALLO prueba 6: se aceptó una cosecha de miel sin tipo de miel';
EXCEPTION
  WHEN check_violation THEN
    RAISE NOTICE 'OK prueba 6: la cosecha de miel sin tipo fue rechazada';
END $$;

-- ── Prueba 7 · Cosecha de polen con tipo de miel se rechaza ─────────────────

DO $$
BEGIN
  INSERT INTO registro_campo (
    id, id_cliente, tipo, colmena_id, registrado_por_id, fecha_evento, capturado_en,
    producto, cantidad_kg, tipo_miel
  ) VALUES (
    gen_random_uuid(), gen_random_uuid(), 'COSECHA',
    '33333333-3333-4333-8333-333333333333',
    '11111111-1111-4111-8111-111111111111', now(), now(),
    'POLEN', 2.0, 'MULTIFLORAL'
  );
  RAISE EXCEPTION 'FALLO prueba 7: se aceptó polen con tipo de miel';
EXCEPTION
  WHEN check_violation THEN
    RAISE NOTICE 'OK prueba 7: el polen con tipo de miel fue rechazado';
END $$;

-- ── Prueba 8 · Un registro no puede llevar campos de otro tipo ──────────────

DO $$
BEGIN
  INSERT INTO registro_campo (
    id, id_cliente, tipo, colmena_id, registrado_por_id, fecha_evento, capturado_en,
    producto, cantidad_kg, tipo_miel, temperamento
  ) VALUES (
    gen_random_uuid(), gen_random_uuid(), 'COSECHA',
    '33333333-3333-4333-8333-333333333333',
    '11111111-1111-4111-8111-111111111111', now(), now(),
    'MIEL', 5.0, 'MONOFLORAL', 'NOBLE'
  );
  RAISE EXCEPTION 'FALLO prueba 8: una cosecha aceptó el temperamento de un diagnóstico';
EXCEPTION
  WHEN check_violation THEN
    RAISE NOTICE 'OK prueba 8: los campos ajenos al tipo fueron rechazados';
END $$;

-- ── Prueba 9 · Coordenadas fuera de rango se rechazan ───────────────────────

DO $$
BEGIN
  INSERT INTO registro_campo (
    id, id_cliente, tipo, colmena_id, registrado_por_id, fecha_evento, capturado_en,
    producto_aplicado, motivo, dosis, unidad_dosis, latitud, longitud
  ) VALUES (
    gen_random_uuid(), gen_random_uuid(), 'SANIDAD',
    '33333333-3333-4333-8333-333333333333',
    '11111111-1111-4111-8111-111111111111', now(), now(),
    'Acido oxalico', 'Control de varroa', 3.5, 'GR', 95.0, -75.9
  );
  RAISE EXCEPTION 'FALLO prueba 9: se aceptó una latitud de 95 grados';
EXCEPTION
  WHEN check_violation THEN
    RAISE NOTICE 'OK prueba 9: la coordenada fuera de rango fue rechazada';
END $$;

-- ── Prueba 10 · La enmienda sí se puede insertar y no modificar ─────────────

INSERT INTO enmienda (id, id_cliente, registro_original_id, autor_id, motivo, correcciones, capturado_en)
VALUES (
  '66666666-6666-4666-8666-666666666666', '77777777-7777-4777-8777-777777777777',
  '44444444-4444-4444-8444-444444444444', '11111111-1111-4111-8111-111111111111',
  'Se anoto 8 cuadros y eran 9', '{"numeroCuadros": 9}'::jsonb, now()
);

DO $$
BEGIN
  UPDATE enmienda SET motivo = 'otro motivo'
  WHERE id = '66666666-6666-4666-8666-666666666666';
  RAISE EXCEPTION 'FALLO prueba 10: se permitió modificar una enmienda';
EXCEPTION
  WHEN restrict_violation THEN
    RAISE NOTICE 'OK prueba 10: la enmienda es de solo inserción';
END $$;

-- ── Prueba 11 · Una colmena con registros no se puede borrar ───────────────
-- onDelete: Restrict protege la trazabilidad histórica.

DO $$
BEGIN
  DELETE FROM colmena WHERE id = '33333333-3333-4333-8333-333333333333';
  RAISE EXCEPTION 'FALLO prueba 11: se borró una colmena con historial';
EXCEPTION
  WHEN foreign_key_violation THEN
    RAISE NOTICE 'OK prueba 11: la colmena con historial está protegida';
END $$;

-- ── Prueba 12 · Una tarea debe tener un único ámbito ───────────────────────

DO $$
BEGIN
  INSERT INTO tarea_programada (
    id, apiario_id, colmena_id, creada_por_id, descripcion, fecha_objetivo,
    creado_en, actualizado_en
  ) VALUES (
    gen_random_uuid(), '22222222-2222-4222-8222-222222222222',
    '33333333-3333-4333-8333-333333333333',
    '11111111-1111-4111-8111-111111111111',
    'Revisar reservas', current_date, now(), now()
  );
  RAISE EXCEPTION 'FALLO prueba 12: se aceptó una tarea con dos ámbitos';
EXCEPTION
  WHEN check_violation THEN
    RAISE NOTICE 'OK prueba 12: la tarea con doble ámbito fue rechazada';
END $$;

-- ── Prueba 13 · La bitácora de auditoría es de solo inserción ──────────────

INSERT INTO bitacora_auditoria (id, actor_id, accion, entidad, entidad_id, creado_en)
VALUES (gen_random_uuid(), '11111111-1111-4111-8111-111111111111', 'CREACION',
        'registro_campo', '44444444-4444-4444-8444-444444444444', now());

DO $$
BEGIN
  DELETE FROM bitacora_auditoria WHERE entidad = 'registro_campo';
  RAISE EXCEPTION 'FALLO prueba 13: se permitió borrar un asiento de auditoría';
EXCEPTION
  WHEN restrict_violation THEN
    RAISE NOTICE 'OK prueba 13: la bitácora de auditoría es inmutable';
END $$;

-- ── Resultado ──────────────────────────────────────────────────────────────

DO $$
BEGIN
  RAISE NOTICE '';
  RAISE NOTICE 'Las 13 verificaciones de integridad se cumplieron.';
END $$;

ROLLBACK;
