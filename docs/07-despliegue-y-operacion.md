# Despliegue y operación

Documento dirigido a quien administre el sistema. El cliente indicó que el Apicultor Administrador asumirá esa función y que **no se contratará soporte ni mantenimiento posterior a la entrega**, por lo que todo procedimiento aquí descrito está pensado para ejecutarse sin asistencia externa.

## 1. Entorno requerido

| Recurso         | Mínimo                                            | Recomendado           |
| --------------- | ------------------------------------------------- | --------------------- |
| CPU             | 1 núcleo                                          | 2 núcleos             |
| Memoria         | 2 GB                                              | 4 GB                  |
| Disco           | 20 GB                                             | 40 GB                 |
| Sistema         | Linux con Docker                                  | Ubuntu LTS con Docker |
| Dominio         | Subdominio del dominio existente de la asociación |                       |
| Certificado TLS | Let's Encrypt                                     |                       |

El dimensionamiento es holgado para 7 usuarios y 200 colmenas. No se requiere alta disponibilidad: el cliente declaró una tolerancia a indisponibilidad de una semana.

La asociación no tiene hoy servicio de alojamiento contratado (sección 12 del formulario). Es el asunto abierto n.º 3 del SRS.

## 2. Despliegue inicial

```bash
# 1. Obtener el código
git clone https://github.com/Ing-Estrada/ColmenApp-Oro.git
cd ColmenApp-Oro

# 2. Configurar el entorno
cp .env.example .env
# Genere cada secreto con: openssl rand -base64 48
# Edite .env y reemplace TODOS los valores de ejemplo.
nano .env

# 3. Levantar la base de datos y aplicar el esquema
docker compose up -d postgres
pnpm install --frozen-lockfile
pnpm --filter @colmenapp/api prisma:deploy

# 4. Aplicar las reglas de integridad e inmutabilidad
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f apps/api/prisma/migrations/20261201120000_integridad_e_inmutabilidad/migration.sql

# 5. Verificar que las reglas quedaron activas
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f apps/api/prisma/pruebas/integridad.sql
# Debe terminar con: «Las 13 verificaciones de integridad se cumplieron.»

# 6. Crear el primer usuario administrador
pnpm --filter @colmenapp/api usuario:crear -- \
  --usuario=admin --rol=ADMINISTRADOR --nombre="Nombre Apellido"

# 7. Levantar la aplicación
docker compose --profile prod up -d
```

El paso 5 no es opcional. Si alguna verificación falla, el sistema no cumple su regla de negocio central y no debe entrar en operación.

## 3. Lista de verificación previa a producción

- [ ] Todos los valores de `.env` reemplazados; ninguno con el texto `reemplace`
- [ ] `JWT_ACCESS_SECRET` y `JWT_REFRESH_SECRET` distintos entre sí
- [ ] `CORS_ALLOWED_ORIGINS` con el dominio real, sin comodines
- [ ] `NODE_ENV=production` (deshabilita la documentación OpenAPI)
- [ ] TLS activo y redirección desde HTTP verificada
- [ ] Las 13 verificaciones de integridad en verde
- [ ] Respaldo automático programado y **restauración probada al menos una vez**
- [ ] La PWA se instala correctamente en un celular Android
- [ ] Registro de prueba creado sin conexión y sincronizado al recuperarla
- [ ] Contraseña del primer administrador cambiada tras el primer ingreso (Panel → «Mi cuenta»)

## 4. Respaldo

El cliente solicitó respaldo semanal. Hay dos mecanismos; se recomienda mantener ambos.

### 4.1 Automático

El flujo de trabajo `.github/workflows/respaldo.yml` se ejecuta los domingos a las 02:00 hora de Colombia, fuera de la jornada de campo. Requiere configurar el secreto `BACKUP_DATABASE_URL` en el repositorio.

### 4.2 Manual o por cron en el servidor

```bash
make backup                        # genera ops/backups/colmenapp-<fecha>.sql.gz
```

Para programarlo en el servidor:

```cron
0 2 * * 0 cd /ruta/ColmenApp-Oro && make backup >> /var/log/colmenapp-respaldo.log 2>&1
```

Retención por omisión: 8 semanas (`BACKUP_RETENTION_WEEKS`).

### 4.3 Regla de las tres copias

Un respaldo en el mismo servidor que la base de datos no protege contra la pérdida del servidor. Se recomienda copiar el archivo semanal a un segundo destino: almacenamiento en la nube de la asociación o un disco externo.

## 5. Restauración

```bash
make restore FILE=ops/backups/colmenapp-20261201T070000Z.sql.gz
```

**Un respaldo no verificado no es un respaldo.** Procedimiento de verificación trimestral:

1. Crear una base de datos vacía de prueba.
2. Restaurar el respaldo más reciente en ella.
3. Comprobar el conteo de filas de `registro_campo` y la fecha del registro más reciente.
4. Ejecutar `integridad.sql` sobre la base restaurada.
5. Anotar la fecha de verificación en la bitácora de operación.

## 6. Actualizaciones

```bash
git pull
pnpm install --frozen-lockfile
pnpm --filter @colmenapp/api prisma:deploy
docker compose --profile prod up -d --build
```

Antes de actualizar: ejecutar un respaldo. Las migraciones de Prisma se aplican hacia adelante; volver a una versión anterior del esquema requiere restaurar el respaldo.

Dependabot abre solicitudes semanales de actualización de dependencias. Dado que no habrá soporte contratado, se recomienda al administrador revisar y aceptar las de seguridad al menos una vez al mes.

## 7. Monitoreo

| Qué observar             | Cómo                                          | Umbral de atención      |
| ------------------------ | --------------------------------------------- | ----------------------- |
| Disponibilidad de la API | `GET /health`                                 | Dos fallos consecutivos |
| Espacio en disco         | `df -h`                                       | Menos del 20 % libre    |
| Edad del último respaldo | Fecha del archivo más reciente                | Más de 8 días           |
| Rezago de sincronización | Diferencia entre `capturado_en` y `creado_en` | Mediana superior a 48 h |
| Autenticaciones fallidas | Bitácora de auditoría                         | Más de 20 en una hora   |

El rezago de sincronización merece atención particular: un aumento sostenido indica un problema de conectividad en un apiario concreto o un dispositivo que dejó de sincronizar, y ambos se traducen en registros en riesgo.

## 8. Diagnóstico de problemas frecuentes

| Síntoma                                       | Causa probable                                                                      | Acción                                                                                                   |
| --------------------------------------------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| «Error de inmutabilidad» al guardar           | Código intentando un `UPDATE` sobre un registro                                     | Es el comportamiento correcto; revise el código que lo intentó                                           |
| Registros que no se sincronizan               | Token de refresco vencido tras más de 7 días sin red                                | El usuario vuelve a iniciar sesión; la cola se conserva y se envía                                       |
| PWA no se instala                             | Falta HTTPS o el manifiesto no se sirve                                             | Verifique el certificado y la ruta del manifiesto                                                        |
| La exportación tarda demasiado                | Rango de fechas muy amplio                                                          | Acote el rango; revise el plan de la consulta                                                            |
| GPS no captura la ubicación                   | Permiso denegado o sin señal bajo dosel arbóreo                                     | El registro continúa sin coordenadas; es el comportamiento previsto                                      |
| En el celular no hay GPS ni modo sin conexión | La PWA se abrió por `http://` con una IP de la red local                            | Use HTTPS (sección 10). Fuera de `localhost`, el navegador solo concede GPS y _service worker_ con HTTPS |
| La PWA responde 404 en `/api/v1/…`            | Se compiló con `NEXT_PUBLIC_API_URL` convertida por Git Bash en una ruta de Windows | Deje la variable sin definir (por omisión `/api/v1`); la compilación ahora se detiene con este mensaje   |
| Un teléfono se perdió con la sesión abierta   | —                                                                                   | Panel → Usuarios → «Cerrar sesiones» de esa persona; sus registros ya enviados no se pierden             |

## 9. Capacitación

El cliente solicitó capacitación para 3 personas. Contenido mínimo:

| Tema                                       | Público       | Duración                |
| ------------------------------------------ | ------------- | ----------------------- |
| Registro en campo con guantes              | Registradores | 1 h práctica en apiario |
| Por qué no se puede editar y cómo enmendar | Ambos roles   | 30 min                  |
| Informes y exportación a Excel             | Administrador | 1 h                     |
| Programación de actividades                | Administrador | 30 min                  |
| Respaldo, restauración y actualizaciones   | Administrador | 1 h                     |

El segundo tema es el que más atención requiere. La inmutabilidad es correcta pero contraintuitiva: un usuario que no entienda la enmienda interpretará el sistema como defectuoso la primera vez que se equivoque al digitar.

## 10. Probar en un celular de la red local (HTTPS)

Fuera de `localhost`, el navegador del celular solo concede el GPS y el _service worker_ (abrir sin señal) a páginas servidas por HTTPS con un certificado de confianza. Abrir `http://192.168.x.x:3000` muestra la aplicación, pero sin ubicación y sin modo sin conexión.

La PWA reenvía `/api/v1` a la API (`NEXT_PUBLIC_API_URL` relativa, el valor por omisión), así que el navegador habla con un solo origen y basta un certificado. Para pruebas en la red local, `ops/https-local/servidor-https.mjs` crea una autoridad certificadora (CA) de desarrollo, emite el certificado para la IP del equipo y atiende HTTPS en el puerto 3443:

```bash
pnpm build                          # producción: en modo desarrollo no hay service worker
pnpm --filter @colmenapp/api start  # consola 1: la API (lee el .env de la raíz)
pnpm --filter @colmenapp/pwa start  # consola 2: la PWA
pnpm https:local                    # consola 3: HTTPS en la red local
```

1. El script indica la dirección del Wi-Fi del equipo, por ejemplo `192.168.0.102`.
2. En el celular, conectado al mismo Wi-Fi, abra `http://192.168.0.102:3080` y siga las instrucciones para instalar el certificado de la CA (en Android: Ajustes → Seguridad → Cifrado y credenciales → Instalar un certificado → **Certificado de CA**).
3. Abra `https://192.168.0.102:3443` en Chrome.

La CA se crea una sola vez, en `ops/https-local/certificados/` (excluida del control de versiones). Está restringida con _name constraints_ a direcciones privadas y a `localhost`: aunque su llave se filtrara, no serviría para suplantar ningún sitio de internet. Al terminar las pruebas, quite el certificado del celular desde el mismo menú.

Notas:

- Si Windows pregunta, permita a Node.js el acceso en **redes privadas**.
- Un antivirus que inspecciona el tráfico cifrado (por ejemplo, Kaspersky) reemplaza el certificado en las conexiones que salen **del propio equipo**; no afecta al celular.
- No es para producción: allí el certificado lo emite Let's Encrypt (sección 1) en un proxy inverso que apunta a la PWA. Si ese proxy no corre en la misma máquina que la API, indique su dirección en `API_TRUST_PROXY` para que la bitácora registre la IP real de cada dispositivo.

## 11. Tareas frecuentes del administrador

| Tarea                                         | Dónde                                                           | Observación                                                                                                                                                                                                                                             |
| --------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Carga inicial de colmenas desde Excel (RF-14) | Panel → Apiarios y colmenas → «Carga inicial desde Excel»       | Descargue la plantilla o use su propio archivo con columnas «Apiario» y «Código». Primero se muestra la revisión fila por fila; si alguna tiene un error no se importa ninguna. La bitácora guarda el archivo, la hoja y la fila de cada colmena creada |
| Dar de baja una colmena                       | Panel → Apiarios y colmenas → Estado «Perdida» o «Trasladada»   | No se borra: su historial sigue consultable y sale del catálogo de campo en la siguiente actualización                                                                                                                                                  |
| Trasladar una colmena a otro apiario          | Panel → Apiarios y colmenas → Editar → Apiario                  | Los registros anteriores la siguen identificando por su código                                                                                                                                                                                          |
| Crear un usuario (RF-15)                      | Panel → Usuarios → «Nuevo usuario»                              | La contraseña inicial se muestra una sola vez; pídale a la persona que la cambie en «Mi cuenta»                                                                                                                                                         |
| Restablecer una contraseña olvidada           | Panel → Usuarios → «Restablecer contraseña»                     | Genera una temporal de 16 caracteres fácil de dictar y cierra todas las sesiones de esa persona                                                                                                                                                         |
| Retirar el acceso a alguien                   | Panel → Usuarios → «Desactivar»                                 | Sus registros se conservan. El sistema impide desactivar al último administrador activo                                                                                                                                                                 |
| Corregir un dato mal registrado (RF-07)       | Lo hace quien registró: en la colmena, «Corregir este registro» | El original no se modifica; la corrección queda con su motivo y se ve en el panel, en el Excel y en la bitácora                                                                                                                                         |
