-- Las solicitudes existentes conservan su tarifa normal.
ALTER TABLE solicitud ADD COLUMN IF NOT EXISTS urgente BOOLEAN NOT NULL DEFAULT FALSE;
