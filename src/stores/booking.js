import { defineStore } from 'pinia'
import { addDays, isoOf, nowMinutes, todayISO, toMinutes } from '@/utils/datetime'

const KEY = 'pawsit.bookingDraft.v1'

const SLOTS = []
for (let m = 8 * 60; m <= 21 * 60; m += 30) {
  SLOTS.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`)
}

const DAY_LABELS = ['今天', '明天', '后天']
const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

function buildDays() {
  return Array.from({ length: 14 }, (_, i) => {
    const iso = addDays(todayISO(), i)
    const date = new Date(`${iso}T00:00:00`)
    const label = DAY_LABELS[i] ?? `${date.getMonth() + 1}/${date.getDate()}`
    return { id: iso, iso, label, weekday: WEEKDAYS[date.getDay()] }
  })
}

function nextAvailable() {
  const next = SLOTS.find((t) => toMinutes(t) > nowMinutes())
  if (next) return { date: todayISO(), time: next }
  return { date: addDays(todayISO(), 1), time: SLOTS[0] }
}

function load() {
  const fallback = { ...nextAvailable(), serviceItemId: null, petId: null, endDate: null, visitsPerDay: 1 }
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (!saved || typeof saved !== 'object') return fallback
    const draft = { ...fallback, ...saved }
    if (!draft.date || draft.date < todayISO()) {
      Object.assign(draft, nextAvailable())
      draft.endDate = null
    } else if (draft.date === todayISO() && toMinutes(draft.time) <= nowMinutes()) {
      Object.assign(draft, nextAvailable())
      draft.endDate = null
    }
    return draft
  } catch {
    return fallback
  }
}

export const useBookingStore = defineStore('booking', {
  state: () => ({ draft: load() }),
  getters: {
    booking: (s) => s.draft,
    days: () => buildDays(),
    slots: () => SLOTS,
  },
  actions: {
    setBooking(patch) {
      this.draft = { ...this.draft, ...patch }
      localStorage.setItem(KEY, JSON.stringify(this.draft))
    },
    resetSuccess() {
      this.setBooking({ endDate: null, visitsPerDay: 1 })
    },
  },
})

export { SLOTS, buildDays, isoOf }