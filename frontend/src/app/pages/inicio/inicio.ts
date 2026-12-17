import { Component, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../services/auth.service';
import { ApiTrabajadores } from '../../services/backend/api-trabajadores';

import type {
  RecomendacionesCliente
} from '../../models/backend.models';
@Component({
  selector: 'app-inicio',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './inicio.html',
  styleUrl: './inicio.css'
})
export class Inicio {

  titulo: string = 'ArreglaloYa';

  nombreProyecto: string = 'ArreglaloYa';

  descripcion: string =
    'Encuentra trabajadores para tus necesidades';

  // SESIÓN REAL
  readonly auth = inject(AuthService);

  readonly rolActual = this.auth.rolActual;
  readonly rolesDisponibles = this.auth.rolesDisponibles;
  readonly cuenta = this.auth.cuenta;
private readonly trabajadoresApi = inject(ApiTrabajadores);

readonly recomendaciones = signal<RecomendacionesCliente | null>(null);

readonly cargandoRecomendaciones = signal(false);

readonly errorRecomendaciones = signal('');

constructor() {
  effect((onCleanup) => {

    const rol = this.rolActual();
    const cliente = this.cuenta();

    this.recomendaciones.set(null);
    this.errorRecomendaciones.set('');
    this.cargandoRecomendaciones.set(false);

    // Solamente mostrar recomendaciones al cliente
    if (rol !== 'cliente' || !cliente) {
      return;
    }

    this.cargandoRecomendaciones.set(true);

    const suscripcion = this.trabajadoresApi
      .recomendaciones()
      .subscribe({
        next: (datos) => {
          this.recomendaciones.set(datos);
          this.cargandoRecomendaciones.set(false);
        },
        error: () => {
          this.errorRecomendaciones.set(
            'No se pudieron cargar las recomendaciones.'
          );
          this.cargandoRecomendaciones.set(false);
        }
      });

    onCleanup(() => suscripcion.unsubscribe());
  });
}

  cambiarRol(rol: 'visitante' | 'cliente' | 'trabajador' | 'administrador'): void {
    this.auth.cambiarRol(rol);
  }

  salir(): void {
    this.auth.salir();
  }
}
