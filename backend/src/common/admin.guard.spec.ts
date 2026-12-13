import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { AdminGuard } from './admin.guard.js';

const ctxCon = (usuario?: { id: number; correo: string }) =>
  ({ switchToHttp: () => ({ getRequest: () => ({ usuario }) }) }) as any;

/** Base de datos falsa: devuelve las filas indicadas y recuerda qué se le preguntó. */
function bd(filas: unknown[]) {
  const llamadas: { sql: string; params: unknown[] }[] = [];
  return { llamadas, query: async (sql: string, params: unknown[]) => { llamadas.push({ sql, params }); return filas; } } as any;
}

describe('AdminGuard (solo administradores)', () => {
  it('sin usuario en la petición (no pasó por JwtAuthGuard) => 401', async () => {
    const g = new AdminGuard(bd([{ '?column?': 1 }]));
    await expect(g.canActivate(ctxCon(undefined))).rejects.toBeInstanceOf(UnauthorizedException);
  });
  it('cuenta que no es administradora => 403', async () => {
    const g = new AdminGuard(bd([]));
    await expect(g.canActivate(ctxCon({ id: 2, correo: 'laura@ejemplo.test' }))).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('cuenta administradora => deja pasar', async () => {
    const g = new AdminGuard(bd([{ '?column?': 1 }]));
    await expect(g.canActivate(ctxCon({ id: 1, correo: 'admin@arreglaloya.test' }))).resolves.toBe(true);
  });
  it('consulta la base de datos con el id de la cuenta (no confía solo en el token)', async () => {
    const db = bd([{ '?column?': 1 }]);
    await new AdminGuard(db).canActivate(ctxCon({ id: 1, correo: 'admin@arreglaloya.test' }));
    expect(db.llamadas.length).toBe(1);
    expect(db.llamadas[0].params).toEqual([1]);
    expect(db.llamadas[0].sql).toContain('administrador');
  });
  it('sin usuario no llega a consultar la base de datos', async () => {
    const db = bd([]);
    await expect(new AdminGuard(db).canActivate(ctxCon(undefined))).rejects.toBeInstanceOf(UnauthorizedException);
    expect(db.llamadas.length).toBe(0);
  });
});
