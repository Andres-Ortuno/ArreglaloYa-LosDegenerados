import { DatePipe, isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, PLATFORM_ID, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { Notificacion } from '../../models/backend.models';
import { AuthService } from '../../services/auth.service';
import { ApiNotificaciones } from '../../services/backend/api-notificaciones';
import { mensajeDeError } from '../../services/backend/errores';

/** Campana del encabezado: contador de no leídas y lista de avisos. */
@Component({
  selector: 'app-campana-notificaciones',
  imports: [DatePipe, RouterLink],
  templateUrl: './campana-notificaciones.html',
  styleUrl: './campana-notificaciones.css',
})
export class CampanaNotificaciones {
  private readonly api = inject(ApiNotificaciones);
  private readonly auth = inject(AuthService);

  // Con signals la pantalla se redibuja sola (la app no usa zone.js)
  protected readonly abierta = signal(false);
  protected readonly noLeidas = signal(0);
  protected readonly lista = signal<Notificacion[]>([]);
  protected readonly error = signal('');

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return; // en el servidor (SSR) no hay sesión

    // Carga al iniciar sesión y vuelve a consultar cada 30 segundos
    effect(() => {
      if (this.auth.hayToken()) this.cargar();
    });
    const temporizador = setInterval(() => {
      if (this.auth.hayToken()) this.cargar();
    }, 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(temporizador));
  }

  protected alternar(): void {
    this.abierta.update((v) => !v);
  }

  protected leer(n: Notificacion): void {
    if (n.leida) return;
    this.api.marcarLeida(n.id).subscribe({
      next: () => this.cargar(),
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  protected leerTodas(): void {
    this.api.marcarTodas().subscribe({
      next: () => this.cargar(),
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  private cargar(): void {
    this.api.listar().subscribe({
      next: (r) => {
        this.noLeidas.set(r.noLeidas);
        this.lista.set(r.notificaciones);
        this.error.set('');
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }
}