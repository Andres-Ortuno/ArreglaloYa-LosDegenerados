import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { ApiPedidos, type ReporteCliente } from '../../services/backend/api-pedidos';
import { mensajeDeError } from '../../services/backend/errores';

@Component({
  selector: 'app-mis-reportes',
  imports: [DatePipe, RouterLink],
  templateUrl: './mis-reportes.html',
  styleUrl: './mis-reportes.css',
})
export class MisReportes implements OnInit {
  private readonly api = inject(ApiPedidos);
  private readonly destroyRef = inject(DestroyRef);

  readonly reportes = signal<ReporteCliente[]>([]);
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly estados: Record<ReporteCliente['estado'], string> = {
    pendiente: 'Pendiente de revisión', valido: 'Válido', rechazado: 'Rechazado',
  };
  readonly tipos: Record<ReporteCliente['tipo'], string> = {
    incumplimiento: 'Incumplimiento', estafa: 'Estafa', robo: 'Robo',
  };

  ngOnInit(): void {
    this.cargarReportes();
  }

  cargarReportes(): void {
    if (this.cargando()) return;
    this.cargando.set(true);
    this.error.set('');
    this.reportes.set([]);
    this.api.misReportes().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (lista) => {
        this.reportes.set(lista);
        this.cargando.set(false);
      },
      error: (e) => {
        this.error.set(mensajeDeError(e, 'No se pudieron cargar tus reportes.'));
        this.cargando.set(false);
      },
    });
  }
}
