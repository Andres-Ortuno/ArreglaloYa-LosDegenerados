import { describe, expect, it } from 'vitest';
import { num } from './solicitudes.reglas.js';

describe('num (PostgreSQL devuelve numeric y count como texto)', () => {
  it('convierte texto a número', () => {
    expect(num('150.50')).toBe(150.5);
    expect(num('0')).toBe(0);
  });
  it('deja pasar un número', () => {
    expect(num(42)).toBe(42);
  });
  it('null y undefined quedan en null (no en 0)', () => {
    expect(num(null)).toBeNull();
    expect(num(undefined)).toBeNull();
  });
});
