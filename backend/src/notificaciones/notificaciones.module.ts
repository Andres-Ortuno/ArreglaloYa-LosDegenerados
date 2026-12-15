import { Module } from '@nestjs/common';
import { NotificacionesController } from './notificaciones.controller.js';
import { NotificacionesService } from './notificaciones.service.js';

/** Notificaciones del usuario: listar y marcar como leídas. */
@Module({ controllers: [NotificacionesController], providers: [NotificacionesService] })
export class NotificacionesModule {}