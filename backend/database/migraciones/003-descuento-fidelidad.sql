-- Descuento por fidelidad: los pedidos existentes conservan su precio.
-- Ejecutar sobre la base de desarrollo; la migración es idempotente.
BEGIN;

ALTER TABLE pedido ADD COLUMN IF NOT EXISTS descuento_fidelidad_pct SMALLINT
  NOT NULL DEFAULT 0 CHECK (descuento_fidelidad_pct IN (0, 10));

COMMIT;
