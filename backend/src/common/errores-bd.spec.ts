import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { traducirErrorBd } from './errores-bd.js';

describe('traducirErrorBd (errores de PostgreSQL -> respuestas HTTP)', () => {
  it('P0001 (trigger) pasa a 400 y conserva el mensaje de la regla', () => {
    const r = traducirErrorBd({ code: 'P0001', message: 'Límite semanal alcanzado' });
    expect(r).toBeInstanceOf(BadRequestException);
    expect((r as BadRequestException).message).toBe('Límite semanal alcanzado');
    expect((r as BadRequestException).getStatus()).toBe(400);
  });
  it('AY409 (solicitud duplicada) pasa a 409 y conserva el mensaje', () => {
    const r = traducirErrorBd({ code: 'AY409', message: 'Ya tienes la solicitud N.º 7 activa' });
    expect(r).toBeInstanceOf(ConflictException);
    expect((r as ConflictException).message).toBe('Ya tienes la solicitud N.º 7 activa');
    expect((r as ConflictException).getStatus()).toBe(409);
  });
  it('23P01 (cruce de horarios) pasa a 409', () => {
    const r = traducirErrorBd({ code: '23P01' }) as ConflictException;
    expect(r).toBeInstanceOf(ConflictException);
    expect(r.message).toContain('horario');
  });
  it('23505 (repetido) pasa a 409', () => {
    expect(traducirErrorBd({ code: '23505' })).toBeInstanceOf(ConflictException);
  });
  it('23503 (clave foránea) pasa a 400', () => {
    expect(traducirErrorBd({ code: '23503' })).toBeInstanceOf(BadRequestException);
  });
  it('23514 (CHECK) pasa a 400', () => {
    expect(traducirErrorBd({ code: '23514' })).toBeInstanceOf(BadRequestException);
  });
  it('una excepción HTTP ya hecha se devuelve igual', () => {
    const original = new ForbiddenException('No puedes');
    expect(traducirErrorBd(original)).toBe(original);
  });
  it('un código desconocido se devuelve sin cambios (será 500)', () => {
    const raro = { code: 'XX000', message: 'raro' };
    expect(traducirErrorBd(raro)).toBe(raro);
  });
  it('un error sin código tampoco se traduce', () => {
    const e = new Error('falló');
    expect(traducirErrorBd(e)).toBe(e);
  });
});
