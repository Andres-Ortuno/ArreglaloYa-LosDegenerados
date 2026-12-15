import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { PostulacionesService } from './postulaciones.service.js';
import { MAX_RENOVACIONES } from './solicitudes.reglas.js';
import {
  SQL_NOTIFICAR_RENOVACION,
  SQL_POSTULACION_A_RENOVAR,
  SQL_RENOVAR_POSTULACION,
  SQL_TRABAJADOR_ACTIVO,
} from './solicitudes.sql.js';

/**
 * Base de datos falsa: responde según la consulta SQL y recuerda qué consultas se hicieron.
 * Un valor que sea Error se lanza (así se simula un fallo de PostgreSQL).
 */
function bdFalsa(respuestas: Record<string, unknown>) {
  const llamadas: { sql: string; params: unknown[] }[] = [];
  const query = async (sql: string, params: unknown[] = []) => {
    llamadas.push({ sql, params });
    const r = respuestas[sql];
    if (r instanceof Error) throw r;
    return r ?? [];
  };
  return { llamadas, query, transaction: async (cb: (m: { query: typeof query }) => unknown) => cb({ query }) };
}

/** Una postulación vencida y renovable del trabajador 7. */
const vencida = (cambios: Record<string, unknown> = {}) => ({
  id: 1, trabajadorId: 7, solicitudId: 30, estado: 'vencida', vencida: true,
  renovaciones: 0, estadoSolicitud: 'pendiente', solicitudVencida: false, clienteId: 2, ...cambios,
});
const activo = [{ id: 7, zonaId: 1 }];
const renovada = [{ id: 1, estado: 'enviada', venceEn: '2026-12-20T10:00:00', renovaciones: 1, monto: '180.00' }];

const servicio = (db: ReturnType<typeof bdFalsa>) => new PostulacionesService(db as any);
const haConsultado = (db: ReturnType<typeof bdFalsa>, sql: string) => db.llamadas.some((l) => l.sql === sql);

describe('PostulacionesService.renovar: casos de error', () => {
  it('trabajador no activo => 403 y no toca la postulación', async () => {
    const db = bdFalsa({ [SQL_TRABAJADOR_ACTIVO]: [] });
    await expect(servicio(db).renovar(7, 1, {})).rejects.toBeInstanceOf(ForbiddenException);
    expect(haConsultado(db, SQL_RENOVAR_POSTULACION)).toBe(false);
  });

  it('postulación que no existe => 404', async () => {
    const db = bdFalsa({ [SQL_TRABAJADOR_ACTIVO]: activo, [SQL_POSTULACION_A_RENOVAR]: [] });
    await expect(servicio(db).renovar(7, 999, {})).rejects.toBeInstanceOf(NotFoundException);
  });

  it('postulación de otro trabajador => 403 y no se renueva', async () => {
    const db = bdFalsa({ [SQL_TRABAJADOR_ACTIVO]: activo, [SQL_POSTULACION_A_RENOVAR]: [vencida({ trabajadorId: 8 })] });
    await expect(servicio(db).renovar(7, 1, {})).rejects.toBeInstanceOf(ForbiddenException);
    expect(haConsultado(db, SQL_RENOVAR_POSTULACION)).toBe(false);
  });

  it('postulación todavía vigente => 409', async () => {
    const db = bdFalsa({
      [SQL_TRABAJADOR_ACTIVO]: activo,
      [SQL_POSTULACION_A_RENOVAR]: [vencida({ estado: 'enviada', vencida: false })],
    });
    await expect(servicio(db).renovar(7, 1, {})).rejects.toBeInstanceOf(ConflictException);
    expect(haConsultado(db, SQL_RENOVAR_POSTULACION)).toBe(false);
  });

  it('postulación ya elegida => 409', async () => {
    const db = bdFalsa({
      [SQL_TRABAJADOR_ACTIVO]: activo,
      [SQL_POSTULACION_A_RENOVAR]: [vencida({ estado: 'elegida', vencida: false })],
    });
    await expect(servicio(db).renovar(7, 1, {})).rejects.toBeInstanceOf(ConflictException);
  });

  it('solicitud que ya no está pendiente => 409', async () => {
    const db = bdFalsa({
      [SQL_TRABAJADOR_ACTIVO]: activo,
      [SQL_POSTULACION_A_RENOVAR]: [vencida({ estadoSolicitud: 'asignada' })],
    });
    await expect(servicio(db).renovar(7, 1, {})).rejects.toBeInstanceOf(ConflictException);
  });

  it('solicitud vencida => 409', async () => {
    const db = bdFalsa({
      [SQL_TRABAJADOR_ACTIVO]: activo,
      [SQL_POSTULACION_A_RENOVAR]: [vencida({ solicitudVencida: true })],
    });
    await expect(servicio(db).renovar(7, 1, {})).rejects.toBeInstanceOf(ConflictException);
  });

  it('ya renovada el máximo de veces => 409 con el mensaje del límite', async () => {
    const db = bdFalsa({
      [SQL_TRABAJADOR_ACTIVO]: activo,
      [SQL_POSTULACION_A_RENOVAR]: [vencida({ renovaciones: MAX_RENOVACIONES })],
    });
    await expect(servicio(db).renovar(7, 1, {})).rejects.toThrow('no se puede renovar más');
    expect(haConsultado(db, SQL_RENOVAR_POSTULACION)).toBe(false);
  });

  it('si el trigger de la base rechaza, se traduce a 400 con su mensaje', async () => {
    const db = bdFalsa({
      [SQL_TRABAJADOR_ACTIVO]: activo,
      [SQL_POSTULACION_A_RENOVAR]: [vencida()],
      [SQL_RENOVAR_POSTULACION]: Object.assign(new Error('Máximo de renovaciones'), { code: 'P0001' }),
    });
    await expect(servicio(db).renovar(7, 1, {})).rejects.toThrow('Máximo de renovaciones');
  });
});

describe('PostulacionesService.renovar: caso correcto', () => {
  it('renueva con el plazo por defecto (48 h) y sin cambiar el monto', async () => {
    const db = bdFalsa({
      [SQL_TRABAJADOR_ACTIVO]: activo,
      [SQL_POSTULACION_A_RENOVAR]: [vencida()],
      [SQL_RENOVAR_POSTULACION]: renovada,
    });
    await servicio(db).renovar(7, 1, {});
    const update = db.llamadas.find((l) => l.sql === SQL_RENOVAR_POSTULACION)!;
    expect(update.params).toEqual([1, 48, null]);
  });

  it('usa el plazo y el monto nuevos si se envían', async () => {
    const db = bdFalsa({
      [SQL_TRABAJADOR_ACTIVO]: activo,
      [SQL_POSTULACION_A_RENOVAR]: [vencida()],
      [SQL_RENOVAR_POSTULACION]: renovada,
    });
    await servicio(db).renovar(7, 1, { plazoHoras: 72, monto: 180 });
    const update = db.llamadas.find((l) => l.sql === SQL_RENOVAR_POSTULACION)!;
    expect(update.params).toEqual([1, 72, 180]);
  });

  it('devuelve la postulación con el monto como número y avisa al cliente', async () => {
    const db = bdFalsa({
      [SQL_TRABAJADOR_ACTIVO]: activo,
      [SQL_POSTULACION_A_RENOVAR]: [vencida()],
      [SQL_RENOVAR_POSTULACION]: renovada,
    });
    const r: any = await servicio(db).renovar(7, 1, { monto: 180 });
    expect(r.monto).toBe(180);
    expect(r.solicitudId).toBe(30);
    expect(r.renovaciones).toBe(1);
    expect(haConsultado(db, SQL_NOTIFICAR_RENOVACION)).toBe(true);
  });

  it('se puede renovar la última vez permitida (renovaciones = máximo - 1)', async () => {
    const db = bdFalsa({
      [SQL_TRABAJADOR_ACTIVO]: activo,
      [SQL_POSTULACION_A_RENOVAR]: [vencida({ renovaciones: MAX_RENOVACIONES - 1 })],
      [SQL_RENOVAR_POSTULACION]: renovada,
    });
    await expect(servicio(db).renovar(7, 1, {})).resolves.toBeDefined();
  });
});
