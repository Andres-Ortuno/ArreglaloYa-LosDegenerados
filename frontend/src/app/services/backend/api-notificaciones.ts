import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE_URL } from '../../config/api.config';
import type { RespuestaNotificaciones } from '../../models/backend.models';

/** Notificaciones del usuario: listar y marcar como leídas. */
@Injectable({ providedIn: 'root' })
export class ApiNotificaciones {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE_URL}/notificaciones`;

  listar(): Observable<RespuestaNotificaciones> {
    return this.http.get<RespuestaNotificaciones>(this.url);
  }

  marcarLeida(id: number): Observable<unknown> {
    return this.http.patch(`${this.url}/${id}/leida`, {});
  }

  marcarTodas(): Observable<unknown> {
    return this.http.patch(`${this.url}/leidas`, {});
  }
}