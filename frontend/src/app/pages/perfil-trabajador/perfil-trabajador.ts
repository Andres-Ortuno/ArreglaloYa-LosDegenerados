
import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';

import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import type {
  OpinionesTrabajador,
  TrabajadorPublico
} from '../../models/backend.models';

import { ApiTrabajadores } from '../../services/backend/api-trabajadores';
import { mensajeDeError } from '../../services/backend/errores';

@Component({
  selector: 'app-perfil-trabajador',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './perfil-trabajador.html',
  styleUrl: './perfil-trabajador.css'
})
export class PerfilTrabajador implements OnInit {

  private readonly ruta = inject(ActivatedRoute);
  private readonly api = inject(ApiTrabajadores);
  private readonly cdr = inject(ChangeDetectorRef);

  trabajador: TrabajadorPublico | null = null;
  opiniones: OpinionesTrabajador | null = null;

  cargando: boolean = true;
  noEncontrado: boolean = false;
  error: string = '';

  ngOnInit(): void {
    this.ruta.paramMap.subscribe((params) => {
      this.cargar(Number(params.get('id')));
    });
  }

  private cargar(id: number): void {

    this.cargando = true;
    this.noEncontrado = false;
    this.error = '';
    this.trabajador = null;
    this.opiniones = null;

    // Validar el identificador del trabajador
    if (!Number.isInteger(id) || id <= 0) {
      this.noEncontrado = true;
      this.cargando = false;
      this.cdr.markForCheck();
      return;
    }

    // Obtener el perfil del trabajador
    this.api.perfilPublico(id)
      .pipe(
        finalize(() => this.cdr.markForCheck())
      )
      .subscribe({
        next: (t) => {
          this.trabajador = t;
          this.cargando = false;

          // Obtener las opiniones del trabajador
          this.api.opiniones(id)
            .pipe(
              finalize(() => this.cdr.markForCheck())
            )
            .subscribe({
              next: (o) => {
                this.opiniones = o;
              },
              error: () => {
                this.opiniones = null;
              }
            });
        },

        error: (e) => {
          this.cargando = false;

          if (e?.status === 404) {
            this.noEncontrado = true;
          } else {
            this.error = mensajeDeError(e);
          }
        }
      });
  }

  // Obtener las iniciales del trabajador
  get iniciales(): string {
    return (this.trabajador?.nombre ?? '')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('') || '?';
  }
}
