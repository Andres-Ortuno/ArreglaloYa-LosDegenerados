import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Ingresar } from './ingresar';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
describe('Ingresar', () => {
  let component: Ingresar;
  let fixture: ComponentFixture<Ingresar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
  imports: [Ingresar],
  providers: [
    provideRouter([]),
    provideHttpClient(),
    provideHttpClientTesting()
  ],
}).compileComponents();

    fixture = TestBed.createComponent(Ingresar);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
