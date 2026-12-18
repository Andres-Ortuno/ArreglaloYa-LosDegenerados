import { describe, expect, it } from 'vitest';
import { tarifa } from './tarifa.js';

describe('Atención urgente', () => {
  it('mantiene la tarifa normal si no se solicita urgencia', () => {
    expect(tarifa('100.00')).toEqual({ montoBase: 100, recargoUrgencia: 0, monto: 100 });
  });

  it('suma el 15 % a la base sin alterarla', () => {
    expect(tarifa('100.00', true)).toEqual({ montoBase: 100, recargoUrgencia: 15, monto: 115 });
  });

  it('redondea medio centavo hacia arriba', () => {
    expect(tarifa(10.10, true)).toEqual({ montoBase: 10.10, recargoUrgencia: 1.52, monto: 11.62 });
  });

  it('conserva los centavos al renovar con la misma base', () => {
    const anterior = tarifa(79.99, true);
    expect(anterior.monto).toBe(91.99);
    expect(tarifa(anterior.montoBase, true)).toEqual(anterior);
  });
});
