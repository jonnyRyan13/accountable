// Dates are shown as 7 Dec 2026 (GEN-5). The API sends them as 2026-12-07 and times as
// 2026-12-07T14:30:00, both in the computer's own time, so they are read without time zones.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

function parts(iso: string): { year: number; month: number; day: number } {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number)
  return { year, month, day }
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** Today on this computer, as 2026-12-07. */
export function todayIso(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** Now on this computer, as the value a datetime-local input takes: 2026-12-07T14:30. */
export function nowLocalInput(now: Date = new Date()): string {
  return `${todayIso(now)}T${pad(now.getHours())}:${pad(now.getMinutes())}`
}

/** 2026-12-07 becomes 7 Dec 2026. */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const { year, month, day } = parts(iso)
  return `${day} ${MONTHS[month - 1]} ${year}`
}

/** 7 Dec, or Today when it is today. For lists where the year is plain. */
export function formatDayShort(iso: string, today: string = todayIso()): string {
  if (iso.slice(0, 10) === today) return 'Today'
  const { year, month, day } = parts(iso)
  const sameYear = year === parts(today).year
  return sameYear ? `${day} ${MONTHS[month - 1]}` : `${day} ${MONTHS[month - 1]} ${year}`
}

/** 2026-12-07T14:30:00 becomes 7 Dec 2026, 14:30. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return ''
  const time = iso.slice(11, 16)
  return time ? `${formatDate(iso)}, ${time}` : formatDate(iso)
}

/** 2026-12 (or any date in that month) becomes Dec. */
export function monthLabel(iso: string): string {
  return MONTHS[parts(`${iso}-01`.slice(0, 10)).month - 1]
}

/** 2026-12 becomes December. */
export function monthName(iso: string): string {
  return MONTH_NAMES[parts(`${iso}-01`.slice(0, 10)).month - 1]
}
