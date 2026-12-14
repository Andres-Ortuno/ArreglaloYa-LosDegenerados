import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Encabezado } from './encabezado';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
describe('Encabezado', () => {
  let component: Encabezado;
  let fixture: ComponentFixture<Encabezado>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
  imports: [Encabezado],
  providers: [
    provideRouter([]),
    provideHttpClient(),
    provideHttpClientTesting()
  ],
}).compileComponents();

    fixture = TestBed.createComponent(Encabezado);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
