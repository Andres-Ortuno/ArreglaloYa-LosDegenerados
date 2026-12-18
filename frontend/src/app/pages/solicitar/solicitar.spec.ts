import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Solicitar } from './solicitar';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
describe('Solicitar', () => {
  let component: Solicitar;
  let fixture: ComponentFixture<Solicitar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
  imports: [Solicitar],
  providers: [
    provideRouter([]),
    provideHttpClient(),
    provideHttpClientTesting()
  ],
}).compileComponents();

    fixture = TestBed.createComponent(Solicitar);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('permite activar y quitar la urgencia sin seleccionarla por defecto', async () => {
    const opcion: HTMLInputElement = fixture.nativeElement.querySelector('input[name="urgente"]');
    expect(opcion.checked).toBe(false);
    opcion.click();
    await fixture.whenStable();
    expect(component.urgente).toBe(true);
    opcion.click();
    await fixture.whenStable();
    expect(component.urgente).toBe(false);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
