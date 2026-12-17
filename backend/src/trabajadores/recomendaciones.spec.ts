
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import type { DataSource } from 'typeorm';

import { TrabajadoresService } from './trabajadores.service.js';
import type { CuentasService } from '../cuentas/cuentas.service.js';
import type { CatalogosService } from '../catalogos/catalogos.service.js';

describe('Recomendaciones personalizadas', () => {

  const query = vi.fn();

  const servicio = new TrabajadoresService(
    { query } as unknown as DataSource,
    {} as CuentasService,
    {} as CatalogosService
  );

  beforeEach(() => {
    query.mockReset();
  });

  it('devuelve recomendaciones de la categoria preferida', async () => {

    query
      .mockResolvedValueOnce([{ id: 3 }])
      .mockResolvedValueOnce([
        {
          id: 1,
          nombre: 'Albañilería',
          contrataciones: '2'
        }
      ])
      .mockResolvedValueOnce([
        {
          id: 12,
          nombre: 'Trabajador de prueba',
          zona: 'Cercado',
          zonaId: 6,
          calificacionPromedio: '4.67',
          cantidadOpiniones: '3',
          historial: null,
          especialidades: ['Albañilería']
        }
      ]);

    const resultado = await servicio.recomendaciones(3);

    expect(resultado.categoria).toEqual({
      id: 1,
      nombre: 'Albañilería',
      contrataciones: 2
    });

    expect(resultado.recomendaciones).toHaveLength(1);

    expect(
      resultado.recomendaciones[0].calificacionPromedio
    ).toBe(4.67);

    expect(query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('p.cliente_id = $1'),
      [3]
    );

    expect(query).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('LIMIT 3'),
      [1, 3]
    );
  });

  it('devuelve una lista vacia si no existe historial', async () => {

    query
      .mockResolvedValueOnce([{ id: 23 }])
      .mockResolvedValueOnce([]);

    const resultado = await servicio.recomendaciones(23);

    expect(resultado).toEqual({
      categoria: null,
      recomendaciones: []
    });

    expect(query).toHaveBeenCalledTimes(2);
  });

  it('contempla una categoria sin trabajadores disponibles', async () => {

    query
      .mockResolvedValueOnce([{ id: 3 }])
      .mockResolvedValueOnce([
        {
          id: 1,
          nombre: 'Albañilería',
          contrataciones: '2'
        }
      ])
      .mockResolvedValueOnce([]);

    const resultado = await servicio.recomendaciones(3);

    expect(resultado.categoria?.id).toBe(1);
    expect(resultado.recomendaciones).toEqual([]);
  });

  it('rechaza cuentas que no tienen el rol de cliente', async () => {

    query.mockResolvedValueOnce([]);

    await expect(
      servicio.recomendaciones(99)
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(query).toHaveBeenCalledTimes(1);
  });

});
