import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BitacoraPedido } from './bitacora-pedido';

describe('BitacoraPedido', () => {
  let fixture: ComponentFixture<BitacoraPedido>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BitacoraPedido],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(BitacoraPedido);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('consulta el pedido y muestra los cambios recibidos', () => {
    fixture.componentInstance.consultar(12);
    const req = http.expectOne('/api/admin/pedidos/12/bitacora');
    expect(req.request.method).toBe('GET');
    expect(fixture.componentInstance.cargando()).toBe(true);
    req.flush([{ id: 1, entidad: 'pedido', entidadId: 12, campo: 'estado',
      valorAnterior: 'aprobado', valorNuevo: 'en_proceso', fecha: '2026-12-12T12:00:00Z', usuario: 'Ana' }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('en_proceso');
    expect(fixture.nativeElement.textContent).toContain('Ana');
    expect(fixture.componentInstance.cargando()).toBe(false);
  });

  it('rechaza IDs inválidos sin hacer una petición', () => {
    fixture.componentInstance.consultar(-1);
    http.expectNone(() => true);
    expect(fixture.componentInstance.error()).toContain('entero y positivo');
  });

  it('distingue un historial vacío de un pedido inexistente', () => {
    fixture.componentInstance.consultar(12);
    http.expectOne('/api/admin/pedidos/12/bitacora').flush([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('no tiene cambios registrados');
    fixture.componentInstance.consultar(999);
    http.expectOne('/api/admin/pedidos/999/bitacora').flush({ message: 'El pedido no existe' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('El pedido no existe');
    expect(fixture.componentInstance.entradas()).toEqual([]);
  });

  it('cancela una consulta anterior al buscar otro pedido', () => {
    fixture.componentInstance.consultar(12);
    const anterior = http.expectOne('/api/admin/pedidos/12/bitacora');
    fixture.componentInstance.consultar(13);
    expect(anterior.cancelled).toBe(true);
    http.expectOne('/api/admin/pedidos/13/bitacora').flush([]);
    expect(fixture.componentInstance.pedidoConsultado()).toBe(13);
  });
});
