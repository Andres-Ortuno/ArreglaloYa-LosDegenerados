import { describe, expect, it } from 'vitest';

import { HORAS_URGENTE, tiempoRestante } from './tiempo-restante';

const AHORA = new Date('2026-12-14T12:00:00Z').getTime();

/** Fecha de vencimiento a «min» minutos después de AHORA. */
function en(min: number): string {
  return new Date(AHORA + min * 60000).toISOString();
}

describe('tiempoRestante', () => {

  it('una fecha pasada está vencida', () => {
    expect(tiempoRestante(en(-1), AHORA)).toEqual({ vencida: true, urgente: false, texto: 'venció' });
  });

  it('justo en el instante de vencer ya está vencida', () => {
    expect(tiempoRestante(en(0), AHORA).vencida).toBe(true);
  });

  it('una fecha inválida se trata como vencida', () => {
    expect(tiempoRestante('no-es-fecha', AHORA).vencida).toBe(true);
  });

  it('menos de un minuto: urgente', () => {
    const r = tiempoRestante(new Date(AHORA + 30000).toISOString(), AHORA);
    expect(r).toEqual({ vencida: false, urgente: true, texto: 'menos de 1 min' });
  });

  it('solo minutos', () => {
    expect(tiempoRestante(en(45), AHORA).texto).toBe('45 min');
  });

  it('horas y minutos', () => {
    expect(tiempoRestante(en(5 * 60 + 20), AHORA).texto).toBe('5 h 20 min');
  });

  it('días y horas', () => {
    expect(tiempoRestante(en(2 * 1440 + 3 * 60 + 10), AHORA).texto).toBe('2 d 3 h');
  });

  it('es urgente por debajo de las horas límite', () => {
    expect(tiempoRestante(en(HORAS_URGENTE * 60 - 1), AHORA).urgente).toBe(true);
  });

  it('no es urgente desde las horas límite en adelante', () => {
    expect(tiempoRestante(en(HORAS_URGENTE * 60), AHORA).urgente).toBe(false);
  });

  it('una propuesta de 48 horas no es urgente', () => {
    const r = tiempoRestante(en(48 * 60), AHORA);
    expect(r.urgente).toBe(false);
    expect(r.texto).toBe('2 d 0 h');
  });
});
