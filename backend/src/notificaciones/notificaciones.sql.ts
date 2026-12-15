export const SQL_LISTAR = `
  SELECT id, pedido_id AS "pedidoId", mensaje, leida, creada_en AS "creadaEn"
    FROM notificacion
   WHERE cuenta_id = $1 AND ($2::boolean = false OR leida = false)
   ORDER BY creada_en DESC, id DESC
   LIMIT $3`;

export const SQL_CONTAR_NO_LEIDAS = `
  SELECT count(*)::int AS total FROM notificacion WHERE cuenta_id = $1 AND leida = false`;

/** Solo marca si la notificación es de esta cuenta. */
export const SQL_MARCAR_LEIDA = `
  WITH x AS (UPDATE notificacion SET leida = true WHERE id = $1 AND cuenta_id = $2 RETURNING id)
  SELECT id FROM x`;

export const SQL_MARCAR_TODAS = `
  WITH x AS (UPDATE notificacion SET leida = true WHERE cuenta_id = $1 AND leida = false RETURNING id)
  SELECT count(*)::int AS total FROM x`;