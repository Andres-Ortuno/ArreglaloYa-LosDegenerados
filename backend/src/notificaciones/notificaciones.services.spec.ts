import { NotFoundException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { NotificacionesService } from './notificaciones.service.js';

/** Base de datos falsa: devuelve las respuestas en orden y anota cada llamada. */
const crearBd = (respuestas: unknown[][]) => {
  const llamadas: unknown[][] = [];
  let i = 0;
  return {
    llamadas,
    query: async (_sql: string, params: unknown[] = []) => {
      llamadas.push(params);
      return respuestas[i++] ?? [];
    },
  };
};

const servicio = (bd: ReturnType<typeof crearBd>) => new NotificacionesService(bd as never);

describe('NotificacionesService.listar', () => {
  it('devuelve la lista y el contador de no leídas', async () => {
    const bd = crearBd([[{ id: 7 }, { id: 6 }], [{ total: 3 }]]);
    const r = await servicio(bd).listar(2, false, 20);
    expect(r).toEqual({ noLeidas: 3, notificaciones: [{ id: 7 }, { id: 6 }] });
  });

  it('filtra por la cuenta que consulta', async () => {
    const bd = crearBd([[], [{ total: 0 }]]);
    await servicio(bd).listar(2, true, 5);
    expect(bd.llamadas[0]).toEqual([2, true, 5]);
    expect(bd.llamadas[1]).toEqual([2]);
  });
});

describe('NotificacionesService.marcarLeida', () => {
  it('notificación inexistente o ajena => 404', async () => {
    await expect(servicio(crearBd([[]])).marcarLeida(2, 99)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('marca la notificación y envía id y cuenta en ese orden', async () => {
    const bd = crearBd([[{ id: 7 }]]);
    const r = await servicio(bd).marcarLeida(2, 7);
    expect(r).toEqual({ id: 7, leida: true });
    expect(bd.llamadas[0]).toEqual([7, 2]);
  });
});

describe('NotificacionesService.marcarTodas', () => {
  it('devuelve cuántas marcó', async () => {
    const r = await servicio(crearBd([[{ total: 3 }]])).marcarTodas(2);
    expect(r).toEqual({ marcadas: 3 });
  });
});