<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import AppIcon from '@/components/AppIcon.vue'
import heroBanner from '@/assets/hero-banner-pets.png'
import mascot from '@/assets/mascot.png'
import { getProviders } from '@/api/catalog'
import { getPets } from '@/api/pets'
import { getBookings } from '@/api/bookings'
import { useAuthStore } from '@/stores/auth'
import { useBookingStore } from '@/stores/booking'
import { toOrder } from '@/utils/booking'
import { addDays, nowMinutes, todayISO, toMinutes } from '@/utils/datetime'
import { genderSymbol, petAge, petPhoto, providerPhoto, weightText } from '@/utils/media'

const auth = useAuthStore()
const store = useBookingStore()
const router = useRouter()

const pets = ref([])
const orders = ref([])
const provider = ref(null)
const pet = computed(() => pets.value[0] ?? null)
const recentOrders = computed(() => orders.value.slice(0, 2))
const providerAvatar = computed(() => providerPhoto(provider.value))
const providerTags = computed(() => {
  if (!provider.value) return []
  return ['实名认证', provider.value.serviceArea, ...(provider.value.certifications?.split(',') ?? [])]
    .filter(Boolean)
    .slice(0, 3)
})
const providerFacts = computed(() => {
  const p = provider.value
  if (!p) return []
  return [
    { icon: 'clock', text: `${p.experienceYears ?? 0} 年服务经验` },
    { icon: 'users', text: `累计服务 ${p.orderCount ?? 0} 单` },
    { icon: 'location', text: p.serviceArea || '服务范围待补充' },
  ]
})

const greeting = computed(() => {
  const h = new Date().getHours()
  if (h < 6) return '夜深了'
  if (h < 11) return '早上好'
  if (h < 13) return '中午好'
  if (h < 18) return '下午好'
  return '晚上好'
})

const weekday = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

const now = ref(nowMinutes())
const isToday = computed(() => store.booking.date === todayISO())
const availableSlots = computed(() =>
  store.slots.filter((t) => !(isToday.value && toMinutes(t) <= now.value)),
)
const slotList = computed(() => {
  const preferred = ['09:00', '10:00', '11:00', '14:00', '15:00', '17:00', '19:00']
  const picked = preferred.filter((t) => availableSlots.value.includes(t)).slice(0, 6)
  const list = picked.length >= 4 ? picked : availableSlots.value.slice(0, 6)
  return list.map((time) => ({
    time,
    past: isToday.value && toMinutes(time) <= now.value,
  }))
})
const todayLeft = computed(() => availableSlots.value.length)

function ensureFutureSlot() {
  if (store.booking.date !== todayISO()) return
  if (toMinutes(store.booking.time) > now.value) return
  const next = store.slots.find((t) => toMinutes(t) > now.value)
  if (next) {
    store.setBooking({ time: next })
    return
  }
  store.setBooking({ date: addDays(todayISO(), 1), time: store.slots[0] })
  ElMessage.info('今天的时段已过，已为你选择明天')
}

let timer = null
onMounted(async () => {
  ensureFutureSlot()
  timer = window.setInterval(() => {
    now.value = nowMinutes()
    ensureFutureSlot()
  }, 30000)
  try {
    const [providerPage, petPage, bookingPage] = await Promise.all([
      getProviders({ size: 6 }),
      getPets({ size: 20 }),
      getBookings({ size: 5 }),
    ])
    provider.value = providerPage.records?.[0] ?? null
    pets.value = petPage.records ?? []
    orders.value = (bookingPage.records ?? []).map((vo) => toOrder(vo, pets.value))
  } catch (err) {
    ElMessage.error(err.message || '首页数据加载失败')
  }
})
onBeforeUnmount(() => window.clearInterval(timer))

const days = computed(() => store.days.slice(0, 3))

const daysText = computed(() => {
  const d = new Date()
  return `${d.getMonth() + 1}月${d.getDate()}日 ${weekday[d.getDay()]}`
})

const selectedDayLabel = computed(
  () => days.value.find((d) => d.iso === store.booking.date)?.label ?? '',
)

function pickDay(d) {
  store.setBooking({ date: d.iso })
  ensureFutureSlot()
}

function pickSlot(item) {
  if (item.past) {
    ElMessage.info('该时段已过，已为你选择最近的可约时段')
    ensureFutureSlot()
    return
  }
  store.setBooking({ time: item.time })
  router.push('/booking')
}

function showProvider() {
  if (!provider.value) {
    ElMessage.info('暂时还没有可预约的护理师')
    return
  }
  ElMessageBox.alert(provider.value.intro || '这位护理师还没有填写介绍。', provider.value.realName || provider.value.nickname, {
    confirmButtonText: '知道了',
  }).catch(() => {})
}

const guarantees = [
  { icon: 'users', title: '专业团队', desc: '严格筛选培训', tone: 'sky' },
  { icon: 'shield', title: '健康安心', desc: '全流程消毒', tone: 'mint' },
  { icon: 'heart', title: '贴心照顾', desc: '关注每只宠物', tone: 'coral' },
  { icon: 'bell', title: '售后无忧', desc: '问题快速响应', tone: 'butter' },
]
const tip = '出门前请关好门窗，为毛孩子准备充足的粮食和水哦～'
</script>

<template>
  <div class="home fade-rise">
    <header class="greet">
      <div class="greet-text">
        <h1>{{ greeting }}，{{ auth.name || '宠主' }}</h1>
        <p v-if="pet">{{ pet.name }}今天也元气满满，看看有什么可以安排的吧 · {{ daysText }}</p>
        <p v-else>还没有宠物档案，先添加一只毛孩子吧 · {{ daysText }}</p>
      </div>
      <div class="greet-cat">
        <span class="bubble">{{ pet ? `${pet.name}在等你呀` : '喵～今天也要开心呀' }}</span>
        <img :src="pet ? petPhoto(pet) : mascot" alt="" />
      </div>
    </header>

    <div class="home-grid">
      <section class="home-main">
        <div class="hero page-card">
          <img class="hero-art" :src="heroBanner" alt="" />
          <div class="hero-shade"></div>
          <div class="hero-copy">
            <h2>陪你每一刻</h2>
            <p>让养宠生活更轻松、更安心</p>
            <router-link to="/booking" class="btn btn-hero">立即预约</router-link>
          </div>
          <span class="hero-pill">
            <span class="dot"></span>{{ todayLeft > 0 ? `今天可约 ${todayLeft} 个时段` : '今天已约满，可选明天' }}
          </span>
        </div>

        <div class="page-card booking">
          <div class="card-head">
            <span class="head-icon"><AppIcon name="calendar" :size="18" /></span>
            <h3>预约服务时间</h3>
            <router-link class="head-link" to="/booking">
              查看全部时段 <AppIcon name="arrow-right" :size="14" />
            </router-link>
          </div>
          <div class="booking-body">
            <div class="day-row">
              <button
                v-for="d in days"
                :key="d.id"
                class="day-chip"
                :class="{ 'is-active': store.booking.date === d.iso }"
                @click="pickDay(d)"
              >
                <span>{{ d.label }}</span>
                <small>{{ d.weekday }}</small>
              </button>
            </div>
            <div class="slot-row">
              <button
                v-for="s in slotList"
                :key="s.time"
                class="slot"
                :class="{ 'is-active': store.booking.time === s.time, 'is-past': s.past }"
                :disabled="s.past"
                @click="pickSlot(s)"
              >
                {{ s.time }}
              </button>
            </div>
            <div class="booking-foot">
              <span class="hint">
                当前 {{ selectedDayLabel }} {{ store.booking.time }} · 点选时段直接进入预约详情
              </span>
            </div>
          </div>
        </div>

        <div class="duo">
          <div class="page-card pet-card">
            <div class="card-head is-butter">
              <span class="head-icon"><AppIcon name="paw" :size="18" /></span>
              <h3>我的宠物</h3>
              <router-link class="head-link" to="/pets">
                查看档案 <AppIcon name="arrow-right" :size="14" />
              </router-link>
            </div>
            <div v-if="pet" class="pet-body">
              <img class="pet-avatar" :src="petPhoto(pet)" alt="" />
              <div class="pet-info">
                <div class="pet-name">
                  {{ pet.name }} <span class="pet-sex">{{ genderSymbol(pet) }}</span>
                </div>
                <div class="pet-meta">
                  {{ pet.breed || '品种待补充' }} · {{ petAge(pet) }} · {{ weightText(pet) }}
                </div>
                <div class="pet-tags">
                  <span class="mini-tag">
                    <AppIcon name="check" :size="12" />{{ pet.sterilized ? '已绝育' : '未绝育' }}
                  </span>
                  <span v-if="pet.vaccineInfo" class="mini-tag">
                    <AppIcon name="check" :size="12" />疫苗已记录
                  </span>
                </div>
                <p class="pet-note">{{ pet.remark || '暂未填写性格备注' }}</p>
              </div>
            </div>
            <div v-else class="pet-empty">
              <p>还没有宠物档案，护理师需要先了解毛孩子才能上门服务。</p>
              <router-link to="/pets" class="btn btn-primary btn-sm">添加宠物</router-link>
            </div>
          </div>

          <div class="page-card order-card">
            <div class="card-head is-mint">
              <span class="head-icon"><AppIcon name="cart" :size="18" /></span>
              <h3>我的订单</h3>
              <router-link class="head-link" to="/orders">
                全部订单 <AppIcon name="arrow-right" :size="14" />
              </router-link>
            </div>
            <ul class="order-list">
              <li v-if="!recentOrders.length" class="order-empty">
                最近还没有订单，去预约一次上门服务吧。
              </li>
              <li v-for="o in recentOrders" :key="o.id" class="order-row">
                <span class="order-ico" :class="{ 'is-done': o.statusType === 'done' }">
                  <AppIcon :name="o.serviceType === 'BOARDING' ? 'heart' : 'home'" :size="19" />
                </span>
                <div class="order-main">
                  <strong>{{ o.service }}</strong>
                  <span>{{ o.when }}</span>
                </div>
                <div class="order-right">
                  <b class="order-price">¥{{ o.priceText }}</b>
                  <span class="status" :class="o.statusType">{{ o.statusText }}</span>
                </div>
              </li>
            </ul>
          </div>
        </div>
      </section>

      <aside class="home-rail">
        <div class="page-card sitter">
          <div class="card-head is-butter">
            <span class="head-icon"><AppIcon name="home" :size="18" /></span>
            <h3>推荐护理师</h3>
            <span class="badge-live">已认证</span>
          </div>
          <template v-if="provider">
            <div class="sitter-id">
              <img :src="providerAvatar" alt="" />
              <div>
                <h4>{{ provider.realName || provider.nickname }}</h4>
                <p>{{ provider.intro || '这位护理师还没有填写介绍' }}</p>
                <div class="stars">
                  <AppIcon
                    v-for="i in 5"
                    :key="i"
                    name="star"
                    :size="14"
                    :class="{ dim: i > Math.round(provider.ratingAvg ?? 0) }"
                  />
                  <b>{{ provider.ratingAvg ?? '暂无' }}</b>
                  <small>（{{ provider.ratingCount ?? 0 }} 条评价）</small>
                </div>
              </div>
            </div>
            <div class="sitter-tags">
              <span v-for="tag in providerTags" :key="tag">{{ tag }}</span>
            </div>
            <ul class="sitter-facts">
              <li v-for="f in providerFacts" :key="f.text">
                <AppIcon :name="f.icon" :size="15" />{{ f.text }}
              </li>
            </ul>
            <div class="sitter-actions">
              <button class="btn btn-ghost btn-sm" @click="showProvider">查看详情</button>
              <router-link to="/booking" class="btn btn-primary btn-sm">立即预约</router-link>
            </div>
          </template>
          <p v-else class="sitter-empty">暂时还没有审核通过的护理师。</p>
        </div>

        <div class="page-card guarantee">
          <div class="card-head is-sky">
            <span class="head-icon"><AppIcon name="shield" :size="18" /></span>
            <h3>我们的保障</h3>
          </div>
          <div class="guarantee-grid">
            <div v-for="g in guarantees" :key="g.title" class="g-item">
              <span class="g-ico" :class="`tone-${g.tone}`">
                <AppIcon :name="g.icon" :size="19" />
              </span>
              <strong>{{ g.title }}</strong>
              <small>{{ g.desc }}</small>
            </div>
          </div>
        </div>

        <div class="tip">
          <span class="tip-ico"><AppIcon name="bell" :size="17" /></span>
          <div>
            <strong>温馨提示</strong>
            <p>{{ tip }}</p>
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.home {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.greet {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 8px 2px 2px;
}
.greet h1 {
  font-size: 34px;
  font-weight: 900;
  letter-spacing: 0.5px;
  line-height: 1.2;
}
.greet p {
  margin-top: 6px;
  font-size: 14px;
  color: var(--ink-2);
  font-weight: 600;
}

.greet-cat {
  margin-left: auto;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  flex: none;
}
.greet-cat img {
  width: 86px;
  height: 86px;
  border-radius: 50%;
  background: #fff;
  border: 3px solid var(--butter-soft);
  object-fit: cover;
  transform: rotate(-5deg);
  box-shadow: var(--shadow-card);
}
.bubble {
  margin-top: 8px;
  background: #fff;
  border: 1.5px solid var(--line);
  border-radius: 16px 16px 4px 16px;
  padding: 5px 10px;
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ink-2);
  white-space: nowrap;
  box-shadow: var(--shadow-card);
}

.home-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 356px;
  gap: 20px;
  align-items: start;
}
.home-main {
  display: grid;
  gap: 20px;
  min-width: 0;
}
.home-rail {
  display: grid;
  gap: 20px;
  align-content: start;
}

.hero {
  position: relative;
  height: 300px;
}
.hero-art {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: right bottom;
  pointer-events: none;
}
.hero-shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    90deg,
    rgba(255, 246, 233, 0.78) 0%,
    rgba(255, 246, 233, 0.42) 34%,
    rgba(255, 246, 233, 0) 58%
  );
}
.hero-copy {
  position: relative;
  z-index: 2;
  height: 100%;
  max-width: 58%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: flex-start;
  gap: 10px;
  padding: 0 40px;
  color: #33452a;
}
.hero-copy h2 {
  font-size: 42px;
  font-weight: 900;
  letter-spacing: 3px;
  line-height: 1.1;
  text-shadow: 0 2px 14px rgba(255, 250, 240, 0.7);
}
.hero-copy p {
  font-size: 15px;
  font-weight: 700;
  color: #566a4a;
}
.hero-copy .btn-hero {
  margin-top: 6px;
  background: var(--coral);
  color: #fff;
  box-shadow: 0 8px 20px rgba(238, 111, 69, 0.28);
}
.hero-copy .btn-hero:hover {
  background: var(--coral-deep);
}
.hero-pill {
  position: absolute;
  top: 16px;
  right: 18px;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.88);
  backdrop-filter: blur(6px);
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ink);
  box-shadow: 0 6px 16px rgba(30, 70, 110, 0.16);
}
.hero-pill .dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #6fbf5e;
  box-shadow: 0 0 0 3px rgba(111, 191, 94, 0.2);
}

.booking-body {
  padding: 18px 20px 20px;
}
.day-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}
.day-chip {
  padding: 12px 14px;
  border-radius: 16px;
  border: 1.5px solid var(--line);
  background: var(--surface);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-weight: 800;
  font-size: 15px;
  color: var(--ink);
  transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease,
    box-shadow 0.15s ease;
}
.day-chip small {
  font-size: 12px;
  color: var(--ink-3);
  font-weight: 700;
}
.day-chip:hover {
  border-color: var(--line-strong);
  background: var(--surface-warm);
}
.day-chip.is-active {
  border-color: var(--coral);
  background: var(--coral-soft);
  color: var(--coral-deep);
  box-shadow: inset 0 0 0 1px var(--coral);
}
.day-chip.is-active small {
  color: var(--coral-deep);
  opacity: 0.8;
}

.slot-row {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 10px;
  margin-top: 16px;
}
.slot {
  padding: 10px 0;
  border-radius: 13px;
  background: var(--butter-faint);
  border: 1.5px solid transparent;
  font-weight: 800;
  font-size: 14px;
  color: var(--ink);
  text-align: center;
  transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
}
.slot:hover {
  background: var(--butter-soft);
}
.slot.is-active {
  background: linear-gradient(180deg, var(--coral), var(--coral-deep));
  color: #fff;
  box-shadow: var(--shadow-pop);
}
.slot.is-past,
.slot.is-past:hover {
  background: var(--surface-warm);
  color: var(--ink-3);
  text-decoration: line-through;
  opacity: 0.6;
  cursor: not-allowed;
}

.booking-foot {
  margin-top: 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.booking-foot .hint {
  font-size: 12.5px;
  color: var(--ink-3);
  font-weight: 600;
}

.duo {
  display: grid;
  grid-template-columns: 1fr 1.08fr;
  gap: 20px;
  align-items: stretch;
}

.pet-body {
  display: flex;
  gap: 16px;
  padding: 18px 20px;
  align-items: center;
}
.pet-avatar {
  width: 104px;
  height: 104px;
  border-radius: 26px;
  object-fit: cover;
  border: 2px solid var(--butter-soft);
  background: var(--butter-faint);
  flex: none;
}
.pet-name {
  font-size: 21px;
  font-weight: 900;
  display: flex;
  align-items: baseline;
  gap: 6px;
}
.pet-sex {
  font-size: 14px;
  color: var(--sky);
  font-weight: 900;
}
.pet-meta {
  font-size: 13px;
  color: var(--ink-3);
  font-weight: 600;
  margin-top: 2px;
}
.pet-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.mini-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11.5px;
  font-weight: 800;
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--mint-soft);
  color: #4f7a45;
}
.pet-note {
  margin-top: 8px;
  font-size: 13px;
  color: var(--ink-2);
}
.pet-empty {
  padding: 22px 24px;
  display: grid;
  gap: 12px;
  justify-items: start;
  font-size: 13px;
  font-weight: 600;
  color: var(--ink-3);
}

.order-list {
  padding: 6px 0;
}
.order-empty,
.sitter-empty {
  padding: 16px 20px 20px;
  font-size: 13px;
  font-weight: 600;
  color: var(--ink-3);
}
.order-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 20px;
}
.order-row + .order-row {
  border-top: 1.5px dashed var(--line);
}
.order-ico {
  width: 42px;
  height: 42px;
  border-radius: 13px;
  background: var(--butter-faint);
  color: #b07b22;
  display: grid;
  place-items: center;
  flex: none;
}
.order-ico.is-done {
  background: var(--mint-soft);
  color: #4f7a45;
}
.order-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.order-main strong {
  font-size: 14px;
  font-weight: 800;
}
.order-main span {
  font-size: 12px;
  color: var(--ink-3);
  font-weight: 600;
}
.order-right {
  margin-left: auto;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
}
.order-price {
  font-size: 14px;
  font-weight: 900;
}
.status {
  font-size: 11.5px;
  font-weight: 800;
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--butter-soft);
  color: #8a5a22;
}
.status.done {
  background: var(--mint-soft);
  color: #4f7a45;
}
.status.upcoming {
  background: var(--sky-soft);
  color: #3f7396;
}
.status.serving,
.status.pending-pay,
.status.confirm {
  background: var(--coral-soft);
  color: var(--coral-deep);
}
.status.cancelled,
.status.refunded {
  background: var(--butter-faint);
  color: var(--ink-3);
}

.badge-live {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 800;
  color: #4f7a45;
}
.badge-live::before {
  content: '';
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #6fbf5e;
  box-shadow: 0 0 0 3px rgba(111, 191, 94, 0.18);
}

.sitter-id {
  display: flex;
  gap: 14px;
  padding: 18px 20px 0;
  align-items: center;
}
.sitter-id img {
  width: 84px;
  height: 84px;
  border-radius: 50%;
  object-fit: cover;
  border: 3px solid var(--butter-soft);
  background: var(--butter-faint);
  flex: none;
}
.sitter-id h4 {
  font-size: 20px;
  font-weight: 900;
}
.sitter-id p {
  font-size: 12.5px;
  color: var(--ink-3);
  font-weight: 600;
  margin-top: 1px;
}
.stars {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 3px;
  margin-top: 4px;
  color: #f0a63c;
}
.stars .dim {
  opacity: 0.3;
}
.stars b {
  font-size: 14px;
  margin-left: 3px;
  color: #e08e22;
}
.stars small {
  font-size: 11.5px;
  color: var(--ink-3);
  font-weight: 700;
  white-space: nowrap;
}

.sitter-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 12px 20px 0;
}
.sitter-tags span {
  font-size: 11.5px;
  font-weight: 800;
  color: #8a5a22;
  background: var(--butter-faint);
  padding: 4px 10px;
  border-radius: 999px;
}

.sitter-facts {
  padding: 14px 20px 0;
  display: grid;
  gap: 8px;
}
.sitter-facts li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: var(--ink-2);
  font-weight: 600;
}
.sitter-facts svg {
  color: var(--ink-3);
}

.sitter-actions {
  display: flex;
  gap: 10px;
  padding: 16px 20px 20px;
}
.sitter-actions .btn {
  flex: 1;
}

.guarantee-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px 10px;
  padding: 16px 20px 20px;
}
.g-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 5px;
}
.g-ico {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  display: grid;
  place-items: center;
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
.g-item strong {
  font-size: 13px;
  font-weight: 800;
}
.g-item small {
  font-size: 11px;
  color: var(--ink-3);
  font-weight: 600;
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

@media (max-width: 1420px) {
  .home-grid {
    grid-template-columns: minmax(0, 1fr) 330px;
  }
  .hero {
    height: 280px;
  }
  .hero-copy h2 {
    font-size: 38px;
  }
}
@media (max-width: 1180px) {
  .home-grid {
    grid-template-columns: 1fr;
  }
  .home-rail {
    grid-template-columns: 1.15fr 1fr 1fr;
    align-items: start;
  }
}
@media (max-width: 980px) {
  .home-rail {
    grid-template-columns: 1fr;
  }
  .greet h1 {
    font-size: 28px;
  }
  .greet .bubble {
    display: none;
  }
  .duo {
    grid-template-columns: 1fr;
  }
  .slot-row {
    grid-template-columns: repeat(3, 1fr);
  }
  .hero-copy {
    max-width: 78%;
    padding: 0 28px;
  }
}
</style>