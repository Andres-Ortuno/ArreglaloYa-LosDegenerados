import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { PedidosService } from './pedidos.service.js';
import {
  SQL_ACTUALIZAR_MONTO,
  SQL_BLOQUEAR_PEDIDO,
  SQL_CAMBIO_A_RESPONDER,
  SQL_INSERT_CAMBIO,
  SQL_TOTAL_APORTADO,
} from './pedidos.sql.js';

function preparar(descuentoFidelidadPct: number, aportado = 45) {
  const llamadas: { sql: string; valores: unknown[] }[] = [];
  const montoVigente = descuentoFidelidadPct ? 180 : 200;
  const query = async (sql: string, valores: unknown[] = []) => {
    llamadas.push({ sql, valores });
    if (sql === SQL_BLOQUEAR_PEDIDO) return [{
      id: 1, estado: 'aprobado', clienteId: 2, trabajadorId: 7,
      montoVigente, descuentoFidelidadPct, costoVisita: 0, anticipoMinimo: null,
    }];
    if (sql === SQL_TOTAL_APORTADO) return [{ aportado }];
    if (sql === SQL_INSERT_CAMBIO) return [{ id: 9, montoAnterior: valores[1], montoNuevo: valores[2] }];
    if (sql === SQL_CAMBIO_A_RESPONDER) return [{ id: 9, montoNuevo: 270 }];
    return [];
  };
  const servicio = new PedidosService({
    transaction: async (cb: (manager: { query: typeof query }) => unknown) => cb({ query }),
  } as any);
  return { servicio, llamadas };
}

describe('El descuento se conserva en cambios de monto', () => {
  it.each([[0, 300], [10, 270]])('descuento %i%%, propuesta base Bs 300', async (pct, monto) => {
    const { servicio, llamadas } = preparar(pct);
    const r = await servicio.proponerCambioMonto(7, 1, { montoNuevo: 300, motivo: 'Material adicional' });
    expect(r.montoNuevo).toBe(monto);
    expect(llamadas.find(x => x.sql === SQL_INSERT_CAMBIO)?.valores[2]).toBe(monto);
  });

  it('no acepta un monto neto inferior a lo ya pagado', async () => {
    const { servicio, llamadas } = preparar(10, 100);
    await expect(servicio.proponerCambioMonto(7, 1, { montoNuevo: 105, motivo: 'Materiales' }))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(llamadas.some(x => x.sql === SQL_INSERT_CAMBIO)).toBe(false);
  });

  it('al aceptar guarda el monto neto sin descontar de nuevo', async () => {
    const { servicio, llamadas } = preparar(10);
    const r = await servicio.responderCambioMonto(2, 1, 9, { aceptar: true });
    expect(llamadas.find(x => x.sql === SQL_ACTUALIZAR_MONTO)?.valores).toEqual([1, 270]);
    expect(r).toMatchObject({ montoVigente: 270, saldoPendiente: 225 });
  });
});
