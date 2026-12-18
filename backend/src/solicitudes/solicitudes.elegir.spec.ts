import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { SolicitudesService } from './solicitudes.service.js';
import {
  SQL_BLOQUEAR_SOLICITUD,
  SQL_HORARIO_DE_SOLICITUD,
  SQL_INSERT_PEDIDO,
  SQL_MARCAR_POSTULACIONES,
  SQL_POSTULACION_A_ELEGIR,
  SQL_SERVICIOS_FINALIZADOS,
} from './solicitudes.sql.js';

function bdFalsa(respuestas: Record<string, unknown>) {
  const llamadas: string[] = [];
  const parametros: { sql: string; valores: unknown[] }[] = [];
  const query = async (sql: string, valores: unknown[] = []) => {
    llamadas.push(sql);
    parametros.push({ sql, valores });
    const r = respuestas[sql];
    if (r instanceof Error) throw r;
    return r ?? (sql === SQL_SERVICIOS_FINALIZADOS ? [{ cantidad: 0 }] : []);
  };
  return { llamadas, parametros, query, transaction: async (cb: (m: { query: typeof query }) => unknown) => cb({ query }) };
}

const solicitud = (cambios: Record<string, unknown> = {}) => ({ id: 30, clienteId: 2, estado: 'pendiente', ...cambios });
const postulacion = (cambios: Record<string, unknown> = {}) => ({
  id: 31, trabajadorId: 7, monto: '200.00', vencida: false, disponible: true, margenMinutos: 30, ...cambios,
});
const horario = [{ id: 5, inicio: '2026-12-20T09:00:00', fin: '2026-12-20T11:00:00' }];
const pedido = [{ id: 1, estado: 'bajo_revision', montoVigente: '200.00', horarioInicio: 'a', horarioFin: 'b' }];
const dto = { postulacionId: 31, horarioId: 5 };

const servicio = (db: ReturnType<typeof bdFalsa>) => new SolicitudesService(db as any);

describe('SolicitudesService.elegir: casos de error (incluye postulaciones vencidas)', () => {
  it('solicitud que no existe => 404', async () => {
    const db = bdFalsa({ [SQL_BLOQUEAR_SOLICITUD]: [] });
    await expect(servicio(db).elegir(2, 999, dto)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('solicitud de otro cliente => 403', async () => {
    const db = bdFalsa({ [SQL_BLOQUEAR_SOLICITUD]: [solicitud({ clienteId: 99 })] });
    await expect(servicio(db).elegir(2, 30, dto)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('solicitud que ya no está pendiente => 409', async () => {
    const db = bdFalsa({ [SQL_BLOQUEAR_SOLICITUD]: [solicitud({ estado: 'asignada' })] });
    await expect(servicio(db).elegir(2, 30, dto)).rejects.toBeInstanceOf(ConflictException);
  });

  it('postulación que no existe => 404', async () => {
    const db = bdFalsa({ [SQL_BLOQUEAR_SOLICITUD]: [solicitud()], [SQL_POSTULACION_A_ELEGIR]: [] });
    await expect(servicio(db).elegir(2, 30, dto)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('postulación VENCIDA => 409 con mensaje de renovar, y no se crea el pedido', async () => {
    const db = bdFalsa({
      [SQL_BLOQUEAR_SOLICITUD]: [solicitud()],
      [SQL_POSTULACION_A_ELEGIR]: [postulacion({ vencida: true })],
      [SQL_HORARIO_DE_SOLICITUD]: horario,
      [SQL_INSERT_PEDIDO]: pedido,
    });
    await expect(servicio(db).elegir(2, 30, dto)).rejects.toBeInstanceOf(ConflictException);
    await expect(servicio(db).elegir(2, 30, dto)).rejects.toThrow('renovarla');
    expect(db.llamadas.includes(SQL_INSERT_PEDIDO)).toBe(false);
    expect(db.llamadas.includes(SQL_MARCAR_POSTULACIONES)).toBe(false);
  });

  it('trabajador ya no disponible (suspendido o bloqueado) => 409', async () => {
    const db = bdFalsa({
      [SQL_BLOQUEAR_SOLICITUD]: [solicitud()],
      [SQL_POSTULACION_A_ELEGIR]: [postulacion({ disponible: false })],
    });
    await expect(servicio(db).elegir(2, 30, dto)).rejects.toBeInstanceOf(ConflictException);
  });

  it('horario que no pertenece a la solicitud => 400', async () => {
    const db = bdFalsa({
      [SQL_BLOQUEAR_SOLICITUD]: [solicitud()],
      [SQL_POSTULACION_A_ELEGIR]: [postulacion()],
      [SQL_HORARIO_DE_SOLICITUD]: [],
    });
    await expect(servicio(db).elegir(2, 30, dto)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('cruce de horarios del trabajador (error 23P01 de la base) => 409', async () => {
    const db = bdFalsa({
      [SQL_BLOQUEAR_SOLICITUD]: [solicitud()],
      [SQL_POSTULACION_A_ELEGIR]: [postulacion()],
      [SQL_HORARIO_DE_SOLICITUD]: horario,
      [SQL_INSERT_PEDIDO]: Object.assign(new Error('exclusion'), { code: '23P01' }),
    });
    await expect(servicio(db).elegir(2, 30, dto)).rejects.toBeInstanceOf(ConflictException);
  });

  it('el trigger que bloquea postulaciones vencidas (P0001) => 400 con su mensaje', async () => {
    const db = bdFalsa({
      [SQL_BLOQUEAR_SOLICITUD]: [solicitud()],
      [SQL_POSTULACION_A_ELEGIR]: [postulacion()], // el temporizador aún no la marcó, pero la base sí la rechaza
      [SQL_HORARIO_DE_SOLICITUD]: horario,
      [SQL_INSERT_PEDIDO]: Object.assign(new Error('La postulación venció'), { code: 'P0001' }),
    });
    await expect(servicio(db).elegir(2, 30, dto)).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('SolicitudesService.elegir: caso correcto', () => {
  it.each([[0, 200, 0], [4, 200, 0], [5, 180, 10], [6, 180, 10]])(
    'con %i pedidos finalizados guarda monto %i y descuento %i',
    async (cantidad, monto, descuento) => {
      const db = bdFalsa({
        [SQL_BLOQUEAR_SOLICITUD]: [solicitud()],
        [SQL_POSTULACION_A_ELEGIR]: [postulacion()],
        [SQL_HORARIO_DE_SOLICITUD]: horario,
        [SQL_SERVICIOS_FINALIZADOS]: [{ cantidad }],
        [SQL_INSERT_PEDIDO]: [{ ...pedido[0], montoVigente: String(monto) }],
      });
      const r = await servicio(db).elegir(2, 30, dto);
      expect(db.parametros.find(p => p.sql === SQL_SERVICIOS_FINALIZADOS)?.valores).toEqual([2]);
      expect(db.parametros.find(p => p.sql === SQL_INSERT_PEDIDO)?.valores).toEqual([30, 31, 7, monto, 30, 5, descuento]);
      expect(r.montoVigente).toBe(monto);
      expect(r.descuentoFidelidadPct).toBe(descuento);
    },
  );

  it('con una postulación vigente crea el pedido y marca las demás postulaciones', async () => {
    const db = bdFalsa({
      [SQL_BLOQUEAR_SOLICITUD]: [solicitud()],
      [SQL_POSTULACION_A_ELEGIR]: [postulacion()],
      [SQL_HORARIO_DE_SOLICITUD]: horario,
      [SQL_INSERT_PEDIDO]: pedido,
    });
    const r = await servicio(db).elegir(2, 30, dto);
    expect(r.pedidoId).toBe(1);
    expect(r.trabajadorId).toBe(7);
    expect(r.montoVigente).toBe(200);
    expect(db.llamadas.includes(SQL_MARCAR_POSTULACIONES)).toBe(true);
  });
});
