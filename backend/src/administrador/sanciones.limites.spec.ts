import { describe, expect, it } from 'vitest';
import { ESCALA_HORAS, UMBRAL_ESTAFA_GLOBAL, aplicaSancionGlobal, horasDeSuspension } from './sanciones.reglas.js';

describe('escalera de suspensión (RN-07)', () => {
  it('es la serie de Fibonacci 1, 2, 3, 5, 8, 13', () => {
    expect([...ESCALA_HORAS]).toEqual([1, 2, 3, 5, 8, 13]);
  });
  it('cada paso es la suma de los dos anteriores', () => {
    for (let i = 2; i < ESCALA_HORAS.length; i++) {
      expect(ESCALA_HORAS[i]).toBe(ESCALA_HORAS[i - 1] + ESCALA_HORAS[i - 2]);
    }
  });
  it('nunca baja: cada sanción dura igual o más que la anterior', () => {
    for (let n = 0; n < 20; n++) {
      expect(horasDeSuspension(n + 1)).toBeGreaterThanOrEqual(horasDeSuspension(n));
    }
  });
  it('la primera vez es 1 hora y la quinta previa es 13 horas', () => {
    expect(horasDeSuspension(0)).toBe(1);
    expect(horasDeSuspension(5)).toBe(13);
  });
});

describe('sanción global por estafa (RF-35)', () => {
  it('el umbral es 10', () => {
    expect(UMBRAL_ESTAFA_GLOBAL).toBe(10);
  });
  it('con 0 reportes no aplica', () => {
    expect(aplicaSancionGlobal(0)).toBe(false);
  });
  it('en el umbral exacto (10) no aplica y con uno más sí', () => {
    expect(aplicaSancionGlobal(UMBRAL_ESTAFA_GLOBAL)).toBe(false);
    expect(aplicaSancionGlobal(UMBRAL_ESTAFA_GLOBAL + 1)).toBe(true);
  });
  it('con muchos reportes aplica', () => {
    expect(aplicaSancionGlobal(500)).toBe(true);
  });
});
