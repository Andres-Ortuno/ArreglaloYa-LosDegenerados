-- =====================================================================
--  ArreglaloYa · Migración 002 · Notificaciones leídas
--
--  Qué agrega:
--   1. notificacion.leida: si el usuario ya vio el aviso en la campana
--      de la app. Es distinta de «enviada», que indica el aviso por
--      WhatsApp (RF-17).
--   2. Índice para listar rápido las notificaciones de una cuenta,
--      de la más nueva a la más antigua.
--   3. Índice parcial para contar rápido las no leídas (contador de
--      la campana).
--
--  Las notificaciones que ya existían quedan como no leídas.
--  Se puede ejecutar más de una vez sin romper nada.
--  Para ejecutarla:  psql -U postgres -d arreglaloya_dev -f 002-notificaciones-leidas.sql
-- =====================================================================

BEGIN;

-- 1. Columna nueva
ALTER TABLE notificacion
    ADD COLUMN IF NOT EXISTS leida BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Listado de mis notificaciones, las más nuevas primero
CREATE INDEX IF NOT EXISTS ix_notificacion_cuenta
    ON notificacion (cuenta_id, creada_en DESC);

-- 3. Contador de no leídas
CREATE INDEX IF NOT EXISTS ix_notificacion_no_leidas
    ON notificacion (cuenta_id) WHERE leida = FALSE;

COMMIT;