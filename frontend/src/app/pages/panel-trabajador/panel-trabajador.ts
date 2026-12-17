import { DatePipe } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import {
  MAX_RENOVACIONES,
  PLAZO_MAXIMO_HORAS,
  PLAZO_MINIMO_HORAS,
  PLAZO_POR_DEFECTO_HORAS,
  type MiPerfilTrabajador,
  type MiPostulacion,
  type RenovarPostulacion,
  type SolicitudDisponible,
  type TipoTrabajo
} from '../../models/backend.models';
import { ApiSolicitudes } from '../../services/backend/api-solicitudes';
import {
  ApiDocumentos,
  TIPOS_DOCUMENTO,
  type DocumentoTrabajador,
  type TipoDocumento
} from '../../services/backend/api-documentos';
import { ApiTrabajadores } from '../../services/backend/api-trabajadores';
import { mensajeDeError } from '../../services/backend/errores';

import { tiempoRestante, type TiempoRestante } from '../../services/tiempo-restante';

export type FiltroPropuestas = 'todas' | 'vigentes' | 'vencidas';

@Component({
  selector: 'app-panel-trabajador',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe],
  templateUrl: './panel-trabajador.html',
  styleUrl: './panel-trabajador.css'
})
export class PanelTrabajador implements OnInit, OnDestroy {

  private readonly trabajadores = inject(ApiTrabajadores);
  private readonly solicitudesApi = inject(ApiSolicitudes);
  private readonly documentosApi = inject(ApiDocumentos);
  private readonly cdr = inject(ChangeDetectorRef);

  private refrescar(): void {
    this.cdr.markForCheck();
  }

  // MI PERFIL (se edita en la pantalla ┬½Editar perfil┬╗)
  perfil: MiPerfilTrabajador | null = null;
  sinPerfil: boolean = false;
  errorPerfil: string = '';

  // Verificaci├│n documental (datos reales del backend)
  readonly tiposDocumentos = TIPOS_DOCUMENTO;
  tipoDocumento: TipoDocumento = 'identidad';
  archivoDocumento: File | null = null;
  documentos: DocumentoTrabajador[] = [];
  cargandoDocumentos = true;
  subiendoDocumento = false;
  errorDocumentos = '';
  mensajeDocumentos = '';

  // SOLICITUDES DISPONIBLES
  solicitudes: SolicitudDisponible[] = [];
  cargandoSolicitudes: boolean = true;
  errorSolicitudes: string = '';

  // POSTULACI├ôN
  solicitudSeleccionadaId: number | null = null;
  monto: number | null = null;
  tipoTrabajo: TipoTrabajo = 'visita';
  costoVisita: number | null = 0;
  incluyeMateriales: boolean = false;
  plazoHoras: number | null = PLAZO_POR_DEFECTO_HORAS;
  mensajePostulacion: string = '';
  mensajeCorrecto: boolean = false;
  enviando: boolean = false;

  // L├¡mites que se muestran en el formulario (los mismos del backend)
  readonly plazoMinimo = PLAZO_MINIMO_HORAS;
  readonly plazoMaximo = PLAZO_MAXIMO_HORAS;
  readonly maxRenovaciones = MAX_RENOVACIONES;

  // MIS POSTULACIONES
  postulaciones: MiPostulacion[] = [];

  // RENOVACI├ôN de propuestas vencidas (un plazo y un monto opcional por propuesta)
  plazoRenovacion: Record<number, number | null> = {};
  montoRenovacion: Record<number, number | null> = {};
  renovando: boolean = false;
  mensajePropuestas: string = '';
  mensajePropuestasCorrecto: boolean = false;

  ngOnInit(): void {
    this.cargarPerfil();
    this.cargarDocumentos();
    this.cargarSolicitudes();
    this.cargarPostulaciones();
    this.iniciarReloj();
  }

  // ------------------------------------------------------------ tiempo restante (se actualiza cada 30 s)
  ahora: number = Date.now();
  private reloj: ReturnType<typeof setInterval> | null = null;

  private iniciarReloj(): void {
    this.reloj = setInterval(() => {
      this.ahora = Date.now();
      this.refrescar();
    }, 30000);
  }

  ngOnDestroy(): void {
    if (this.reloj !== null) clearInterval(this.reloj);
  }

  /** Tiempo que le queda a una propuesta (para mostrarlo en pantalla). */
  restante(venceEn: string): TiempoRestante {
    return tiempoRestante(venceEn, this.ahora);
  }

  // ------------------------------------------------------------ filtro y aviso de propuestas vencidas
  filtroPropuestas: FiltroPropuestas = 'todas';

  get cantidadVigentes(): number {
    return this.postulaciones.filter((p) => p.estado === 'enviada').length;
  }

  get cantidadVencidas(): number {
    return this.postulaciones.filter((p) => p.estado === 'vencida').length;
  }

  /** Vencidas que todav├¡a se pueden renovar (las que piden acci├│n del trabajador). */
  get cantidadRenovables(): number {
    return this.postulaciones.filter((p) => p.estado === 'vencida' && p.puedeRenovar).length;
  }

  get postulacionesFiltradas(): MiPostulacion[] {
    switch (this.filtroPropuestas) {
      case 'vigentes': return this.postulaciones.filter((p) => p.estado === 'enviada');
      case 'vencidas': return this.postulaciones.filter((p) => p.estado === 'vencida');
      default: return this.postulaciones;
    }
  }

  elegirFiltro(filtro: FiltroPropuestas): void {
    this.filtroPropuestas = filtro;
  }

  /** Bot├│n del aviso: muestra solo las vencidas y baja hasta la lista. */
  verVencidas(): void {
    this.filtroPropuestas = 'vencidas';
    this.refrescar();
    if (typeof document !== 'undefined') {
      setTimeout(() => document.getElementById('mis-propuestas')?.scrollIntoView({ behavior: 'smooth' }));
    }
  }

  // ------------------------------------------------------------ carga
  private cargarPerfil(): void {
    this.trabajadores.miPerfil()
      .pipe(finalize(() => this.refrescar()))
      .subscribe({
        next: (p) => {
          this.perfil = p;
          this.sinPerfil = false;
        },
        error: (e) => {
          if (e?.status === 404) this.sinPerfil = true;
          else this.errorPerfil = mensajeDeError(e);
        }
      });
  }

  private cargarSolicitudes(): void {
    this.cargandoSolicitudes = true;
    this.solicitudesApi.disponibles()
      .pipe(finalize(() => this.refrescar()))
      .subscribe({
        next: (lista) => {
          this.solicitudes = lista;
          this.cargandoSolicitudes = false;
        },
        error: (e) => {
          this.errorSolicitudes = mensajeDeError(e);
          this.cargandoSolicitudes = false;
        }
      });
  }

  private cargarPostulaciones(): void {
    this.solicitudesApi.misPostulaciones()
      .pipe(finalize(() => this.refrescar()))
      .subscribe({
        next: (lista) => (this.postulaciones = lista),
        error: () => (this.postulaciones = [])
      });
  }

  // ------------------------------------------------------------ documentos
  get documentacionAprobada(): boolean {
    return !this.cargandoDocumentos && !this.errorDocumentos &&
      this.tiposDocumentos.every((tipo) => this.documentoPorTipo(tipo)?.estado === 'aprobado');
  }

  documentoPorTipo(tipo: TipoDocumento): DocumentoTrabajador | undefined {
    return this.documentos.find((d) => d.tipo === tipo);
  }

  etiquetaDocumento(tipo: TipoDocumento): string {
    switch (tipo) {
      case 'identidad': return 'Documento de identidad';
      case 'antecedentes': return 'Certificado de antecedentes';
      case 'experiencia': return 'Constancia de experiencia';
    }
  }

  etiquetaEstadoDocumento(estado: DocumentoTrabajador['estado']): string {
    switch (estado) {
      case 'pendiente': return 'Pendiente de revisi├│n';
      case 'aprobado': return 'Aprobado';
      case 'rechazado': return 'Observado: requiere correcci├│n';
    }
  }

  cargarDocumentos(): void {
    this.cargandoDocumentos = true;
    this.errorDocumentos = '';

    this.documentosApi.mios()
      .pipe(finalize(() => this.refrescar()))
      .subscribe({
        next: (res) => {
          this.documentos = res.documentos;
          this.cargandoDocumentos = false;
        },
        error: (e) => {
          this.errorDocumentos = mensajeDeError(
            e,
            'No se pudieron consultar los documentos.'
          );
          this.cargandoDocumentos = false;
        }
      });
  }

  seleccionarDocumento(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    this.archivoDocumento = input.files?.[0] ?? null;
    this.mensajeDocumentos = '';
  }

  subirDocumento(inputArchivo: HTMLInputElement): void {
    if (this.subiendoDocumento) return;
    this.errorDocumentos = '';
    this.mensajeDocumentos = '';

    if (!this.perfil) {
      this.errorDocumentos = 'Primero debes crear tu perfil profesional.';
      return;
    }
    const actual = this.documentoPorTipo(this.tipoDocumento);
    if (actual?.estado === 'aprobado' || actual?.estado === 'pendiente') {
      this.errorDocumentos = 'Solo puedes corregir documentos observados o subir los faltantes.';
      return;
    }

     const archivo = this.archivoDocumento;
    if (!archivo) {
      this.errorDocumentos = 'Selecciona un archivo para enviar.';
      return;
    }
    const extensionValida = /\.(pdf|jpe?g|png)$/i.test(archivo.name);
    if (!extensionValida || !['application/pdf', 'image/jpeg', 'image/png'].includes(archivo.type)) {
      this.errorDocumentos = 'Solo se permiten documentos PDF, JPG o PNG.';
      return;
    }
    if (archivo.size === 0 || archivo.size > 5 * 1024 * 1024) {
      this.errorDocumentos = 'El documento debe tener contenido y no superar 5 MB.';
      return;
    }

    this.subiendoDocumento = true;
    this.documentosApi.subir(this.tipoDocumento, archivo)
      .pipe(finalize(() => this.refrescar()))
      .subscribe({
        next: () => {
          this.subiendoDocumento = false;
          this.archivoDocumento = null;
          inputArchivo.value = '';
          this.mensajeDocumentos = 'Documento enviado correctamente. Est├í pendiente de revisi├│n.';
          this.cargarDocumentos();
          this.cargarPerfil();
        },
        error: (e) => {
          this.subiendoDocumento = false;
          this.errorDocumentos = mensajeDeError(e, 'No se pudo subir el documento.');
        }
      });
  }

  // ------------------------------------------------------------ postularse
  seleccionarSolicitud(id: number): void {
    if (!this.documentacionAprobada || this.perfil?.estado !== 'activo') {
      this.mensajePostulacion = 'Primero debes tener los documentos aprobados y la cuenta activa.';
      return;
    }
    this.solicitudSeleccionadaId = id;
    this.mensajePostulacion = '';
  }

  get solicitudSeleccionada(): SolicitudDisponible | null {
    return this.solicitudes.find((s) => s.id === this.solicitudSeleccionadaId) ?? null;
  }

  enviarPostulacion(formulario: NgForm): void {

    this.mensajePostulacion = '';
    this.mensajeCorrecto = false;
    if (!this.documentacionAprobada || this.perfil?.estado !== 'activo') {
      this.mensajePostulacion = 'No puedes postularte hasta tener los tres documentos aprobados y la cuenta activa.';
      return;
    }

    const solicitud = this.solicitudSeleccionada;

    if (!solicitud) {
      this.mensajePostulacion = 'Primero selecciona una solicitud disponible.';
      return;
    }

    if (solicitud.yaPostulado) {
      this.mensajePostulacion = 'Ya te postulaste a esta solicitud.';
      return;
    }

     const costo = this.tipoTrabajo === 'visita' ? (this.costoVisita ?? 0) : 0;

    // El plazo es opcional: vac├¡o = el plazo normal (48 horas). Si lo escribe, debe ser un entero v├ílido.
    if (this.plazoHoras !== null && !this.plazoValido(this.plazoHoras)) {
      this.mensajePostulacion =
        `El plazo debe ser un n├║mero entero de horas, entre ${PLAZO_MINIMO_HORAS} y ${PLAZO_MAXIMO_HORAS}.`;
      return;
    }

    if (
      formulario.invalid ||
      this.monto === null ||
      !Number.isFinite(this.monto) ||
      this.monto <= 0 ||
      costo < 0
    ) {
      formulario.form.markAllAsTouched();
      this.mensajePostulacion = 'Revisa el monto y el costo de la visita.';
      return;
    }

    this.enviando = true;
    this.solicitudesApi.postularse(solicitud.id, {
      monto: this.monto,
      tipoTrabajo: this.tipoTrabajo,
      costoVisita: costo,
      incluyeMateriales: this.incluyeMateriales,
      ...(this.plazoHoras !== null ? { plazoHoras: this.plazoHoras } : {})
    }).pipe(finalize(() => this.refrescar())).subscribe({
      next: () => {
        this.enviando = false;
        this.mensajeCorrecto = true;
        this.mensajePostulacion = 'Propuesta enviada. El cliente fue notificado.';
        this.solicitudSeleccionadaId = null;
        this.monto = null;
        this.costoVisita = 0;
        this.incluyeMateriales = false;
        this.tipoTrabajo = 'visita';
        this.plazoHoras = PLAZO_POR_DEFECTO_HORAS;
        formulario.resetForm({
          tipoTrabajo: 'visita',
          costoVisita: 0,
          incluyeMateriales: false,
          plazoHoras: PLAZO_POR_DEFECTO_HORAS
        });
        this.cargarSolicitudes();
        this.cargarPostulaciones();
      },
      error: (e) => {
        this.enviando = false;
        this.mensajePostulacion = mensajeDeError(e, 'No se pudo enviar la propuesta.');
      }
    });
  }

  // ------------------------------------------------------------ renovar propuestas vencidas
  private plazoValido(horas: number): boolean {
    return Number.isInteger(horas) && horas >= PLAZO_MINIMO_HORAS && horas <= PLAZO_MAXIMO_HORAS;
  }

  /** Por qu├® una propuesta vencida ya no se puede renovar (el backend decide con `puedeRenovar`). */
  motivoSinRenovar(post: MiPostulacion): string {
    if (post.renovaciones >= MAX_RENOVACIONES) {
      return `Ya renovaste esta propuesta ${MAX_RENOVACIONES} veces: no se puede renovar m├ís.`;
    }
    return 'La solicitud ya no est├í disponible, as├¡ que no se puede renovar.';
  }

  renovar(post: MiPostulacion): void {
    if (this.renovando) return;

    const horas = this.plazoRenovacion[post.id] ?? PLAZO_POR_DEFECTO_HORAS;
    const monto = this.montoRenovacion[post.id] ?? null;

    if (!this.plazoValido(horas)) {
      this.avisarPropuestas(
        `El plazo debe ser un n├║mero entero de horas, entre ${PLAZO_MINIMO_HORAS} y ${PLAZO_MAXIMO_HORAS}.`,
        false
      );
      return;
    }
    if (monto !== null && (!Number.isFinite(monto) || monto <= 0)) {
      this.avisarPropuestas('El monto nuevo debe ser mayor que cero (o d├®jalo vac├¡o para conservar el actual).', false);
      return;
    }

    const datos: RenovarPostulacion = { plazoHoras: horas, ...(monto !== null ? { monto } : {}) };

    this.renovando = true;
    this.solicitudesApi.renovarPostulacion(post.id, datos).pipe(finalize(() => this.refrescar())).subscribe({
      next: () => {
        this.renovando = false;
        delete this.plazoRenovacion[post.id];
        delete this.montoRenovacion[post.id];
        this.avisarPropuestas('Propuesta renovada. El cliente fue notificado.', true);
        this.cargarPostulaciones();
        this.cargarSolicitudes();
      },
      error: (e) => {
        this.renovando = false;
        this.avisarPropuestas(mensajeDeError(e, 'No se pudo renovar la propuesta.'), false);
        this.cargarPostulaciones(); // por si el estado cambi├│ mientras tanto
      }
    });
  }

  private avisarPropuestas(texto: string, correcto: boolean): void {
    this.mensajePropuestas = texto;
    this.mensajePropuestasCorrecto = correcto;
  }
  supera24Horas(creadaEn: string): boolean {
  const fechaCreacion = new Date(creadaEn).getTime();
  const veinticuatroHoras = 24 * 60 * 60 * 1000;

  return Date.now() - fechaCreacion > veinticuatroHoras;
  }
  tiempoTranscurrido(creadaEn: string): string {
  const fechaCreacion = new Date(creadaEn).getTime();
  const minutos = Math.floor((Date.now() - fechaCreacion) / 60000);
  const horas = Math.floor(minutos / 60);
  const dias = Math.floor(horas / 24);
  const horasRestantes = horas % 24;

  if (dias > 0) {
    return `${dias} d ${horasRestantes} h`;
  }

  return `${horas} h ${minutos % 60} min`;
 }
}
