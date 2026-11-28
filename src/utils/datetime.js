export const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

const pad = (n) => String(n).padStart(2, '0')

export const isoOf = (date = new Date()) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

export const todayISO = () => isoOf(new Date())

export function parseISO(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(iso, n) {
  const date = parseISO(iso)
  date.setDate(date.getDate() + n)
  return isoOf(date)
}

export const monthDay = (iso) => {
  const date = parseISO(iso)
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

export const weekdayOf = (iso) => WEEKDAYS[parseISO(iso).getDay()]

export function dayLabel(iso) {
  const today = parseISO(todayISO())
  const diff = Math.round((parseISO(iso) - today) / 86400000)
  if (diff === 0) return '今天'
  if (diff === 1) return '明天'
  if (diff === 2) return '后天'
  return monthDay(iso)
}

export const whenText = (iso, time) => `${dayLabel(iso)} ${weekdayOf(iso)} ${time}`

export const toMinutes = (time) => {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

export const nowMinutes = () => {
  const d = new Date()
  return d.getHours() * 60 + d.getMinutes()
}