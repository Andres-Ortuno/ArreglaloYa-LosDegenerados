import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { PostularseDto } from './dto/postularse.dto.js';
import { RenovarPostulacionDto } from './dto/renovar-postulacion.dto.js';

async function errores<T extends object>(clase: new () => T, datos: Record<string, unknown>) {
  const dto = Object.assign(new clase(), datos);
  return (await validate(dto)).map((e) => e.property);
}
const base = { monto: 200, tipoTrabajo: 'fotos', costoVisita: 30, incluyeMateriales: false };

describe('PostularseDto: plazoHoras', () => {
  it('es opcional', async () => {
    expect(await errores(PostularseDto, base)).toEqual([]);
  });
  it('acepta los límites 1 y 168 horas', async () => {
    expect(await errores(PostularseDto, { ...base, plazoHoras: 1 })).toEqual([]);
    expect(await errores(PostularseDto, { ...base, plazoHoras: 168 })).toEqual([]);
  });
  it('rechaza 0, 169, negativos, decimales y texto', async () => {
    for (const plazoHoras of [0, 169, -5, 1.5, 'abc']) {
      expect(await errores(PostularseDto, { ...base, plazoHoras })).toEqual(['plazoHoras']);
    }
  });
});

describe('PostularseDto: datos obligatorios (RF-08)', () => {
  it('rechaza monto 0, negativo o con más de 2 decimales', async () => {
    for (const monto of [0, -10, 10.123]) {
      expect(await errores(PostularseDto, { ...base, monto })).toEqual(['monto']);
    }
  });
  it('rechaza un tipo de trabajo que no sea fotos o visita', async () => {
    expect(await errores(PostularseDto, { ...base, tipoTrabajo: 'otro' })).toEqual(['tipoTrabajo']);
  });
  it('sin los datos obligatorios no pasa', async () => {
    const lista = await errores(PostularseDto, {});
    expect(lista).toContain('monto');
    expect(lista).toContain('tipoTrabajo');
    expect(lista).toContain('costoVisita');
    expect(lista).toContain('incluyeMateriales');
  });
});

describe('RenovarPostulacionDto', () => {
  it('sin datos es válido (se renueva con el plazo y monto normales)', async () => {
    expect(await errores(RenovarPostulacionDto, {})).toEqual([]);
  });
  it('acepta plazo y monto válidos', async () => {
    expect(await errores(RenovarPostulacionDto, { plazoHoras: 72, monto: 180.5 })).toEqual([]);
  });
  it('rechaza plazos fuera de 1..168', async () => {
    for (const plazoHoras of [0, 169, 2.5]) {
      expect(await errores(RenovarPostulacionDto, { plazoHoras })).toEqual(['plazoHoras']);
    }
  });
  it('rechaza montos 0, negativos o con más de 2 decimales', async () => {
    for (const monto of [0, -1, 10.999]) {
      expect(await errores(RenovarPostulacionDto, { monto })).toEqual(['monto']);
    }
  });
});
