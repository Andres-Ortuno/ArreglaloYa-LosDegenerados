import { ConflictException, ForbiddenException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { SolicitudesService } from './solicitudes.service.js';
import {
  buscarSolicitudActiva,
  exigirSinDuplicada,
  mensajeDuplicada,
  type SolicitudActiva,
} from './solicitudes.reglas.js';

const pendiente: SolicitudActiva = {
  id: 7,
  estado: 'pendiente',
  descripcion: 'Se rompió el tubo del lavaplatos',
  creadaEn: '2026-12-16T10:00:00',
  especialidad: 'Plomería',
  pedidoId: null,
  estadoPedido: null,
};

const conPedido: SolicitudActiva = {
  ...pendiente,
  id: 9,
  estado: 'asignada',
  pedidoId: 21,
  estadoPedido: 'en_proceso',
};

/** Base falsa: devuelve las filas indicadas y anota cada consulta. */
const bd = (filas: unknown[]) => {
  const llamadas: { sql: string; params: unknown[] }[] = [];
  return {
    llamadas,
    query: async (sql: string, params: unknown[] = []) => {
      llamadas.push({ sql, params });
      return filas;
    },
  };
};

/** Base falsa para el servicio: responde distinto según la consulta. */
const bdServicio = (esCliente: boolean, activa: SolicitudActiva | null) => ({
  query: async (sql: string) => {
    if (sql.includes('FROM cliente')) return esCliente ? [{ x: 1 }] : [];
    if (sql.includes('LEFT JOIN pedido pe')) return activa ? [activa] : [];
    return [];
  },
});

describe('mensajeDuplicada (qué lee el cliente)', () => {
  it('solicitud pendiente: da el número y la especialidad', () => {
    const m = mensajeDuplicada(pendiente);
    expect(m).toContain('solicitud N.º 7');
    expect(m).toContain('Plomería');
    expect(m).toContain('Cancélala');
  });
  it('solicitud con pedido en curso: habla del pedido y su estado', () => {
    const m = mensajeDuplicada(conPedido);
    expect(m).toContain('pedido N.º 21');
    expect(m).toContain('en proceso');
  });
  it('el estado bajo_revision se muestra con tilde y espacio', () => {
    expect(mensajeDuplicada({ ...conPedido, estadoPedido: 'bajo_revision' })).toContain('bajo revisión');
  });
  it('un estado de pedido desconocido no rompe el mensaje', () => {
    expect(mensajeDuplicada({ ...conPedido, estadoPedido: 'raro' })).toContain('(raro)');
  });
});

describe('buscarSolicitudActiva', () => {
  it('sin solicitudes activas devuelve null', async () => {
    expect(await buscarSolicitudActiva(bd([]), 3, 2)).toBeNull();
  });
  it('con una solicitud activa la devuelve', async () => {
    expect(await buscarSolicitudActiva(bd([pendiente]), 3, 2)).toEqual(pendiente);
  });
  it('consulta con el cliente y la especialidad correctos', async () => {
    const db = bd([]);
    await buscarSolicitudActiva(db, 3, 2);
    expect(db.llamadas[0].params).toEqual([3, 2]);
  });
  it('la consulta solo cuenta solicitudes pendientes vigentes o con pedido en curso', async () => {
    const db = bd([]);
    await buscarSolicitudActiva(db, 3, 2);
    const sql = db.llamadas[0].sql;
    expect(sql).toContain("s.estado = 'pendiente'");
    expect(sql).toContain('s.vence_en > now()');
    expect(sql).toContain("'en_proceso'");
    expect(sql).not.toContain("'cancelado'");
    expect(sql).not.toContain("'finalizado'");
  });
});

describe('exigirSinDuplicada (regla de negocio)', () => {
  it('sin solicitud activa: no lanza error', async () => {
    await expect(exigirSinDuplicada(bd([]), 3, 2)).resolves.toBeUndefined();
  });
  it('con una solicitud pendiente: 409', async () => {
    await expect(exigirSinDuplicada(bd([pendiente]), 3, 2)).rejects.toBeInstanceOf(ConflictException);
  });
  it('con un pedido en curso: 409 con el número del pedido', async () => {
    await expect(exigirSinDuplicada(bd([conPedido]), 3, 2)).rejects.toThrow('pedido N.º 21');
  });
  it('el mensaje del 409 explica qué hacer', async () => {
    await expect(exigirSinDuplicada(bd([pendiente]), 3, 2)).rejects.toThrow('Cancélala o espera');
  });
});

describe('SolicitudesService.verificarDuplicada (aviso antes de enviar)', () => {
  it('sin solicitud activa: { duplicada: false }', async () => {
    const servicio = new SolicitudesService(bdServicio(true, null) as never);
    expect(await servicio.verificarDuplicada(3, 2)).toEqual({ duplicada: false });
  });
  it('con solicitud activa: duplicada, mensaje y datos de la solicitud', async () => {
    const servicio = new SolicitudesService(bdServicio(true, pendiente) as never);
    const r: any = await servicio.verificarDuplicada(3, 2);
    expect(r.duplicada).toBe(true);
    expect(r.mensaje).toContain('solicitud N.º 7');
    expect(r.solicitud).toMatchObject({ id: 7, estado: 'pendiente', especialidad: 'Plomería', pedidoId: null });
  });
  it('una cuenta sin rol de cliente recibe 403', async () => {
    const servicio = new SolicitudesService(bdServicio(false, null) as never);
    await expect(servicio.verificarDuplicada(5, 2)).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('SolicitudesService.crear con duplicada', () => {
  const dto: any = {
    especialidadId: 2,
    zonaId: 1,
    descripcion: 'Se rompió el tubo del lavaplatos',
    ubicacion: 'Av. América #123',
    horarios: [{ inicio: '2099-01-01T10:00:00', fin: '2099-01-01T12:00:00' }],
  };
  it('rechaza con 409 antes de guardar nada', async () => {
    let inserto = false;
    const db = {
      query: async (sql: string) => {
        if (sql.includes('FROM cliente')) return [{ x: 1 }];
        if (sql.includes('LEFT JOIN pedido pe')) return [pendiente];
        if (sql.includes('INSERT INTO solicitud')) inserto = true;
        return [];
      },
      transaction: async () => {
        inserto = true;
      },
    };
    const servicio = new SolicitudesService(db as never);
    await expect(servicio.crear(3, dto)).rejects.toBeInstanceOf(ConflictException);
    expect(inserto).toBe(false);
  });
});
