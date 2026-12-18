/** La postulación guarda la base. Solo el pedido se guarda con el total.
 * Calculamos en centavos para redondear una sola vez, incluso en renovaciones.
 */
export function tarifa(base: number | string, urgente = false) {
  const centavos = Math.round(Number(base) * 100);
  const extra = urgente ? Math.round((centavos * 15) / 100) : 0;
  return {
    montoBase: centavos / 100,
    recargoUrgencia: extra / 100,
    monto: (centavos + extra) / 100,
  };
}
