import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { SQL_CONTAR_NO_LEIDAS, SQL_LISTAR, SQL_MARCAR_LEIDA, SQL_MARCAR_TODAS } from './notificaciones.sql.js';

@Injectable()
export class NotificacionesService {
  constructor(private readonly dataSource: DataSource) {}

  async listar(cuentaId: number, soloNoLeidas: boolean, limite: number) {
    const [notificaciones, [{ total }]] = await Promise.all([
      this.dataSource.query(SQL_LISTAR, [cuentaId, soloNoLeidas, limite]),
      this.dataSource.query(SQL_CONTAR_NO_LEIDAS, [cuentaId]),
    ]);
    return { noLeidas: total, notificaciones };
  }

  async marcarLeida(cuentaId: number, id: number) {
    const filas = await this.dataSource.query(SQL_MARCAR_LEIDA, [id, cuentaId]);
    if (filas.length === 0) throw new NotFoundException('La notificación no existe');
    return { id, leida: true };
  }

  async marcarTodas(cuentaId: number) {
    const [{ total }] = await this.dataSource.query(SQL_MARCAR_TODAS, [cuentaId]);
    return { marcadas: total };
  }
}