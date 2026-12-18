-- =====================================================================
--  ArreglaloYa · Migración 003 · Detección de solicitudes duplicadas
--
--  Regla: un cliente no puede crear una nueva solicitud para un mismo
--  servicio (especialidad) mientras tenga otra solicitud ACTIVA de ese
--  servicio. Una solicitud está activa si:
--    · está «pendiente» y todavía no venció, o
--    · está «asignada» y su pedido sigue en curso
--      (pendiente, bajo_revision, aprobado o en_proceso).
--  Una solicitud cancelada, vencida, o con pedido finalizado o
--  cancelado, ya NO bloquea una nueva.
--
--  Esta es la última defensa: el backend ya revisa lo mismo y da un
--  mensaje claro, pero la base lo vuelve a comprobar por si alguien
--  inserta directamente o dos peticiones llegan al mismo tiempo
--  (el candado pg_advisory_xact_lock las atiende una por una).
--
--  Código de error propio: AY409 (el backend lo traduce a HTTP 409).
--  Se puede ejecutar más de una vez sin romper nada.
--  Para ejecutarla:  psql -U postgres -d arreglaloya_dev -f 003-solicitudes-duplicadas.sql
-- =====================================================================

BEGIN;

CREATE OR REPLACE FUNCTION fn_solicitud_sin_duplicados() RETURNS trigger AS $$
DECLARE
    v_id      INT;
    v_nombre  TEXT;
BEGIN
    -- Dos solicitudes del mismo cliente y servicio al mismo tiempo se atienden una por una
    PERFORM pg_advisory_xact_lock(NEW.cliente_id, NEW.especialidad_id);

    SELECT s.id INTO v_id
      FROM solicitud s
      LEFT JOIN pedido pe ON pe.solicitud_id = s.id
     WHERE s.cliente_id = NEW.cliente_id
       AND s.especialidad_id = NEW.especialidad_id
       AND (   (s.estado = 'pendiente' AND s.vence_en > now())
            OR (s.estado = 'asignada'
                AND pe.estado IN ('pendiente', 'bajo_revision', 'aprobado', 'en_proceso')))
     ORDER BY s.creada_en DESC
     LIMIT 1;

    IF FOUND THEN
        SELECT nombre INTO v_nombre FROM especialidad WHERE id = NEW.especialidad_id;
        RAISE EXCEPTION 'Ya tienes la solicitud N.º % activa para %. Cancélala o espera a que termine antes de pedir otra del mismo tipo.',
            v_id, v_nombre
            USING ERRCODE = 'AY409';
    END IF;

    RETURN NEW;
END; $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tg_solicitud_sin_duplicados ON solicitud;

CREATE TRIGGER tg_solicitud_sin_duplicados
    BEFORE INSERT ON solicitud
    FOR EACH ROW EXECUTE FUNCTION fn_solicitud_sin_duplicados();

COMMIT;
