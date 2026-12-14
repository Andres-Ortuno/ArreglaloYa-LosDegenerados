import { Controller, Get, Param, ParseIntPipe, Patch, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/jwt-auth.guard.js';
import { UsuarioActual } from '../common/usuario-actual.decorator.js';
import type { UsuarioToken } from '../common/usuario-token.js';
import { NotificacionesService } from './notificaciones.service.js';

@ApiTags('Notificaciones')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notificaciones')
export class NotificacionesController {
  constructor(private readonly notificaciones: NotificacionesService) {}

  /** Mis notificaciones (las más nuevas primero) y cuántas no leí. */
  @Get()
  @ApiQuery({ name: 'soloNoLeidas', required: false })
  @ApiQuery({ name: 'limite', required: false, description: 'Entre 1 y 50 (20 por defecto)' })
  listar(@UsuarioActual() u: UsuarioToken, @Query('soloNoLeidas') solo?: string, @Query('limite') limite?: string) {
    const n = Math.min(50, Math.max(1, Number.parseInt(limite ?? '20', 10) || 20));
    return this.notificaciones.listar(u.id, solo === 'true', n);
  }

  @Patch('leidas')
  marcarTodas(@UsuarioActual() u: UsuarioToken) {
    return this.notificaciones.marcarTodas(u.id);
  }

  @Patch(':id/leida')
  marcarLeida(@UsuarioActual() u: UsuarioToken, @Param('id', ParseIntPipe) id: number) {
    return this.notificaciones.marcarLeida(u.id, id);
  }
}