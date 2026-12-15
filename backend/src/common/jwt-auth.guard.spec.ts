import { UnauthorizedException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { JwtAuthGuard } from './jwt-auth.guard.js';

/** Contexto falso con los encabezados de la petición. */
function contexto(headers: Record<string, string | undefined>) {
  const request: any = { headers };
  return { request, ctx: { switchToHttp: () => ({ getRequest: () => request }) } as any };
}
const jwtQueAcepta = (payload: object) => ({ verifyAsync: async () => payload }) as any;
const jwtQueRechaza = () => ({ verifyAsync: async () => { throw new Error('vencido'); } }) as any;

describe('JwtAuthGuard (RF: rutas protegidas)', () => {
  it('sin encabezado Authorization => 401', async () => {
    const g = new JwtAuthGuard(jwtQueAcepta({ sub: '1', correo: 'a@b.c' }));
    await expect(g.canActivate(contexto({}).ctx)).rejects.toBeInstanceOf(UnauthorizedException);
  });
  it('con esquema distinto de Bearer => 401', async () => {
    const g = new JwtAuthGuard(jwtQueAcepta({ sub: '1', correo: 'a@b.c' }));
    await expect(g.canActivate(contexto({ authorization: 'Basic abc' }).ctx)).rejects.toBeInstanceOf(UnauthorizedException);
  });
  it('"Bearer" sin token => 401', async () => {
    const g = new JwtAuthGuard(jwtQueAcepta({ sub: '1', correo: 'a@b.c' }));
    await expect(g.canActivate(contexto({ authorization: 'Bearer' }).ctx)).rejects.toBeInstanceOf(UnauthorizedException);
  });
  it('token inválido o vencido => 401', async () => {
    const g = new JwtAuthGuard(jwtQueRechaza());
    await expect(g.canActivate(contexto({ authorization: 'Bearer xxx' }).ctx)).rejects.toBeInstanceOf(UnauthorizedException);
  });
  it('token con "sub" que no es número => 401', async () => {
    const g = new JwtAuthGuard(jwtQueAcepta({ sub: 'abc', correo: 'a@b.c' }));
    await expect(g.canActivate(contexto({ authorization: 'Bearer xxx' }).ctx)).rejects.toBeInstanceOf(UnauthorizedException);
  });
  it('token válido => deja pasar y guarda el usuario en la petición', async () => {
    const g = new JwtAuthGuard(jwtQueAcepta({ sub: '7', correo: 'laura@ejemplo.test' }));
    const { request, ctx } = contexto({ authorization: 'Bearer bueno' });
    await expect(g.canActivate(ctx)).resolves.toBe(true);
    expect(request.usuario).toEqual({ id: 7, correo: 'laura@ejemplo.test' });
  });
});
