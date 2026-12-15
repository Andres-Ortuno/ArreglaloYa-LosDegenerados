import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PerfilTrabajador } from './perfil-trabajador';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
describe('PerfilTrabajador', () => {
  let component: PerfilTrabajador;
  let fixture: ComponentFixture<PerfilTrabajador>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
  imports: [PerfilTrabajador],
  providers: [
    provideRouter([]),
    provideHttpClient(),
    provideHttpClientTesting()
  ],
}).compileComponents();

    fixture = TestBed.createComponent(PerfilTrabajador);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
