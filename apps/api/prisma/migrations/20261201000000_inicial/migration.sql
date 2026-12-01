-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('REGISTRADOR', 'ADMINISTRADOR');

-- CreateEnum
CREATE TYPE "EstadoColmena" AS ENUM ('ACTIVA', 'DEBIL', 'EN_RECUPERACION', 'PERDIDA', 'TRASLADADA');

-- CreateEnum
CREATE TYPE "TipoRegistro" AS ENUM ('DIAGNOSTICO', 'COSECHA', 'SANIDAD');

-- CreateEnum
CREATE TYPE "EstadoCamaraCria" AS ENUM ('BUENO', 'REGULAR', 'MALO', 'BLOQUEO');

-- CreateEnum
CREATE TYPE "Postura" AS ENUM ('BUENA_POSTURA', 'BLOQUEADA', 'SIN_RESERVAS_MIEL', 'CON_PAN_DE_ABEJA');

-- CreateEnum
CREATE TYPE "NivelReservaMiel" AS ENUM ('ABUNDANTE', 'SUFICIENTE', 'ESCASA', 'NULA');

-- CreateEnum
CREATE TYPE "Temperamento" AS ENUM ('NOBLE', 'DEFENSIVO', 'ALTAMENTE_DEFENSIVO');

-- CreateEnum
CREATE TYPE "ProductoCosecha" AS ENUM ('MIEL', 'POLEN', 'PROPOLEO');

-- CreateEnum
CREATE TYPE "TipoMiel" AS ENUM ('MONOFLORAL', 'MULTIFLORAL', 'ALTA_MONTANA');

-- CreateEnum
CREATE TYPE "UnidadDosis" AS ENUM ('KG', 'GR', 'ML');

-- CreateEnum
CREATE TYPE "EstadoTarea" AS ENUM ('PENDIENTE', 'EN_CURSO', 'COMPLETADA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "AccionAuditoria" AS ENUM ('INICIO_SESION', 'INICIO_SESION_FALLIDO', 'CIERRE_SESION', 'CREACION', 'ENMIENDA', 'ACTUALIZACION', 'EXPORTACION', 'CAMBIO_CONTRASENA', 'INTENTO_MODIFICACION_BLOQUEADO');

-- CreateTable
CREATE TABLE "usuario" (
    "id" UUID NOT NULL,
    "usuario" VARCHAR(40) NOT NULL,
    "nombre_completo" VARCHAR(120) NOT NULL,
    "telefono" VARCHAR(15),
    "rol" "Rol" NOT NULL,
    "contrasena_hash" VARCHAR(255) NOT NULL,
    "version_sesion" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "ultimo_acceso_en" TIMESTAMPTZ(3),
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sesion_refresco" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "token_hash" VARCHAR(255) NOT NULL,
    "dispositivo_id" UUID,
    "expira_en" TIMESTAMPTZ(3) NOT NULL,
    "revocada_en" TIMESTAMPTZ(3),
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sesion_refresco_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "apiario" (
    "id" UUID NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "vereda" VARCHAR(120),
    "municipio" VARCHAR(120) NOT NULL DEFAULT 'La Argentina',
    "departamento" VARCHAR(120) NOT NULL DEFAULT 'Huila',
    "latitud" DECIMAL(9,6),
    "longitud" DECIMAL(9,6),
    "altitud_metros" INTEGER,
    "notas" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "apiario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "colmena" (
    "id" UUID NOT NULL,
    "codigo" VARCHAR(30) NOT NULL,
    "apiario_id" UUID NOT NULL,
    "estado" "EstadoColmena" NOT NULL DEFAULT 'ACTIVA',
    "latitud" DECIMAL(9,6),
    "longitud" DECIMAL(9,6),
    "instalada_en" DATE,
    "origen" VARCHAR(120),
    "notas" TEXT,
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "colmena_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visita" (
    "id" UUID NOT NULL,
    "id_cliente" UUID NOT NULL,
    "apiario_id" UUID NOT NULL,
    "realizada_por_id" UUID NOT NULL,
    "fecha_visita" TIMESTAMPTZ(3) NOT NULL,
    "acompanante" VARCHAR(120),
    "latitud" DECIMAL(9,6),
    "longitud" DECIMAL(9,6),
    "observaciones" TEXT,
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visita_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "registro_campo" (
    "id" UUID NOT NULL,
    "id_cliente" UUID NOT NULL,
    "tipo" "TipoRegistro" NOT NULL,
    "colmena_id" UUID NOT NULL,
    "visita_id" UUID,
    "registrado_por_id" UUID NOT NULL,
    "fecha_evento" TIMESTAMPTZ(3) NOT NULL,
    "capturado_en" TIMESTAMPTZ(3) NOT NULL,
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "latitud" DECIMAL(9,6),
    "longitud" DECIMAL(9,6),
    "precision_metros" DECIMAL(7,2),
    "ubicacion_verosimil" BOOLEAN,
    "notas" TEXT,
    "estado_camara_cria" "EstadoCamaraCria",
    "numero_cuadros" INTEGER,
    "postura" "Postura",
    "reservas_miel" "NivelReservaMiel",
    "temperamento" "Temperamento",
    "faltantes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "producto" "ProductoCosecha",
    "cantidad_kg" DECIMAL(8,3),
    "tipo_miel" "TipoMiel",
    "producto_aplicado" VARCHAR(120),
    "motivo" VARCHAR(200),
    "dosis" DECIMAL(10,3),
    "unidad_dosis" "UnidadDosis",
    "dias_retiro" INTEGER,

    CONSTRAINT "registro_campo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "enmienda" (
    "id" UUID NOT NULL,
    "id_cliente" UUID NOT NULL,
    "registro_original_id" UUID NOT NULL,
    "autor_id" UUID NOT NULL,
    "motivo" VARCHAR(500) NOT NULL,
    "correcciones" JSONB NOT NULL,
    "capturado_en" TIMESTAMPTZ(3) NOT NULL,
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "enmienda_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tarea_programada" (
    "id" UUID NOT NULL,
    "apiario_id" UUID,
    "colmena_id" UUID,
    "creada_por_id" UUID NOT NULL,
    "descripcion" VARCHAR(500) NOT NULL,
    "fecha_objetivo" DATE NOT NULL,
    "estado" "EstadoTarea" NOT NULL DEFAULT 'PENDIENTE',
    "completada_en" TIMESTAMPTZ(3),
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "tarea_programada_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bitacora_auditoria" (
    "id" UUID NOT NULL,
    "actor_id" UUID,
    "accion" "AccionAuditoria" NOT NULL,
    "entidad" VARCHAR(60) NOT NULL,
    "entidad_id" VARCHAR(80),
    "huella_payload" CHAR(64),
    "direccion_ip" VARCHAR(45),
    "agente_usuario" VARCHAR(255),
    "dispositivo_id" UUID,
    "detalle" JSONB,
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bitacora_auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuario_usuario_key" ON "usuario"("usuario");

-- CreateIndex
CREATE INDEX "usuario_rol_activo_idx" ON "usuario"("rol", "activo");

-- CreateIndex
CREATE UNIQUE INDEX "sesion_refresco_token_hash_key" ON "sesion_refresco"("token_hash");

-- CreateIndex
CREATE INDEX "sesion_refresco_usuario_id_revocada_en_idx" ON "sesion_refresco"("usuario_id", "revocada_en");

-- CreateIndex
CREATE INDEX "sesion_refresco_expira_en_idx" ON "sesion_refresco"("expira_en");

-- CreateIndex
CREATE UNIQUE INDEX "apiario_nombre_key" ON "apiario"("nombre");

-- CreateIndex
CREATE INDEX "apiario_activo_idx" ON "apiario"("activo");

-- CreateIndex
CREATE UNIQUE INDEX "colmena_codigo_key" ON "colmena"("codigo");

-- CreateIndex
CREATE INDEX "colmena_apiario_id_estado_idx" ON "colmena"("apiario_id", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "visita_id_cliente_key" ON "visita"("id_cliente");

-- CreateIndex
CREATE INDEX "visita_apiario_id_fecha_visita_idx" ON "visita"("apiario_id", "fecha_visita");

-- CreateIndex
CREATE INDEX "visita_fecha_visita_idx" ON "visita"("fecha_visita");

-- CreateIndex
CREATE UNIQUE INDEX "registro_campo_id_cliente_key" ON "registro_campo"("id_cliente");

-- CreateIndex
CREATE INDEX "registro_campo_colmena_id_fecha_evento_idx" ON "registro_campo"("colmena_id", "fecha_evento" DESC);

-- CreateIndex
CREATE INDEX "registro_campo_tipo_fecha_evento_idx" ON "registro_campo"("tipo", "fecha_evento" DESC);

-- CreateIndex
CREATE INDEX "registro_campo_registrado_por_id_fecha_evento_idx" ON "registro_campo"("registrado_por_id", "fecha_evento" DESC);

-- CreateIndex
CREATE INDEX "registro_campo_visita_id_idx" ON "registro_campo"("visita_id");

-- CreateIndex
CREATE UNIQUE INDEX "enmienda_id_cliente_key" ON "enmienda"("id_cliente");

-- CreateIndex
CREATE INDEX "enmienda_registro_original_id_creado_en_idx" ON "enmienda"("registro_original_id", "creado_en" DESC);

-- CreateIndex
CREATE INDEX "tarea_programada_estado_fecha_objetivo_idx" ON "tarea_programada"("estado", "fecha_objetivo");

-- CreateIndex
CREATE INDEX "tarea_programada_colmena_id_estado_idx" ON "tarea_programada"("colmena_id", "estado");

-- CreateIndex
CREATE INDEX "bitacora_auditoria_actor_id_creado_en_idx" ON "bitacora_auditoria"("actor_id", "creado_en" DESC);

-- CreateIndex
CREATE INDEX "bitacora_auditoria_entidad_entidad_id_idx" ON "bitacora_auditoria"("entidad", "entidad_id");

-- CreateIndex
CREATE INDEX "bitacora_auditoria_creado_en_idx" ON "bitacora_auditoria"("creado_en" DESC);

-- AddForeignKey
ALTER TABLE "sesion_refresco" ADD CONSTRAINT "sesion_refresco_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "colmena" ADD CONSTRAINT "colmena_apiario_id_fkey" FOREIGN KEY ("apiario_id") REFERENCES "apiario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visita" ADD CONSTRAINT "visita_apiario_id_fkey" FOREIGN KEY ("apiario_id") REFERENCES "apiario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visita" ADD CONSTRAINT "visita_realizada_por_id_fkey" FOREIGN KEY ("realizada_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registro_campo" ADD CONSTRAINT "registro_campo_colmena_id_fkey" FOREIGN KEY ("colmena_id") REFERENCES "colmena"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registro_campo" ADD CONSTRAINT "registro_campo_visita_id_fkey" FOREIGN KEY ("visita_id") REFERENCES "visita"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registro_campo" ADD CONSTRAINT "registro_campo_registrado_por_id_fkey" FOREIGN KEY ("registrado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enmienda" ADD CONSTRAINT "enmienda_registro_original_id_fkey" FOREIGN KEY ("registro_original_id") REFERENCES "registro_campo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enmienda" ADD CONSTRAINT "enmienda_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tarea_programada" ADD CONSTRAINT "tarea_programada_apiario_id_fkey" FOREIGN KEY ("apiario_id") REFERENCES "apiario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tarea_programada" ADD CONSTRAINT "tarea_programada_colmena_id_fkey" FOREIGN KEY ("colmena_id") REFERENCES "colmena"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tarea_programada" ADD CONSTRAINT "tarea_programada_creada_por_id_fkey" FOREIGN KEY ("creada_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bitacora_auditoria" ADD CONSTRAINT "bitacora_auditoria_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

