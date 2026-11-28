<script setup>
import { computed, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import {
  addDays,
  dayLabel,
  monthDay,
  nowMinutes,
  parseISO,
  todayISO,
  toMinutes,
  weekdayOf,
} from '@/utils/datetime'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  date: { type: String, default: '' },
  time: { type: String, default: '' },
  boarding: { type: Boolean, default: false },
  availability: { type: Object, default: null },
})
const emit = defineEmits(['update:modelValue', 'confirm'])

const pad = (n) => String(n).padStart(2, '0')
const TIMES = []
for (let m = 8 * 60; m <= 21 * 60; m += 30) {
  TIMES.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`)
}

const dates = computed(() => {
  const base = todayISO()
  return Array.from({ length: 14 }, (_, i) => {
    const iso = addDays(base, i)
    const date = parseISO(iso)
    const md = `${date.getMonth() + 1}/${date.getDate()}`
    return {
      iso,
      offset: i,
      label: i < 3 ? dayLabel(iso) : weekdayOf(iso),
      sub: i < 3 ? `${weekdayOf(iso)} ${md}` : md,
    }
  })
})

const offsetOf = computed(() => new Map(dates.value.map((d) => [d.iso, d.offset])))

const dayMap = computed(() => {
  const map = new Map()
  for (const d of props.availability?.dates ?? []) map.set(String(d.date).slice(0, 10), d)
  return map
})

function dayBlocked(iso) {
  const info = dayMap.value.get(iso)
  return Boolean(info && !info.available)
}

function isPast(iso, time) {
  return !props.boarding && iso === todayISO() && toMinutes(time) <= nowMinutes()
}

function slotInfo(iso, time) {
  const info = dayMap.value.get(iso)
  const slot = info?.slots?.find((s) => s.time === time)
  if (slot) {
    return {
      available: slot.available,
      tag: slot.reason === 'BOOKED' ? '已约' : slot.reason === 'PAST' ? '已过' : '',
      reason: slot.reason || '',
    }
  }
  if (isPast(iso, time)) return { available: false, tag: '已过', reason: 'PAST' }
  return { available: true, tag: '', reason: '' }
}

function isBusy(iso, time) {
  if (!time) return true
  return dayBlocked(iso) || !slotInfo(iso, time).available
}

function firstAvailable(iso) {
  return TIMES.find((t) => !isBusy(iso, t)) ?? ''
}

function firstAvailableDate() {
  const found = dates.value.find((d) => !dayBlocked(d.iso) && (props.boarding || firstAvailable(d.iso)))
  return found?.iso || todayISO()
}

const draftDate = ref(todayISO())
const draftTime = ref('')

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    draftDate.value =
      props.date && offsetOf.value.has(props.date) && !dayBlocked(props.date)
        ? props.date
        : firstAvailableDate()
    draftTime.value = props.boarding
      ? '10:00'
      : isBusy(draftDate.value, props.time)
        ? firstAvailable(draftDate.value)
        : props.time
  },
)

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v),
})

const groups = computed(() => [
  { label: '上午', times: TIMES.filter((t) => t < '12:00') },
  { label: '下午', times: TIMES.filter((t) => t >= '12:00' && t < '18:00') },
  { label: '晚上', times: TIMES.filter((t) => t >= '18:00') },
])

const pickedText = computed(() => {
  if (!draftDate.value) return '请选择日期'
  const dateText = `${dayLabel(draftDate.value)} ${weekdayOf(draftDate.value)}`
  return props.boarding ? `${dateText} 入住` : draftTime.value ? `${dateText} · ${draftTime.value}` : '请选择上门时段'
})

function pickDate(iso) {
  if (dayBlocked(iso)) return
  draftDate.value = iso
  if (props.boarding) {
    draftTime.value = '10:00'
    return
  }
  if (isBusy(iso, draftTime.value)) draftTime.value = firstAvailable(iso)
}

function confirm() {
  if (props.boarding) {
    emit('confirm', { date: draftDate.value, time: draftTime.value || '10:00' })
    visible.value = false
    return
  }
  if (!draftTime.value) return
  emit('confirm', { date: draftDate.value, time: draftTime.value })
  visible.value = false
}
</script>

<template>
  <el-dialog v-model="visible" width="640px" append-to-body align-center :show-close="false">
    <template #header>
      <div class="tp-head">
        <span class="tp-ico"><AppIcon name="calendar" :size="20" /></span>
        <div>
          <h3>{{ boarding ? '选择入住日期' : '选择上门时间' }}</h3>
          <p>{{ boarding ? '未来 14 天可入住 · 按剩余床位展示' : '未来 14 天可约 · 每 30 分钟一个时段' }}</p>
        </div>
        <button class="tp-close" type="button" @click="visible = false">
          <AppIcon name="plus" :size="16" class="rotate" />
        </button>
      </div>
    </template>

    <div class="tp-body">
      <div class="tp-row">
        <span class="tp-label">{{ boarding ? '入住日期' : '上门日期' }}</span>
        <span class="tp-note">{{ monthDay(draftDate) }}</span>
      </div>
      <div class="tp-days">
        <button
          v-for="d in dates"
          :key="d.iso"
          class="tp-day"
          :class="{ 'is-on': draftDate === d.iso, 'is-off': dayBlocked(d.iso) }"
          type="button"
          :disabled="dayBlocked(d.iso)"
          :title="dayBlocked(d.iso) ? '当日已约满' : ''"
          @click="pickDate(d.iso)"
        >
          <span>{{ d.label }}</span>
          <small>{{ d.sub }}</small>
        </button>
      </div>

      <div v-if="!boarding" class="tp-row mt">
        <span class="tp-label">上门时段</span>
        <span class="tp-note">08:00–21:00</span>
      </div>
      <div v-if="!boarding" class="tp-groups">
        <div v-for="g in groups" :key="g.label" class="tp-group">
          <span class="tp-group-label">{{ g.label }}</span>
          <div class="tp-slots">
            <button
              v-for="t in g.times"
              :key="t"
              class="tp-slot"
              :class="{ 'is-on': draftTime === t }"
              type="button"
              :disabled="isBusy(draftDate, t)"
              :title="slotInfo(draftDate, t).reason === 'BOOKED' ? '该时段已被预约' : slotInfo(draftDate, t).reason === 'PAST' ? '该时段已过' : ''"
              @click="draftTime = t"
            >
              <span class="tp-time">
                <span class="tp-num">{{ t }}</span>
                <span v-if="slotInfo(draftDate, t).tag" class="tp-tag">{{ slotInfo(draftDate, t).tag }}</span>
              </span>
            </button>
          </div>
        </div>
      </div>
      <p class="tp-legend">{{ boarding ? '灰色日期为场所已满 · 费用按晚数计算' : '灰色为已约满或已过时段 · 护理师会按所选时间前后 15 分钟内到达' }}</p>
    </div>

    <template #footer>
      <div class="tp-foot">
        <span class="tp-picked">
          <AppIcon name="clock" :size="14" />
          {{ pickedText }}
        </span>
        <div class="tp-actions">
          <button class="btn btn-ghost" type="button" @click="visible = false">取消</button>
          <button class="btn btn-primary" type="button" :disabled="!boarding && !draftTime" @click="confirm">
            确定选择
          </button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<style scoped>
.tp-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}
.tp-ico {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  background: var(--butter-faint);
  color: #a97a1e;
  display: grid;
  place-items: center;
  flex: none;
}
.tp-head h3 {
  font-size: 19px;
  font-weight: 900;
}
.tp-head p {
  margin-top: 2px;
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-3);
}
.tp-close {
  margin-left: auto;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--surface-warm);
  border: 1.5px solid var(--line);
  color: var(--ink-3);
  display: grid;
  place-items: center;
  flex: none;
}
.tp-close:hover {
  color: var(--coral-deep);
}
.tp-close .rotate {
  transform: rotate(45deg);
}

:deep(.el-dialog__body) {
  max-height: 62vh;
  overflow-y: auto;
  padding-top: 4px;
}

.tp-body {
  display: grid;
  gap: 10px;
}
.tp-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}
.tp-row.mt {
  margin-top: 6px;
}
.tp-label {
  font-size: 13px;
  font-weight: 900;
  color: var(--ink);
}
.tp-note {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--ink-3);
}

.tp-days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 8px;
}
.tp-day {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 9px 4px 7px;
  border-radius: 14px;
  border: 1.5px solid var(--line);
  background: var(--surface);
  font-size: 12.5px;
  font-weight: 900;
  color: var(--ink);
  transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;
}
.tp-day small {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--ink-3);
}
.tp-day:hover {
  border-color: var(--line-strong);
  background: var(--surface-warm);
}
.tp-day:disabled,
.tp-day.is-off {
  opacity: 0.42;
  cursor: not-allowed;
  text-decoration: line-through;
}

.tp-day.is-on {
  border-color: var(--coral);
  background: var(--coral-soft);
  color: var(--coral-deep);
  box-shadow: inset 0 0 0 1px var(--coral);
}
.tp-day.is-on small {
  color: var(--coral-deep);
  opacity: 0.8;
}

.tp-groups {
  display: grid;
  gap: 10px;
}
.tp-group {
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr);
  gap: 10px;
  align-items: center;
}
.tp-group-label {
  font-size: 11.5px;
  font-weight: 800;
  color: var(--ink-3);
}
.tp-slots {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 7px;
}
.tp-slot {
  padding: 8px 0;
  border-radius: 11px;
  background: var(--butter-faint);
  border: 1.5px solid transparent;
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ink);
  text-align: center;
  transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
}
.tp-slot:hover:not(:disabled) {
  background: var(--butter-soft);
}
.tp-slot.is-on {
  background: linear-gradient(180deg, var(--coral), var(--coral-deep));
  color: #fff;
  box-shadow: var(--shadow-pop);
}
.tp-slot:disabled {
  background: #f4ecdf;
  color: #b7a795;
  cursor: not-allowed;
}
.tp-slot:disabled .tp-num {
  text-decoration: line-through;
}
.tp-time {
  display: inline-flex;
  align-items: flex-start;
  justify-content: center;
  gap: 2px;
}
.tp-tag {
  font-size: 8.5px;
  font-weight: 800;
  letter-spacing: 0;
  color: #b7a795;
  line-height: 1.2;
  margin-top: 1px;
}

.tp-legend {
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-3);
  line-height: 1.5;
  margin-top: 2px;
}

.tp-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.tp-picked {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 900;
  color: var(--coral-deep);
  background: var(--coral-soft);
  padding: 8px 14px;
  border-radius: 999px;
  white-space: nowrap;
}
.tp-actions {
  display: flex;
  gap: 10px;
}
.tp-actions .btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

@media (max-width: 720px) {
  .tp-days {
    grid-template-columns: repeat(4, 1fr);
  }
  .tp-slots {
    grid-template-columns: repeat(4, 1fr);
  }
  .tp-foot {
    flex-direction: column;
    align-items: stretch;
  }
  .tp-actions {
    justify-content: flex-end;
  }
}
</style>