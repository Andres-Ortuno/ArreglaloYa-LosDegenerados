import { describe, expect, it } from 'vitest';
import { calcularAnticipo, calcularComision, redondear2, repartirRetenido } from './pedidos.calculos.js';

describe('redondear2', () => {
  it('redondea a centavos', () => {
    expect(redondear2(1.005)).toBe(1.01);
    expect(redondear2(2.344)).toBe(2.34);
    expect(redondear2(10)).toBe(10);
  });
  it('no deja errores de coma flotante', () => {
    expect(redondear2(0.1 + 0.2)).toBe(0.3);
  });
});

describe('calcularAnticipo: casos límite', () => {
  it('monto 0 => anticipo 0', () => {
    expect(calcularAnticipo(0, 25, null)).toBe(0);
  });
  it('porcentaje 0 sin mínimo => 0', () => {
    expect(calcularAnticipo(200, 0, null)).toBe(0);
  });
  it('porcentaje 100 => el monto completo', () => {
    expect(calcularAnticipo(200, 100, null)).toBe(200);
  });
  it('mínimo 0 no cambia el resultado', () => {
    expect(calcularAnticipo(200, 25, 0)).toBe(50);
  });
  it('si el mínimo es menor que el porcentaje, gana el porcentaje', () => {
    expect(calcularAnticipo(400, 25, 40)).toBe(100);
  });
  it('mínimo igual al monto => el monto', () => {
    expect(calcularAnticipo(80, 25, 80)).toBe(80);
  });
});

describe('calcularComision: casos límite', () => {
  it('monto 0 => 0 aunque esté activa', () => {
    expect(calcularComision(0, true, 3)).toBe(0);
  });
  it('porcentaje 0 => 0', () => {
    expect(calcularComision(200, true, 0)).toBe(0);
  });
  it('redondea a centavos', () => {
    expect(calcularComision(333.33, true, 3)).toBe(10);
    expect(calcularComision(150, true, 3)).toBe(4.5);
  });
  it('desactivada ignora el porcentaje', () => {
    expect(calcularComision(1000, false, 50)).toBe(0);
  });
});

describe('repartirRetenido: casos límite', () => {
  it('sin pagos devuelve lista vacía', () => {
    expect(repartirRetenido([], 100)).toEqual([]);
  });
  it('un valor negativo a liberar se trata como 0', () => {
    const r = repartirRetenido([{ id: 1, monto: 50 }], -20);
    expect(r[0]).toMatchObject({ montoLiberado: 0, montoReembolsado: 50, estado: 'reembolsado' });
  });
  it('liberar exactamente lo retenido => todo liberado', () => {
    const r = repartirRetenido([{ id: 1, monto: 50 }, { id: 2, monto: 100 }], 150);
    expect(r.map((x) => x.estado)).toEqual(['liberado', 'liberado']);
  });
  it('se asigna primero al primer pago (el anticipo)', () => {
    const r = repartirRetenido([{ id: 1, monto: 50 }, { id: 2, monto: 100 }], 30);
    expect(r[0]).toMatchObject({ montoLiberado: 30, montoReembolsado: 20, estado: 'liberado_parcial' });
    expect(r[1]).toMatchObject({ montoLiberado: 0, montoReembolsado: 100, estado: 'reembolsado' });
  });
  it('liberado + reembolsado siempre suma lo retenido (no se pierde dinero)', () => {
    const pagos = [{ id: 1, monto: 33.33 }, { id: 2, monto: 66.67 }, { id: 3, monto: 10.1 }];
    for (const aLiberar of [0, 10.05, 33.33, 50, 99.99, 110.1, 500]) {
      const r = repartirRetenido(pagos, aLiberar);
      const total = r.reduce((s, x) => s + x.montoLiberado + x.montoReembolsado, 0);
      expect(Math.round(total * 100) / 100).toBe(110.1);
    }
  });
  it('conserva el id de cada pago', () => {
    const r = repartirRetenido([{ id: 7, monto: 10 }, { id: 9, monto: 10 }], 5);
    expect(r.map((x) => x.id)).toEqual([7, 9]);
  });
});
