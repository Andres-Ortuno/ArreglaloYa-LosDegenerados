import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { Subscription } from 'rxjs';

import { ApiAdmin, type EntradaBitacora } from '../../services/backend/api-admin';
import { mensajeDeError } from '../../services/backend/errores';

@Component({
  selector: 'app-bitacora-pedido',
  imports: [FormsModule, DatePipe],
  templateUrl: './bitacora-pedido.html',
  styleUrl: './bitacora-pedido.css',
})
export class BitacoraPedido {
  private readonly api = inject(ApiAdmin);
  private readonly destroyRef = inject(DestroyRef);
  private consulta?: Subscription;

  pedidoId: number | null = null;
  readonly pedidoConsultado = signal<number | null>(null);
  readonly entradas = signal<EntradaBitacora[]>([]);
  readonly cargando = signal(false);
  readonly error = signal('');

  consultar(id: number | null = this.pedidoId): void {
    // Evita que una respuesta anterior sustituya el resultado de otra consulta.
    this.consulta?.unsubscribe();
    this.entradas.set([]);
    this.pedidoConsultado.set(null);
    this.error.set('');
    this.cargando.set(false);
    if (id === null || !Number.isSafeInteger(id) || id <= 0 || id > 2147483647) {
      this.error.set('Introduce un número de pedido entero y positivo válido.');
      return;
    }

    this.pedidoId = id;
    this.pedidoConsultado.set(id);
    this.cargando.set(true);
    this.consulta = this.api.bitacora(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (lista) => {
        this.entradas.set(lista);
        this.cargando.set(false);
      },
      error: (e) => {
        this.error.set(mensajeDeError(e, 'No se pudo consultar la bitácora.'));
        this.cargando.set(false);
      },
    });
  }
}
