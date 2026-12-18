import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { ApiSolicitudes } from './api-solicitudes';

describe('ApiSolicitudes.verificarDuplicada', () => {
  let api: ApiSolicitudes;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    api = TestBed.inject(ApiSolicitudes);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('pide GET /api/solicitudes/duplicada con la especialidad', () => {
    api.verificarDuplicada(3).subscribe();
    const req = http.expectOne((r) => r.url === '/api/solicitudes/duplicada');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('especialidadId')).toBe('3');
    req.flush({ duplicada: false });
  });

  it('devuelve el aviso cuando ya hay una solicitud activa', () => {
    let respuesta: unknown;
    api.verificarDuplicada(3).subscribe((r) => (respuesta = r));
    http.expectOne((r) => r.url === '/api/solicitudes/duplicada').flush({
      duplicada: true,
      mensaje: 'Ya tienes la solicitud N.º 7 activa para Plomería.',
      solicitud: { id: 7, estado: 'pendiente', especialidad: 'Plomería', creadaEn: '2026-12-16T10:00:00', pedidoId: null, estadoPedido: null }
    });
    expect(respuesta).toMatchObject({ duplicada: true });
  });

  it('propaga el error del servidor (por ejemplo 400 sin especialidad)', () => {
    let status = 0;
    api.verificarDuplicada(0).subscribe({ error: (e) => (status = e.status) });
    http.expectOne((r) => r.url === '/api/solicitudes/duplicada').flush({ message: 'mal' }, { status: 400, statusText: 'Bad Request' });
    expect(status).toBe(400);
  });
});
