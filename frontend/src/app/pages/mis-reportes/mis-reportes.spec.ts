import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MisReportes } from './mis-reportes';

describe('MisReportes', () => {
  let fixture: ComponentFixture<MisReportes>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MisReportes],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(MisReportes);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('lista los reportes del cliente y sus estados', () => {
    const req = http.expectOne('/api/reportes/mios');
    expect(req.request.method).toBe('GET');
    const base = { pedidoId: 12, tipo: 'estafa', descripcion: 'Descripción', creadoEn: '2026-12-12T12:00:00Z', validadoEn: null, trabajador: 'Ana' };
    req.flush([{ ...base, id: 1, estado: 'pendiente' }, { ...base, id: 2, estado: 'valido' }, { ...base, id: 3, estado: 'rechazado' }]);
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('Pendiente de revisión');
    expect(texto).toContain('Válido');
    expect(texto).toContain('Rechazado');
    expect(texto).toContain('Ana');
    expect(fixture.componentInstance.cargando()).toBe(false);
  });

  it('muestra un mensaje si no hay reportes', () => {
    http.expectOne('/api/reportes/mios').flush([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Todavía no has enviado reportes');
  });

  it('muestra errores y permite volver a consultar', () => {
    http.expectOne('/api/reportes/mios').flush({ message: 'Falta iniciar sesión' }, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Falta iniciar sesión');
    fixture.componentInstance.cargarReportes();
    http.expectOne('/api/reportes/mios').flush([]);
    expect(fixture.componentInstance.error()).toBe('');
  });
});
