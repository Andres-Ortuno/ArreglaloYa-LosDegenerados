/**
 * Calcula cuánto falta para que venza una propuesta (función pura, fácil de probar).
 * Se usa en «Mi panel» (trabajador) y en «Mis pedidos» (cliente).
 */

/** Por debajo de estas horas se avisa con color de alerta. */
export const HORAS_URGENTE = 6;

export interface TiempoRestante {
  /** true si ya pasó el plazo (o la fecha no es válida). */
  vencida: boolean;
  /** true si falta poco (menos de HORAS_URGENTE) y todavía no venció. */
  urgente: boolean;
  /** Texto listo para mostrar: «5 h 20 min», «2 d 3 h», «menos de 1 min» o «venció». */
  texto: string;
}

export function tiempoRestante(venceEn: string, ahora: number = Date.now()): TiempoRestante {
  const fin = new Date(venceEn).getTime();

  if (!Number.isFinite(fin) || fin <= ahora) {
    return { vencida: true, urgente: false, texto: 'venció' };
  }

  const minutosTotales = Math.floor((fin - ahora) / 60000);

  if (minutosTotales < 1) {
    return { vencida: false, urgente: true, texto: 'menos de 1 min' };
  }

  const dias = Math.floor(minutosTotales / 1440);
  const horas = Math.floor((minutosTotales % 1440) / 60);
  const minutos = minutosTotales % 60;

  let texto: string;
  if (dias > 0) texto = `${dias} d ${horas} h`;
  else if (horas > 0) texto = `${horas} h ${minutos} min`;
  else texto = `${minutos} min`;

  return {
    vencida: false,
    urgente: minutosTotales < HORAS_URGENTE * 60,
    texto
  };
}
