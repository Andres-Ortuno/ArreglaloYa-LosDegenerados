import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { exigirCliente, exigirTrabajadorActivo } from './solicitudes.reglas.js';

const bd = (filas: unknown[]) => {
  const llamadas: unknown[][] = [];
  return { llamadas, query: async (_sql: string, params?: unknown[]) => { llamadas.push(params ?? []); return filas; } };
};

describe('exigirCliente (solo clientes crean solicitudes)', () => {
  it('cuenta sin rol de cliente => 403', async () => {
    await expect(exigirCliente(bd([]), 5)).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('el mensaje explica el motivo', async () => {
    await expect(exigirCliente(bd([]), 5)).rejects.toThrow('cliente');
  });
  it('cuenta con rol de cliente => no lanza error', async () => {
    await expect(exigirCliente(bd([{ x: 1 }]), 2)).resolves.toBeUndefined();
  });
  it('pregunta por el id de la cuenta correcta', async () => {
    const db = bd([{ x: 1 }]);
    await exigirCliente(db, 42);
    expect(db.llamadas[0]).toEqual([42]);
  });
});

describe('exigirTrabajadorActivo (solo trabajadores verificados y sin suspensión)', () => {
  it('trabajador no activo (en revisión o suspendido) => 403', async () => {
    await expect(exigirTrabajadorActivo(bd([]), 9)).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('el mensaje menciona documentos verificados y suspensión', async () => {
    await expect(exigirTrabajadorActivo(bd([]), 9)).rejects.toThrow('suspensión');
  });
  it('trabajador activo => devuelve sus datos (id y zona)', async () => {
    const r = await exigirTrabajadorActivo(bd([{ id: 3, zonaId: 1 }]), 9);
    expect(r).toEqual({ id: 3, zonaId: 1 });
  });
  it('pregunta por el id de la cuenta correcta', async () => {
    const db = bd([{ id: 3, zonaId: 1 }]);
    await exigirTrabajadorActivo(db, 9);
    expect(db.llamadas[0]).toEqual([9]);
  });
});
