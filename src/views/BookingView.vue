<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import AppIcon from '@/components/AppIcon.vue'
import TimePickerDialog from '@/components/TimePickerDialog.vue'
import { getAvailability, getProviders, getServices, getVenues } from '@/api/catalog'
import { getPets } from '@/api/pets'
import { createBooking, payBooking, quote as fetchQuote } from '@/api/bookings'
import { useAuthStore } from '@/stores/auth'
import { useBookingStore } from '@/stores/booking'
import { composeRemark, PENDING_PAYMENT } from '@/utils/booking'
import { addDays, dayLabel, monthDay, nowMinutes, todayISO, toMinutes, weekdayOf, whenText } from '@/utils/datetime'
import { genderSymbol, petAge, petPhoto, providerPhoto, weightText } from '@/utils/media'

const router = useRouter()
const auth = useAuthStore()
const store = useBookingStore()

const services = ref([])
const providers = ref([])
const pets = ref([])
const venues = ref([])
const loading = ref(true)
const quoting = ref(false)
const quote = ref(null)
const submitting = ref(false)
const success = ref(null)
const availability = ref(null)

const timeOpen = ref(false)
const selectedDate = computed(() => store.booking.date || todayISO())
const selectedTime = computed(() => store.booking.time)

const serviceItemId = ref(store.booking.serviceItemId)
const petId = ref(store.booking.petId)
const visitsPerDay = ref(store.booking.visitsPerDay ?? 1)
const nights = ref(1)
const address = ref('')
const contactName = ref(auth.name)
const contactEmail = ref(auth.phone || auth.email)
const note = ref('')

const remindOptions = ['喂食换水', '清理猫砂', '拍照反馈', '陪玩 15 分钟']
const reminders = ref(['喂食换水', '清理猫砂', '拍照反馈'])

const service = computed(
  () => services.value.find((s) => s.id === serviceItemId.value) ?? services.value[0] ?? null,
)
const provider = computed(() => {
  if (!service.value) return null
  return providers.value.find((p) => p.userId === service.value.providerId) ?? null
})
const providerAvatar = computed(() => {
  const index = providers.value.findIndex((p) => p.userId === provider.value?.userId)
  return providerPhoto(provider.value, Math.max(index, 0))
})
const pet = computed(
  () => pets.value.find((p) => p.id === petId.value) ?? pets.value[0] ?? null,
)
const isBoarding = computed(() => service.value?.type === 'BOARDING')
const effectiveEndDate = computed(() =>
  isBoarding.value ? addDays(selectedDate.value, Math.max(1, nights.value)) : selectedDate.value,
)
const venue = computed(
  () => venues.value.find((v) => v.id === service.value?.venueId) ?? null,
)

const unitText = computed(() => (service.value?.unit === 'DAY' ? '天' : '次'))
const durationText = computed(() => {
  if (!service.value) return ''
  if (service.value.type === 'BOARDING') return '按天计费'
  return service.value.durationMinutes ? `约 ${service.value.durationMinutes} 分钟` : '按次服务'
})

const baseAmount = computed(() => Number(quote.value?.baseAmount ?? service.value?.price ?? 0))
const serviceFee = computed(() => Number(quote.value?.serviceFee ?? 0))
const total = computed(() => Number(quote.value?.totalAmount ?? baseAmount.value))
const priceText = (value) => {
  const n = Number(value ?? 0)
  return Number.isInteger(n) ? String(n) : n.toFixed(2)
}

function serviceIcon(type) {
  return type === 'BOARDING' ? 'heart' : type === 'DOG_WALK' ? 'paw' : 'home'
}
function serviceTone(type) {
  return type === 'BOARDING' ? 'coral' : type === 'DOG_WALK' ? 'sky' : 'butter'
}
function serviceTag(item) {
  if (item.type === 'BOARDING') return '家庭寄养'
  if (item.type === 'DOG_WALK') return '户外遛狗'
  return '上门照护'
}
function unitOf(item) {
  return item?.unit === 'DAY' ? '天' : '次'
}
function durationOf(item) {
  if (!item) return ''
  if (item.type === 'BOARDING') return '按天计费'
  return item.durationMinutes ? `约 ${item.durationMinutes} 分钟` : '按次服务'
}

function applyTime({ date, time }) {
  store.setBooking({ date, time })
}

function chooseService(item) {
  serviceItemId.value = item.id
  quote.value = null
  loadAvailability()
}

async function loadAvailability() {
  if (!service.value) {
    availability.value = null
    return
  }
  try {
    availability.value = await getAvailability(service.value.id, {
      startDate: todayISO(),
      endDate: addDays(todayISO(), 13),
    })
  } catch {
    availability.value = null
  }
}

function checkAvailability() {
  if (!availability.value?.dates?.length) return true
  const dayMap = new Map(availability.value.dates.map((d) => [String(d.date).slice(0, 10), d]))
  if (isBoarding.value) {
    let d = selectedDate.value
    while (d < effectiveEndDate.value) {
      const info = dayMap.get(d)
      if (info && !info.available) {
        ElMessage.warning(`${d} 寄养场所已满，请调整入住日期或时长`)
        return false
      }
      d = addDays(d, 1)
    }
    return true
  }
  const info = dayMap.get(selectedDate.value)
  const slot = info?.slots?.find((s) => s.time === selectedTime.value)
  if (slot && !slot.available) {
    ElMessage.warning('所选时段已被预约或已过，请重新选择')
    return false
  }
  return true
}

function choosePet(item) {
  petId.value = item.id
}

function toggleRemind(item) {
  reminders.value = reminders.value.includes(item)
    ? reminders.value.filter((r) => r !== item)
    : [...reminders.value, item]
}

let quoteTimer = null
async function refreshQuote() {
  if (!service.value) return
  quoting.value = true
  try {
    quote.value = await fetchQuote({
      serviceItemId: service.value.id,
      startDate: selectedDate.value,
      endDate: effectiveEndDate.value,
      visitsPerDay: isBoarding.value ? 1 : Number(visitsPerDay.value),
    })
  } catch (err) {
    ElMessage.error(err.message || '费用试算失败')
  } finally {
    quoting.value = false
  }
}

watch(
  [serviceItemId, selectedDate, effectiveEndDate, visitsPerDay],
  () => {
    if (!service.value) return
    if (!isBoarding.value && visitsPerDay.value > 5) visitsPerDay.value = 5
    window.clearTimeout(quoteTimer)
    quoteTimer = window.setTimeout(refreshQuote, 180)
  },
  { immediate: false },
)

onMounted(async () => {
  try {
    const [servicePage, providerPage, petPage, venuePage] = await Promise.all([
      getServices({ size: 50 }),
      getProviders({ size: 50 }),
      getPets({ size: 50 }),
      getVenues({ size: 50 }),
    ])
    services.value = servicePage.records ?? []
    providers.value = providerPage.records ?? []
    pets.value = petPage.records ?? []
    venues.value = venuePage.records ?? []
    if (!services.value.some((s) => s.id === serviceItemId.value)) {
      serviceItemId.value = services.value[0]?.id ?? null
    }
    if (!pets.value.some((p) => p.id === petId.value)) {
      petId.value = pets.value[0]?.id ?? null
    }
    store.setBooking({ serviceItemId: serviceItemId.value, petId: petId.value })
    refreshQuote()
    loadAvailability()
  } catch (err) {
    ElMessage.error(err.message || '预约数据加载失败')
  } finally {
    loading.value = false
  }
})

async function submit() {
  if (!service.value) {
    ElMessage.warning('暂无可预约的服务项目')
    return
  }
  if (!pet.value) {
    ElMessage.warning('请先在宠物档案中添加一只宠物')
    return
  }
  if (!isBoarding.value && selectedDate.value === todayISO() && toMinutes(selectedTime.value) <= nowMinutes()) {
    ElMessage.warning('所选时段已过，请重新选择上门时间')
    timeOpen.value = true
    return
  }
  if (!checkAvailability()) {
    timeOpen.value = true
    return
  }
  if (!isBoarding.value && (!address.value.trim() || !contactName.value.trim() || !contactEmail.value.trim())) {
    ElMessage.warning('请补全上门地址与联系方式')
    return
  }
  try {
    await ElMessageBox.confirm(
      `本次服务合计 ¥${priceText(total.value)}。课程演示为模拟支付，不会产生真实扣款。`,
      '模拟支付',
      { confirmButtonText: '确认支付', cancelButtonText: '稍后再付', type: 'info' },
    )
  } catch {
    ElMessage.info('已保留选择，可稍后再支付')
    return
  }

  submitting.value = true
  try {
    const payload = {
      serviceItemId: service.value.id,
      petId: pet.value.id,
      startDate: selectedDate.value,
      endDate: effectiveEndDate.value,
      visitsPerDay: isBoarding.value ? 1 : Number(visitsPerDay.value),
      timeSlot: selectedTime.value,
      remark: composeRemark({
        address: isBoarding.value ? '' : address.value,
        contact: isBoarding.value ? '' : contactName.value,
        email: isBoarding.value ? '' : contactEmail.value,
        reminders: reminders.value,
        note: note.value,
      }),
    }
    let order = await createBooking(payload)
    if (order.status === PENDING_PAYMENT) {
      try {
        order = await payBooking(order.id, 'MOCK')
      } catch (payErr) {
        ElMessage.warning(`订单已创建，支付未完成：${payErr.message}`)
      }
    }
    success.value = order
    store.setBooking({ serviceItemId: service.value.id, petId: pet.value.id })
    loadAvailability()
    ElMessage.success('预约成功，护理师会提前与你确认')
  } catch (err) {
    ElMessage.error(err.message || '预约提交失败')
  } finally {
    submitting.value = false
  }
}

function resetSuccess() {
  success.value = null
  note.value = ''
  refreshQuote()
}

const successWhen = computed(() => {
  if (!success.value) return ''
  if (success.value.serviceType === 'BOARDING') {
    return `${monthDay(success.value.startDate)} - ${monthDay(success.value.endDate)} · ${success.value.days} 天`
  }
  return whenText(success.value.startDate, success.value.timeSlot || '')
})
</script>

<template>
  <div class="booking-page fade-rise">
    <header class="page-head">
      <div>
        <h1>预约上门服务</h1>
        <p>挑选服务、时间和护理师，剩下的交给我们</p>
      </div>
      <span class="head-badge">
        <AppIcon name="shield" :size="16" /> 全程消毒 · 服务险保障
      </span>
    </header>

    <div class="booking-grid">
      <div class="booking-main">
        <section class="page-card">
          <div class="card-head is-butter">
            <span class="step-no">01</span>
            <h3>选择服务</h3>
            <span class="head-note">{{ pets.length ? `已添加 ${pets.length} 只宠物` : '请先添加宠物档案' }}</span>
          </div>
          <div v-if="services.length" class="svc-grid">
            <button
              v-for="s in services"
              :key="s.id"
              class="svc-card"
              :class="{ 'is-active': serviceItemId === s.id }"
              @click="chooseService(s)"
            >
              <span class="svc-ico" :class="`tone-${serviceTone(s.type)}`">
                <AppIcon :name="serviceIcon(s.type)" :size="21" />
              </span>
              <span class="svc-name">{{ s.name }}</span>
              <span class="svc-desc">{{ s.description }}</span>
              <span class="svc-foot">
                <small>{{ durationOf(s) }}</small>
                <b>¥{{ priceText(s.price) }}<i>/{{ unitOf(s) }}</i></b>
              </span>
              <span v-if="serviceItemId === s.id" class="svc-check">
                <AppIcon name="check" :size="12" />
              </span>
              <span class="svc-tag">{{ serviceTag(s) }}</span>
            </button>
          </div>
          <p v-else-if="!loading" class="head-note">暂时没有可预约的服务项目</p>
        </section>

        <section class="page-card">
          <div class="card-head is-sky">
            <span class="step-no">02</span>
            <h3>服务对象与时间</h3>
            <router-link class="head-link" to="/pets">
              管理宠物 <AppIcon name="arrow-right" :size="14" />
            </router-link>
          </div>
          <div class="sec-body">
            <div class="field-label">服务对象</div>
            <div v-if="pets.length" class="pet-options">
              <button
                v-for="p in pets"
                :key="p.id"
                class="pet-option"
                :class="{ 'is-active': pet && pet.id === p.id }"
                type="button"
                @click="choosePet(p)"
              >
                <img :src="petPhoto(p)" alt="" />
                <span class="po-main">
                  <strong>{{ p.name }} <i>{{ genderSymbol(p) }}</i></strong>
                  <small>{{ p.breed || '品种待补充' }} · {{ petAge(p) }} · {{ weightText(p) }}</small>
                </span>
                <span v-if="pet && pet.id === p.id" class="po-check">
                  <AppIcon name="check" :size="12" />
                </span>
              </button>
            </div>
            <p v-else class="inline-empty">
              还没有宠物档案，先 <router-link to="/pets">添加一只</router-link> 再预约吧
            </p>

            <div class="divide"></div>

            <div class="field-label">{{ isBoarding ? '入住时间' : '上门时间' }}</div>
            <button class="time-trigger" type="button" @click="timeOpen = true">
              <span class="tt-ico"><AppIcon name="calendar" :size="21" /></span>
              <span class="tt-main">
                <strong>{{ dayLabel(selectedDate) }} {{ weekdayOf(selectedDate) }} · {{ selectedTime }}</strong>
                <small>可预约未来 14 天 · 08:00–21:00 每 30 分钟一个时段</small>
              </span>
              <span class="tt-link">选择时间 <AppIcon name="arrow-right" :size="14" /></span>
            </button>

            <div class="divide"></div>
            <template v-if="isBoarding">
              <div class="field-label">寄养时长</div>
              <div class="night-row">
                <button
                  v-for="n in [1, 2, 3, 5, 7]"
                  :key="n"
                  type="button"
                  class="night-chip"
                  :class="{ 'is-active': nights === n }"
                  @click="nights = n"
                >
                  {{ n }} 晚
                </button>
              </div>
              <p class="quote-note">
                离店日期 {{ monthDay(effectiveEndDate) }} · 共 {{ quote?.days ?? nights }} 天
              </p>
            </template>
            <template v-else>
              <div class="field-label">每日上门次数</div>
              <div class="night-row">
                <button
                  v-for="n in [1, 2, 3]"
                  :key="n"
                  type="button"
                  class="night-chip"
                  :class="{ 'is-active': visitsPerDay === n }"
                  @click="visitsPerDay = n"
                >
                  每天 {{ n }} 次
                </button>
              </div>
            </template>

            <div class="divide"></div>

            <div class="field-label">服务护理师</div>
            <div v-if="provider" class="sitter-row">
              <div class="sitter-chip is-active">
                <img :src="providerAvatar" alt="" />
                <span class="sitter-chip-main">
                  <strong>{{ provider.realName || provider.nickname }}</strong>
                  <small>
                    ★ {{ provider.ratingAvg ?? '暂无' }} · {{ provider.experienceYears ?? 0 }} 年经验 ·
                    {{ provider.serviceArea }}
                  </small>
                </span>
              </div>
            </div>
            <p v-else class="inline-empty">平台会在接单后为你匹配护理师</p>
          </div>
        </section>

        <section class="page-card">
          <div class="card-head is-mint">
            <span class="step-no">03</span>
            <h3>{{ isBoarding ? '寄养信息' : '上门信息' }}</h3>
            <span class="head-note">信息仅护理师可见</span>
          </div>
          <div class="sec-body form-body">
            <div v-if="isBoarding" class="boarding-place">
              <span class="field-label">寄养场所</span>
              <strong>{{ venue?.name || '以护理师确认的场所为准' }}</strong>
              <p>{{ venue?.address || provider?.serviceArea || '地址将在接单后确认' }}</p>
              <small v-if="venue?.facilities">{{ venue.facilities.split(',').join(' · ') }}</small>
            </div>
            <template v-else>
              <label class="field">
                <span class="field-label">详细地址</span>
                <el-input v-model="address" placeholder="小区、楼栋、单元、门牌号" />
              </label>
              <div class="field-row">
                <label class="field">
                  <span class="field-label">联系人</span>
                  <el-input v-model="contactName" placeholder="联系人" />
                </label>
                <label class="field">
                  <span class="field-label">联系手机号 / 邮箱</span>
                  <el-input v-model="contactEmail" placeholder="用于护理师联系" />
                </label>
              </div>
            </template>
            <div class="field">
              <span class="field-label">服务内容</span>
              <div class="remind-row">
                <button
                  v-for="r in remindOptions"
                  :key="r"
                  class="remind"
                  :class="{ 'is-on': reminders.includes(r) }"
                  @click="toggleRemind(r)"
                >
                  <span class="remind-dot"><AppIcon name="check" :size="10" /></span>
                  {{ r }}
                </button>
              </div>
            </div>
            <label class="field">
              <span class="field-label">备注</span>
              <el-input
                v-model="note"
                type="textarea"
                :rows="3"
                resize="none"
                placeholder="例如：小橘怕生，开门请轻一些；猫粮在阳台第二格。"
              />
            </label>
          </div>
        </section>
      </div>

      <aside class="booking-rail">
        <div class="page-card summary">
          <div class="card-head is-butter">
            <span class="head-icon"><AppIcon name="cart" :size="18" /></span>
            <h3>{{ success ? '预约结果' : '费用明细' }}</h3>
          </div>

          <template v-if="!success">
            <div class="sum-body">
              <div class="sum-row">
                <span>{{ service?.name || '请选择服务' }}</span>
                <b>¥{{ priceText(baseAmount) }}</b>
              </div>
              <div class="sum-row">
                <span>平台服务费</span>
                <b>¥{{ priceText(serviceFee) }}</b>
              </div>
              <div class="sum-total">
                <span>合计{{ quoting ? '（试算中…）' : '' }}</span>
                <b>¥{{ priceText(total) }}</b>
              </div>
              <p class="sum-tip">
                <AppIcon name="shield" :size="13" />
                {{ quote?.description || '费用由服务项目与平台服务费组成' }}
              </p>

              <div class="sum-info">
                <div>
                  <span>{{ isBoarding ? '寄养时间' : '服务时间' }}</span>
                  <strong v-if="isBoarding">
                    {{ monthDay(selectedDate) }} - {{ monthDay(effectiveEndDate) }} · {{ nights }} 晚
                  </strong>
                  <strong v-else>
                    {{ dayLabel(selectedDate) }} {{ weekdayOf(selectedDate) }} · {{ selectedTime }}
                  </strong>
                </div>
                <div>
                  <span>服务护理师</span>
                  <strong>{{ provider?.realName || provider?.nickname || '待匹配' }}</strong>
                </div>
                <div>
                  <span>{{ isBoarding ? '寄养场所' : '上门地址' }}</span>
                  <strong class="addr">
                    {{ isBoarding ? venue?.address || '接单后确认' : address || '待填写' }}
                  </strong>
                </div>
              </div>

              <button
                class="btn btn-primary book-btn"
                :disabled="submitting || quoting || !service || !pet"
                @click="submit"
              >
                {{ submitting ? '提交中…' : `提交预约 · ¥${priceText(total)}` }}
              </button>
              <p class="cancel-note">服务开始前 4 小时可免费取消</p>
            </div>
          </template>

          <div v-else class="sum-body is-success">
            <span class="success-badge"><AppIcon name="check" :size="26" /></span>
            <h4>预约提交成功</h4>
            <p class="success-no">订单号 {{ success.orderNo }}</p>
            <div class="success-info">
              <span>{{ success.serviceName }}</span>
              <span>{{ successWhen }}</span>
              <b>¥{{ priceText(success.totalAmount) }}</b>
            </div>
            <p class="success-tip">
              {{ success.statusText }} · 护理师 {{ success.providerName || '待分配' }} 会提前与你确认。
            </p>
            <button class="btn btn-ghost" @click="resetSuccess">再约一单</button>
            <button class="btn btn-primary" @click="router.push('/orders')">查看订单</button>
          </div>
        </div>

        <div class="tip">
          <span class="tip-ico"><AppIcon name="bell" :size="17" /></span>
          <div>
            <strong>预约小贴士</strong>
            <p>护理师接单后会电话确认时间；寄养请携带疫苗记录与常用粮食。</p>
          </div>
        </div>
      </aside>
    </div>

    <TimePickerDialog
      v-model="timeOpen"
      :date="selectedDate"
      :time="selectedTime"
      :boarding="isBoarding"
      :availability="availability"
      @confirm="applyTime"
    />
  </div>
</template>

<style scoped>
.booking-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.page-head {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 8px 2px 2px;
}
.page-head h1 {
  font-size: 32px;
  font-weight: 900;
  letter-spacing: 0.5px;
  line-height: 1.2;
}
.page-head p {
  margin-top: 6px;
  font-size: 14px;
  color: var(--ink-2);
  font-weight: 600;
}
.head-badge {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 14px;
  border-radius: 999px;
  background: var(--surface);
  border: 1.5px solid var(--line);
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ink-2);
  box-shadow: var(--shadow-card);
  white-space: nowrap;
}
.head-badge svg {
  color: var(--coral-deep);
}

.booking-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 366px;
  gap: 20px;
  align-items: start;
}
.booking-main {
  display: grid;
  gap: 20px;
  min-width: 0;
}

.step-no {
  width: 28px;
  height: 22px;
  border-radius: 8px;
  background: var(--coral-soft);
  color: var(--coral-deep);
  display: grid;
  place-items: center;
  font-size: 11.5px;
  font-weight: 900;
  letter-spacing: 0.5px;
  flex: none;
}
.head-note {
  margin-left: auto;
  font-size: 12px;
  font-weight: 700;
  color: var(--ink-3);
}

.svc-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  padding: 18px 20px 20px;
}
.svc-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;
  padding: 14px 16px 12px;
  border-radius: 20px;
  border: 1.5px solid var(--line);
  background: var(--surface-warm);
  text-align: left;
  transition: border-color 0.15s ease, background 0.15s ease, transform 0.15s ease,
    box-shadow 0.15s ease;
}
.svc-card:hover {
  border-color: var(--line-strong);
  transform: translateY(-1px);
}
.svc-card.is-active {
  border-color: var(--coral);
  background: #fff8f4;
  box-shadow: inset 0 0 0 1px var(--coral);
}
.svc-ico {
  width: 40px;
  height: 40px;
  border-radius: 13px;
  display: grid;
  place-items: center;
  margin-bottom: 2px;
}
.svc-name {
  font-size: 15px;
  font-weight: 900;
}
.svc-desc {
  font-size: 12px;
  color: var(--ink-3);
  font-weight: 600;
  line-height: 1.45;
}
.svc-foot {
  width: 100%;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-top: 4px;
}
.svc-foot small {
  font-size: 11px;
  color: var(--ink-3);
  font-weight: 700;
}
.svc-foot b {
  font-size: 16px;
  font-weight: 900;
  color: var(--ink);
}
.svc-foot i {
  font-style: normal;
  font-size: 11px;
  color: var(--ink-3);
  font-weight: 700;
}
.svc-check {
  position: absolute;
  top: 12px;
  right: 12px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--coral);
  color: #fff;
  display: grid;
  place-items: center;
  box-shadow: 0 4px 10px rgba(238, 111, 69, 0.35);
}
.svc-tag {
  position: absolute;
  top: 46px;
  right: 14px;
  font-size: 10px;
  font-weight: 800;
  color: #8a5a22;
  background: var(--butter-soft);
  padding: 2px 8px;
  border-radius: 999px;
}

.sec-body {
  padding: 18px 20px 20px;
}
.pet-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 14px;
  border-radius: 18px;
  background: var(--surface-warm);
  border: 1.5px solid var(--line);
}
.pet-avatar {
  width: 72px;
  height: 72px;
  border-radius: 20px;
  object-fit: cover;
  border: 2px solid var(--butter-soft);
  background: var(--butter-faint);
  flex: none;
}
.pet-block strong {
  font-size: 17px;
  font-weight: 900;
  display: flex;
  align-items: baseline;
  gap: 5px;
}
.pet-block strong i {
  font-style: normal;
  font-size: 13px;
  color: var(--sky);
}
.pet-block > span {
  display: block;
  font-size: 12.5px;
  color: var(--ink-3);
  font-weight: 700;
  margin-top: 1px;
}
.pet-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}
.pet-tags span {
  font-size: 11px;
  font-weight: 800;
  color: #4f7a45;
  background: var(--mint-soft);
  padding: 2px 8px;
  border-radius: 999px;
}
.pet-ok {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  font-weight: 800;
  color: var(--coral-deep);
  background: var(--coral-soft);
  padding: 5px 10px;
  border-radius: 999px;
  flex: none;
}

.pet-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.pet-option {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 16px;
  border: 1.5px solid var(--line);
  background: var(--surface-warm);
  text-align: left;
  transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
}
.pet-option.is-active {
  border-color: var(--coral);
  background: #fff8f4;
  box-shadow: inset 0 0 0 1px var(--coral);
}
.pet-option img {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  object-fit: cover;
  background: var(--butter-faint);
  border: 2px solid var(--butter-soft);
  flex: none;
}
.po-main {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.po-main strong {
  font-size: 14px;
  font-weight: 900;
}
.po-main strong i {
  font-style: normal;
  color: var(--sky);
  font-size: 12px;
}
.po-main small {
  font-size: 11px;
  font-weight: 700;
  color: var(--ink-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.po-check {
  margin-left: auto;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--coral);
  color: #fff;
  display: grid;
  place-items: center;
  flex: none;
}

.night-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.night-chip {
  padding: 8px 14px;
  border-radius: 12px;
  border: 1.5px solid var(--line);
  background: var(--surface-warm);
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ink-2);
  transition: border-color 0.15s ease, background 0.15s ease;
}
.night-chip.is-active {
  border-color: var(--coral);
  background: var(--coral-soft);
  color: var(--coral-deep);
}
.quote-note {
  margin-top: 8px;
  font-size: 12px;
  font-weight: 700;
  color: var(--ink-3);
}
.inline-empty {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink-3);
  padding: 6px 0;
}
.inline-empty a {
  font-weight: 900;
  color: var(--coral-deep);
}

.boarding-place {
  padding: 14px 16px;
  border-radius: 16px;
  background: var(--surface-warm);
  border: 1.5px solid var(--line);
}
.boarding-place strong {
  display: block;
  font-size: 15px;
  font-weight: 900;
}
.boarding-place p {
  margin-top: 3px;
  font-size: 13px;
  font-weight: 600;
  color: var(--ink-2);
}
.boarding-place small {
  display: block;
  margin-top: 6px;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--ink-3);
}

.divide {
  border-top: 1.5px dashed var(--line);
  margin: 16px 0;
}

.field-label {
  display: block;
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ink-3);
  letter-spacing: 0.3px;
  margin-bottom: 8px;
}
.time-trigger {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 13px 16px;
  border-radius: 18px;
  border: 1.5px solid var(--line);
  background: var(--surface-warm);
  text-align: left;
  transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
}
.time-trigger:hover {
  border-color: var(--coral);
  background: #fff8f4;
  box-shadow: inset 0 0 0 1px var(--coral);
}
.tt-ico {
  width: 46px;
  height: 46px;
  border-radius: 14px;
  background: var(--butter-soft);
  color: #a97a1e;
  display: grid;
  place-items: center;
  flex: none;
}
.tt-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.tt-main strong {
  font-size: 16px;
  font-weight: 900;
  color: var(--ink);
}
.tt-main small {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--ink-3);
}
.tt-link {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 7px 12px;
  border-radius: 999px;
  background: var(--coral-soft);
  color: var(--coral-deep);
  font-size: 12px;
  font-weight: 800;
  flex: none;
}

.sitter-row {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
}
.sitter-chip {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 16px;
  border: 1.5px solid var(--line);
  background: var(--surface-warm);
  text-align: left;
  transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
}
.sitter-chip:hover {
  border-color: var(--line-strong);
}
.sitter-chip.is-active {
  border-color: var(--coral);
  background: #fff8f4;
  box-shadow: inset 0 0 0 1px var(--coral);
}
.sitter-chip img {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  object-fit: cover;
  background: var(--butter-faint);
  border: 2px solid var(--butter-soft);
  flex: none;
}
.sitter-chip-main {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.sitter-chip-main strong {
  font-size: 14px;
  font-weight: 900;
}
.sitter-chip-main small {
  font-size: 11px;
  font-weight: 700;
  color: var(--ink-3);
  white-space: nowrap;
}
.sitter-check {
  margin-left: auto;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--coral);
  color: #fff;
  display: grid;
  place-items: center;
  flex: none;
}

.form-body {
  display: grid;
  gap: 14px;
}
.field {
  display: flex;
  flex-direction: column;
}
.field-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
:deep(.el-input__wrapper),
:deep(.el-textarea__inner) {
  background: var(--surface-warm);
  box-shadow: 0 0 0 1.5px var(--line) inset;
  border-radius: 14px;
  padding: 4px 14px;
  font-family: var(--font-sans);
}
:deep(.el-input__wrapper.is-focus),
:deep(.el-textarea__inner:focus) {
  box-shadow: 0 0 0 1.5px var(--coral) inset;
}
:deep(.el-input__inner) {
  font-weight: 600;
}
:deep(.el-textarea__inner) {
  padding: 10px 14px;
  line-height: 1.6;
}

.remind-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.remind {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 13px;
  border-radius: 999px;
  border: 1.5px solid var(--line);
  background: var(--surface);
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ink-2);
  transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;
}
.remind:hover {
  border-color: var(--line-strong);
}
.remind-dot {
  width: 15px;
  height: 15px;
  border-radius: 50%;
  border: 1.5px solid var(--line-strong);
  display: grid;
  place-items: center;
  color: transparent;
  flex: none;
  transition: background 0.15s ease, border-color 0.15s ease;
}
.remind.is-on {
  border-color: var(--coral);
  background: var(--coral-soft);
  color: var(--coral-deep);
}
.remind.is-on .remind-dot {
  background: var(--coral);
  border-color: var(--coral);
  color: #fff;
}

.booking-rail {
  display: grid;
  gap: 20px;
  align-content: start;
  position: sticky;
  top: 20px;
}
.sum-body {
  padding: 16px 20px 20px;
}
.sum-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--ink-2);
  padding: 3px 0;
}
.sum-row b {
  font-size: 14px;
  font-weight: 800;
  color: var(--ink);
}
.sum-total {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-top: 10px;
  padding-top: 12px;
  border-top: 1.5px dashed var(--line-strong);
  font-size: 14px;
  font-weight: 900;
}
.sum-total b {
  font-size: 27px;
  font-weight: 900;
  color: var(--coral-deep);
}
.sum-tip {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 5px;
  font-size: 11.5px;
  font-weight: 700;
  color: #4f7a45;
}
.sum-info {
  margin-top: 14px;
  padding: 12px 14px;
  border-radius: 16px;
  background: var(--surface-warm);
  border: 1.5px dashed var(--line-strong);
  display: grid;
  gap: 8px;
}
.sum-info div {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.sum-info span {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--ink-3);
  flex: none;
}
.sum-info strong {
  font-size: 12px;
  font-weight: 800;
  color: var(--ink);
  text-align: right;
  line-height: 1.45;
}
.sum-info .addr {
  max-width: 62%;
}
.book-btn {
  width: 100%;
  margin-top: 14px;
  padding: 12px 0;
  font-size: 15px;
}
.book-btn:disabled {
  opacity: 0.6;
  cursor: wait;
}
.cancel-note {
  margin-top: 8px;
  text-align: center;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}

.sum-body.is-success {
  display: flex;
  flex-direction: column;
  gap: 8px;
  text-align: center;
  padding: 24px 20px 22px;
}
.success-badge {
  width: 54px;
  height: 54px;
  margin: 0 auto;
  border-radius: 50%;
  background: var(--mint-soft);
  color: #4f7a45;
  display: grid;
  place-items: center;
  box-shadow: 0 8px 20px rgba(79, 122, 69, 0.18);
}
.is-success h4 {
  font-size: 18px;
  font-weight: 900;
  margin-top: 2px;
}
.success-no {
  font-size: 12px;
  font-weight: 700;
  color: var(--ink-3);
}
.success-info {
  margin-top: 6px;
  padding: 11px 14px;
  border-radius: 14px;
  background: var(--surface-warm);
  border: 1.5px dashed var(--line-strong);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink-2);
}
.success-info b {
  font-size: 15px;
  font-weight: 900;
  color: var(--ink);
}
.success-tip {
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-2);
  line-height: 1.5;
  margin-top: 2px;
}
.is-success .btn {
  width: 100%;
  margin-top: 2px;
}

.tip {
  display: flex;
  gap: 12px;
  background: var(--butter-faint);
  border: 1.5px dashed var(--line-strong);
  border-radius: 22px;
  padding: 14px 16px;
  align-items: flex-start;
}
.tip-ico {
  width: 34px;
  height: 34px;
  border-radius: 11px;
  background: #fff;
  display: grid;
  place-items: center;
  color: #c48a23;
  flex: none;
}
.tip strong {
  font-size: 13px;
  font-weight: 900;
  display: block;
  margin-bottom: 2px;
  color: #7a5a24;
}
.tip p {
  font-size: 12.5px;
  font-weight: 600;
  color: #8a6a33;
  line-height: 1.5;
}

.tone-sky {
  background: var(--sky-faint);
  color: #4e87b0;
}
.tone-mint {
  background: var(--mint-soft);
  color: #4f7a45;
}
.tone-coral {
  background: var(--coral-soft);
  color: #d2694a;
}
.tone-butter {
  background: var(--butter-faint);
  color: #a97a1e;
}

@media (max-width: 1320px) {
  .booking-grid {
    grid-template-columns: minmax(0, 1fr) 336px;
  }
}
@media (max-width: 1180px) {
  .booking-grid {
    grid-template-columns: 1fr;
  }
  .booking-rail {
    position: static;
    grid-template-columns: 1fr 1fr;
    align-items: start;
  }
}
@media (max-width: 980px) {
  .booking-rail {
    grid-template-columns: 1fr;
  }
  .page-head {
    flex-wrap: wrap;
  }
  .page-head h1 {
    font-size: 27px;
  }
  .head-badge {
    margin-left: 0;
  }
  .svc-grid {
    grid-template-columns: 1fr;
  }
  .field-row,
  .sitter-row {
    grid-template-columns: 1fr;
  }
}
</style>