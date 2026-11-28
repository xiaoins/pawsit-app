<script setup>
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  acceptBooking,
  addRecord,
  checkinBooking,
  completeBooking,
  getBookings,
  getStats,
} from '@/api/provider'
import { providerPhoto } from '@/utils/media'
import { toProviderOrder } from '@/utils/booking'
import AppIcon from '@/components/AppIcon.vue'
import ServiceRecordDialog from '@/components/ServiceRecordDialog.vue'
import mascot from '@/assets/mascot.png'

const auth = useAuthStore()
const stats = ref(null)
const bookings = ref([])
const loading = ref(true)

const greeting = computed(() => {
  const h = new Date().getHours()
  if (h < 6) return '夜深了'
  if (h < 11) return '早上好'
  if (h < 13) return '中午好'
  if (h < 18) return '下午好'
  return '晚上好'
})

const weekday = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const dateText = computed(() => {
  const d = new Date()
  return `${d.getMonth() + 1}月${d.getDate()}日 ${weekday[d.getDay()]}`
})

const providerName = computed(() => auth.provider?.realName || auth.name)
const providerAvatar = computed(() => auth.user?.avatar || providerPhoto(auth.provider))
const auditText = computed(() => {
  const status = stats.value?.auditStatus ?? auth.provider?.auditStatus
  if (status === 'APPROVED') return '已认证'
  if (status === 'REJECTED') return '审核未通过'
  return '审核中'
})
const auditOk = computed(() => (stats.value?.auditStatus ?? auth.provider?.auditStatus) === 'APPROVED')

function todayStr() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function isTodayOrder(o) {
  if (!['ACCEPTED', 'IN_SERVICE'].includes(o.status)) return false
  const today = todayStr()
  if (o.serviceType === 'BOARDING') return o.startDate <= today && o.endDate >= today
  return o.startDate === today
}

const todayOrders = computed(() =>
  bookings.value
    .filter(isTodayOrder)
    .sort((a, b) => (a.slot || '00:00').localeCompare(b.slot || '00:00')),
)
const servingCount = computed(
  () => todayOrders.value.filter((o) => o.statusType === 'serving').length,
)
const poolOrders = computed(() => bookings.value.filter((o) => o.status === 'PENDING_ACCEPT'))
const completedOrders = computed(() =>
  bookings.value
    .filter((o) => o.status === 'COMPLETED')
    .sort((a, b) => String(b.completeTime ?? '').localeCompare(String(a.completeTime ?? ''))),
)
const dynamics = computed(() =>
  completedOrders.value.slice(0, 4).map((o) => ({
    id: o.uid,
    text: `完成 ${o.service} · ${o.pet}`,
    time: String(o.completeTime ?? '').slice(5, 16).replace('-', '/'),
  })),
)
const fmtMoney = (n) =>
  Number(n ?? 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

async function load() {
  loading.value = true
  try {
    const [statData, page] = await Promise.all([
      getStats(),
      getBookings({ size: 100 }),
    ])
    stats.value = statData
    bookings.value = (page.records ?? []).map(toProviderOrder)
  } catch (err) {
    ElMessage.error(err.message || '工作台数据加载失败')
  } finally {
    loading.value = false
  }
}

onMounted(load)

const recordOpen = ref(false)
const recordOrder = ref(null)

async function accept(order) {
  try {
    await acceptBooking(order.orderId)
    ElMessage.success(`已接下 ${order.pet} 的服务订单`)
    await load()
  } catch (err) {
    ElMessage.error(err.message || '接单失败')
  }
}

async function start(order) {
  try {
    await ElMessageBox.confirm(
      `确认已到达「${order.venue || order.address}」并开始本次服务？`,
      '上门打卡',
      { confirmButtonText: '已到达，开始服务', cancelButtonText: '再等等', type: 'info' },
    )
  } catch {
    return
  }
  try {
    await checkinBooking(order.orderId)
    ElMessage.success('打卡成功，开始服务')
    await load()
  } catch (err) {
    ElMessage.error(err.message || '打卡失败')
  }
}

function openRecord(order) {
  recordOrder.value = order
  recordOpen.value = true
}

async function onRecorded(payload) {
  const order = recordOrder.value
  if (!order) return
  try {
    await addRecord(order.orderId, payload)
    await completeBooking(order.orderId)
    ElMessage.success('服务记录已提交，订单进入待确认')
    await load()
  } catch (err) {
    ElMessage.error(err.message || '服务记录提交失败')
  }
}
</script>

<template>
  <div class="dash fade-rise">
    <header class="human-page-head">
      <div>
        <h1>{{ greeting }}，{{ providerName }}</h1>
        <p>今天有 {{ todayOrders.length }} 单安排，其中 {{ servingCount }} 单服务中 · {{ dateText }}</p>
      </div>
      <div class="head-actions">
        <span class="online-pill" :class="{ off: !auditOk }">
          <span class="dot"></span>{{ auditText }}
        </span>
        <img class="head-avatar" :src="providerAvatar" alt="" />
      </div>
    </header>

    <div class="stat-grid">
      <div class="stat-card">
        <span class="stat-ico tone-butter"><AppIcon name="calendar" :size="21" /></span>
        <div class="stat-main">
          <b>{{ todayOrders.length }}<i>单</i></b>
          <span>今日待服务</span>
          <small>{{ servingCount }} 单服务中</small>
        </div>
      </div>
      <div class="stat-card">
        <span class="stat-ico tone-sky"><AppIcon name="sparkle" :size="21" /></span>
        <div class="stat-main">
          <b>{{ poolOrders.length }}<i>单</i></b>
          <span>待接单</span>
          <small>及时接单提升曝光</small>
        </div>
      </div>
      <div class="stat-card">
        <span class="stat-ico tone-mint"><AppIcon name="star" :size="20" /></span>
        <div class="stat-main">
          <b>¥{{ fmtMoney(stats?.income) }}</b>
          <span>累计收入</span>
          <small>已完成 {{ stats?.completedOrderCount ?? 0 }} 单</small>
        </div>
      </div>
      <div class="stat-card">
        <span class="stat-ico tone-coral"><AppIcon name="heart" :size="21" /></span>
        <div class="stat-main">
          <b>{{ stats?.ratingAvg ?? '—' }}<i>分</i></b>
          <span>服务评分</span>
          <small>{{ stats?.ratingCount ?? 0 }} 条真实评价</small>
        </div>
      </div>
    </div>

    <div class="dash-grid">
      <div class="dash-main">
        <section class="page-card">
          <div class="card-head is-butter">
            <span class="head-icon"><AppIcon name="calendar" :size="18" /></span>
            <h3>今日日程</h3>
            <router-link class="head-link" to="/sitter/orders">
              全部订单 <AppIcon name="arrow-right" :size="14" />
            </router-link>
          </div>
          <ul v-if="todayOrders.length" class="sched-list">
            <li v-for="o in todayOrders" :key="o.id" class="sched-row">
              <div class="sched-time">
                <b>{{ o.slot }}</b>
                <span>今天</span>
              </div>
              <img class="sched-avatar" :src="o.avatar" alt="" />
              <div class="sched-main">
                <div class="sched-title">
                  <strong>{{ o.service }}</strong>
                  <span class="chip-status" :class="`is-${o.statusType}`">{{ o.statusText }}</span>
                </div>
                <p>{{ o.pet }} · {{ o.owner }}</p>
                <p class="sched-addr"><AppIcon name="location" :size="13" />{{ o.address }}</p>
              </div>
              <div class="sched-right">
                <b class="sched-price">¥{{ o.priceText }}</b>
                <button
                  v-if="o.statusType === 'upcoming'"
                  class="btn btn-primary btn-sm"
                  type="button"
                  @click="start(o)"
                >
                  开始服务
                </button>
                <button
                  v-else
                  class="btn btn-primary btn-sm"
                  type="button"
                  @click="openRecord(o)"
                >
                  填写记录
                </button>
              </div>
            </li>
          </ul>
          <div v-else class="sched-empty">
            <img :src="mascot" alt="" />
            <p>今天没有安排，去接一单吧</p>
          </div>
        </section>

        <section class="page-card">
          <div class="card-head is-mint">
            <span class="head-icon"><AppIcon name="clock" :size="18" /></span>
            <h3>服务动态</h3>
            <router-link class="head-link" to="/sitter/records">
              服务记录 <AppIcon name="arrow-right" :size="14" />
            </router-link>
          </div>
          <ul class="dy-list">
            <li v-for="d in dynamics" :key="d.id" class="dy-row">
              <span class="dy-dot"><AppIcon name="check" :size="13" /></span>
              <div class="dy-main">
                <p>{{ d.text }}</p>
                <span>{{ d.time }}</span>
              </div>
            </li>
            <li v-if="!dynamics.length" class="dy-empty">完成第一单后，这里会出现服务动态</li>
          </ul>
        </section>
      </div>

      <aside class="dash-rail">
        <section class="page-card">
          <div class="card-head is-sky">
            <span class="head-icon"><AppIcon name="sparkle" :size="18" /></span>
            <h3>附近接单池</h3>
            <span class="pool-count">{{ poolOrders.length }}</span>
          </div>
          <ul class="pool-list">
            <li v-for="o in poolOrders" :key="o.id" class="pool-row">
              <img :src="o.avatar" alt="" />
              <div class="pool-main">
                <strong>{{ o.pet }} · {{ o.service }}</strong>
                <span>{{ o.when }}</span>
              </div>
              <div class="pool-right">
                <b>¥{{ o.priceText }}</b>
                <button class="btn btn-primary btn-sm" type="button" @click="accept(o)">接单</button>
              </div>
            </li>
            <li v-if="!poolOrders.length" class="pool-empty">暂时没有新的待接单</li>
          </ul>
          <router-link class="pool-all" to="/sitter/orders">
            查看全部订单 <AppIcon name="arrow-right" :size="13" />
          </router-link>
        </section>

        <section class="page-card">
          <div class="card-head is-coral">
            <span class="head-icon"><AppIcon name="star" :size="18" /></span>
            <h3>本月小结</h3>
          </div>
          <div class="mini-grid">
            <div class="mini-item">
              <b>{{ stats?.completedOrderCount ?? 0 }}</b>
              <span>累计完成</span>
            </div>
            <div class="mini-item">
              <b>{{ stats?.ratingCount ?? 0 }}</b>
              <span>累计评价</span>
            </div>
            <div class="mini-item">
              <b>{{ stats?.ratingAvg ?? '—' }}</b>
              <span>服务评分</span>
            </div>
          </div>
          <div class="mini-status">
            <AppIcon name="shield" :size="13" />平台审核 · {{ auditText }}
          </div>
        </section>

        <div class="tip">
          <span class="tip-ico"><AppIcon name="bell" :size="17" /></span>
          <div>
            <strong>上门提醒</strong>
            <p>提前 10 分钟联系宠主，进门先换鞋、洗手，再和小家伙打招呼。</p>
          </div>
        </div>
      </aside>
    </div>

    <ServiceRecordDialog v-model="recordOpen" :order="recordOrder" @done="onRecorded" />
  </div>
</template>

<style scoped>
.dash {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.head-actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 14px;
}
.online-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 15px;
  border-radius: 999px;
  background: var(--mint-soft);
  color: #4f7a45;
  font-size: 12.5px;
  font-weight: 800;
  box-shadow: var(--shadow-card);
  transition: background 0.15s ease, color 0.15s ease;
}
.online-pill .dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #6fbf5e;
  box-shadow: 0 0 0 3px rgba(111, 191, 94, 0.22);
}
.online-pill.off {
  background: #f4ecdf;
  color: var(--ink-3);
}
.online-pill.off .dot {
  background: var(--ink-3);
  box-shadow: none;
}
.head-avatar {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  object-fit: cover;
  border: 3px solid var(--mint-soft);
  background: #fff;
  flex: none;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}
.stat-card {
  display: flex;
  align-items: center;
  gap: 13px;
  padding: 16px 18px;
  background: var(--surface);
  border: 1.5px solid var(--line);
  border-radius: 24px;
  box-shadow: var(--shadow-card);
}
.stat-ico {
  width: 46px;
  height: 46px;
  border-radius: 15px;
  display: grid;
  place-items: center;
  flex: none;
}
.stat-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.stat-main b {
  font-size: 25px;
  font-weight: 900;
  line-height: 1.15;
  letter-spacing: 0.3px;
}
.stat-main b i {
  font-style: normal;
  font-size: 12px;
  font-weight: 800;
  color: var(--ink-3);
  margin-left: 2px;
}
.stat-main span {
  font-size: 12px;
  font-weight: 800;
  color: var(--ink-2);
}
.stat-main small {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--ink-3);
  white-space: nowrap;
}

.dash-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 356px;
  gap: 20px;
  align-items: start;
}
.dash-main,
.dash-rail {
  display: grid;
  gap: 20px;
  min-width: 0;
  align-content: start;
}

.sched-list {
  padding: 4px 0;
}
.sched-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 20px;
}
.sched-row + .sched-row {
  border-top: 1.5px dashed var(--line);
}
.sched-time {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  width: 52px;
  flex: none;
}
.sched-time b {
  font-size: 16.5px;
  font-weight: 900;
  letter-spacing: 0.3px;
}
.sched-time span {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--ink-3);
}
.sched-avatar {
  width: 46px;
  height: 46px;
  border-radius: 14px;
  object-fit: cover;
  border: 2px solid var(--butter-soft);
  background: var(--butter-faint);
  flex: none;
}
.sched-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.sched-title {
  display: flex;
  align-items: center;
  gap: 8px;
}
.sched-title strong {
  font-size: 14.5px;
  font-weight: 900;
}
.sched-main p {
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-3);
}
.sched-addr {
  display: flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sched-addr svg {
  flex: none;
  color: var(--ink-3);
}
.sched-right {
  margin-left: auto;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
  flex: none;
}
.sched-price {
  font-size: 14px;
  font-weight: 900;
}
.sched-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 26px 0 30px;
}
.sched-empty img {
  width: 84px;
  opacity: 0.9;
}
.sched-empty p {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink-3);
}

.dy-list {
  padding: 6px 0;
}
.dy-row {
  display: flex;
  gap: 12px;
  padding: 11px 20px;
  align-items: flex-start;
}
.dy-row + .dy-row {
  border-top: 1.5px dashed var(--line);
}
.dy-dot {
  width: 30px;
  height: 30px;
  border-radius: 10px;
  background: var(--mint-soft);
  color: #4f7a45;
  display: grid;
  place-items: center;
  flex: none;
}
.dy-main {
  min-width: 0;
}
.dy-main p {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink-2);
}
.dy-main span {
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-3);
}
.dy-empty,
.pool-empty {
  padding: 18px 20px;
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-3);
}
.mini-status {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 20px 18px;
  padding: 8px 11px;
  border-radius: 11px;
  background: var(--mint-soft);
  color: #4f7a45;
  font-size: 11.5px;
  font-weight: 800;
}

.pool-count {
  margin-left: auto;
  min-width: 24px;
  height: 24px;
  padding: 0 8px;
  border-radius: 999px;
  background: var(--coral);
  color: #fff;
  font-size: 12px;
  font-weight: 900;
  display: grid;
  place-items: center;
}
.pool-list {
  padding: 4px 0;
}
.pool-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 16px;
}
.pool-row + .pool-row {
  border-top: 1.5px dashed var(--line);
}
.pool-row img {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  object-fit: cover;
  background: var(--butter-faint);
  flex: none;
}
.pool-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.pool-main strong {
  font-size: 13px;
  font-weight: 900;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pool-main span {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--ink-3);
  white-space: nowrap;
}
.pool-right {
  margin-left: auto;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  flex: none;
}
.pool-right b {
  font-size: 13.5px;
  font-weight: 900;
}
.pool-right .btn {
  padding: 5px 13px;
  font-size: 11.5px;
}
.pool-all {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 11px;
  border-top: 1.5px dashed var(--line);
  font-size: 12px;
  font-weight: 700;
  color: var(--ink-3);
}
.pool-all:hover {
  color: var(--coral-deep);
}

.mini-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  padding: 16px 20px 10px;
  gap: 6px;
}
.mini-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
}
.mini-item b {
  font-size: 21px;
  font-weight: 900;
}
.mini-item b i {
  font-style: normal;
  font-size: 9.5px;
  font-weight: 700;
  color: var(--ink-3);
  margin-left: 1px;
}
.mini-item span {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--ink-3);
}
.mini-bar {
  padding: 4px 20px 18px;
}
.mini-bar-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  font-size: 11px;
  font-weight: 700;
  color: var(--ink-3);
  margin-bottom: 6px;
}
.mini-bar-top b {
  font-size: 12px;
  font-weight: 900;
  color: var(--coral-deep);
}
.mini-track {
  height: 9px;
  border-radius: 999px;
  background: var(--butter-faint);
  overflow: hidden;
}
.mini-track span {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--butter), var(--coral));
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

:deep(.card-head.is-coral) {
  background: var(--coral-soft);
  border-bottom-color: transparent;
}
:deep(.card-head.is-coral .head-icon) {
  background: rgba(255, 255, 255, 0.85);
  color: #d2694a;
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

@media (max-width: 1420px) {
  .dash-grid {
    grid-template-columns: minmax(0, 1fr) 330px;
  }
}
@media (max-width: 1180px) {
  .dash-grid {
    grid-template-columns: 1fr;
  }
  .dash-rail {
    grid-template-columns: 1.2fr 1fr 1fr;
    align-items: start;
  }
  .stat-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
@media (max-width: 980px) {
  .dash-rail {
    grid-template-columns: 1fr;
  }
  .stat-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .head-actions .head-avatar {
    display: none;
  }
}
</style>