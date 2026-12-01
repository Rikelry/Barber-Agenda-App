// @servidor — servidor Express. Não é código do MVVM do app e não está sujeito às suas regras.
export function somarMinutos(horaHHmm: string, minutos: number): string {
  const [h, m] = horaHHmm.split(':').map(Number)
  const totalMin = h * 60 + m + minutos
  const novaHora = Math.floor(totalMin / 60) % 24
  const novoMinuto = totalMin % 60
  return `${String(novaHora).padStart(2, '0')}:${String(novoMinuto).padStart(2, '0')}`
}

/**
 * Fuso da agenda. Datas ("YYYY-MM-DD") e horas ("HH:mm") da agenda são horário de parede da
 * barbearia; o servidor pode rodar em UTC (Vercel), então tudo que compara com instantes ou com
 * "agora" passa por aqui. O Brasil não tem horário de verão desde 2019: -03:00 fixo.
 */
const FUSO = /^[+-]\d{2}:\d{2}$/.test(process.env.APP_UTC_OFFSET ?? '') ? (process.env.APP_UTC_OFFSET as string) : '-03:00'
const FUSO_MIN = (FUSO.startsWith('-') ? -1 : 1) * (Number(FUSO.slice(1, 3)) * 60 + Number(FUSO.slice(4, 6)))

/** Instante ISO de uma data e hora da agenda (ex.: "2026-12-03T09:00:00-03:00"). */
export function instanteDaAgenda(date: string, hhmm: string): string {
  return `${date}T${hhmm.slice(0, 5)}:00${FUSO}`
}

/** "Agora" no relógio da barbearia: a data e os minutos desde a meia-noite. */
export function agoraNaAgenda(agora: Date = new Date()): { date: string; minutos: number } {
  const local = new Date(agora.getTime() + FUSO_MIN * 60000)
  return { date: local.toISOString().slice(0, 10), minutos: local.getUTCHours() * 60 + local.getUTCMinutes() }
}

export function dataNoPassado(date: string): boolean {
  return date < agoraNaAgenda().date
}

export function diaDaSemana(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay()
}

export function hhmmParaMinutos(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

export function minutosParaHHmm(minutos: number): string {
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}
