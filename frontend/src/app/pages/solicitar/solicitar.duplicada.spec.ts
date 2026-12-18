import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { Solicitar } from './solicitar';

const AVISO = {
  duplicada: true,
  mensaje: 'Ya tienes la solicitud N.º 7 activa para Plomería.',
  solicitud: { id: 7, estado: 'pendiente', especialidad: 'Plomería', creadaEn: '2026-12-16T10:00:00', pedidoId: null, estadoPedido: null }
};

describe('Solicitar: aviso de solicitud duplicada', () => {
  let component: Solicitar;
  let fixture: ComponentFixture<Solicitar>;
  let http: HttpTestingController;

  const consultas = () => http.match((r) => r.url === '/api/solicitudes/duplicada');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Solicitar],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    fixture = TestBed.createComponent(Solicitar);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  it('al elegir una especialidad consulta al backend', () => {
    component.cambiarEspecialidad('3');
    const pedidas = consultas();
    expect(pedidas.length).toBe(1);
    expect(pedidas[0].request.params.get('especialidadId')).toBe('3');
  });

  it('si ya hay una solicitud activa guarda el aviso', () => {
    component.cambiarEspecialidad('3');
    consultas()[0].flush(AVISO);
    expect(component.duplicada?.duplicada).toBe(true);
    expect(component.verificandoDuplicada).toBe(false);
  });

  it('si no hay solicitud activa no hay aviso', () => {
    component.cambiarEspecialidad('3');
    consultas()[0].flush({ duplicada: false });
    expect(component.duplicada).toBeNull();
  });

  it('sin especialidad (opción vacía) no consulta y limpia el aviso', () => {
    component.duplicada = AVISO as never;
    component.cambiarEspecialidad('');
    expect(consultas().length).toBe(0);
    expect(component.duplicada).toBeNull();
  });

  it('si la consulta falla no bloquea el formulario', () => {
    component.cambiarEspecialidad('3');
    consultas()[0].flush({ message: 'error' }, { status: 500, statusText: 'Error' });
    expect(component.duplicada).toBeNull();
    expect(component.verificandoDuplicada).toBe(false);
  });

  it('una respuesta tardía de otra especialidad se ignora', () => {
    component.cambiarEspecialidad('3');
    component.cambiarEspecialidad('4');
    const [primera, segunda] = consultas();
    segunda.flush({ duplicada: false });
    primera.flush(AVISO);
    expect(component.duplicada).toBeNull();
  });

  it('con aviso, enviar no llama al backend y muestra el motivo', () => {
    component.cambiarEspecialidad('3');
    consultas()[0].flush(AVISO);
    component.enviarSolicitud({ invalid: false, control: { markAllAsTouched: () => undefined } } as never);
    expect(component.mensaje).toContain('solicitud N.º 7');
    http.expectNone((r) => r.method === 'POST');
  });
});
