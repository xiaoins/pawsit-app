<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  acceptBooking,
  addRecord,
  checkinBooking,
  completeBooking,
  getBookings,
  getRecords,
  getStats,
  rejectBooking,
} from '@/api/provider'
import { toFeedingRecord, toProviderOrder } from '@/utils/booking'
import AppIcon from '@/components/AppIcon.vue'
import ServiceRecordDialog from '@/components/ServiceRecordDialog.vue'
import mascot from '@/assets/mascot.png'

const router = useRouter()

const tab = ref('all')
const search = ref('')
const serviceFilter = ref('all')
const bookings = ref([])
const stats = ref(null)
const loading = ref(true)
const busy = ref(false)

const priority = { serving: 0, upcoming: 1, pending: 2, confirm: 3, done: 4 }
const allOrders = computed(() =>
  [...bookings.value].sort((a, b) => (priority[a.statusType] ?? 5) - (priority[b.statusType] ?? 5)),
)

const serviceOptions = computed(() => [
  'all',
  ...new Set(bookings.value.map((o) => o.service)),
])

const counts = computed(() => ({
  pending: bookings.value.filter((o) => o.status === 'PENDING_ACCEPT').length,
  upcoming: bookings.value.filter((o) => o.status === 'ACCEPTED').length,
  serving: bookings.value.filter((o) => o.status === 'IN_SERVICE').length,
  done: bookings.value.filter((o) => o.status === 'COMPLETED').length,
}))

const tabs = computed(() => [
  { key: 'all', label: '全部', count: bookings.value.length },
  { key: 'pending', label: '待接单', count: counts.value.pending },
  { key: 'upcoming', label: '待上门', count: counts.value.upcoming },
  { key: 'serving', label: '服务中', count: counts.value.serving },
  { key: 'done', label: '已完成', count: counts.value.done },
])

const statusFilter = {
  pending: 'PENDING_ACCEPT',
  upcoming: 'ACCEPTED',
  serving: 'IN_SERVICE',
  done: 'COMPLETED',
}

const filtered = computed(() => {
  let list
  if (tab.value === 'all') list = allOrders.value
  else list = bookings.value.filter((o) => o.status === statusFilter[tab.value])

  if (serviceFilter.value !== 'all') {
    list = list.filter((o) => o.service === serviceFilter.value)
  }
  const q = search.value.trim()
  if (q) {
    list = list.filter((o) =>
      [o.pet, o.owner, o.id, o.address, o.service, o.contact].join(' ').includes(q),
    )
  }
  return list
})

async function load() {
  loading.value = true
  try {
    const [statData, page] = await Promise.all([getStats(), getBookings({ size: 100 })])
    stats.value = statData
    bookings.value = (page.records ?? []).map(toProviderOrder)
  } catch (err) {
    ElMessage.error(err.message || '订单加载失败')
  } finally {
    loading.value = false
  }
}

onMounted(load)

const recordOpen = ref(false)
const recordOrder = ref(null)
const detailOpen = ref(false)
const detailOrder = ref(null)
const detailRecords = ref([])
const detailPhotos = computed(() => detailRecords.value.flatMap((r) => r.photos ?? []))

async function openDetail(order) {
  detailOrder.value = order
  detailRecords.value = []
  detailOpen.value = true
  try {
    const records = await getRecords(order.orderId)
    detailRecords.value = (records ?? []).map(toFeedingRecord)
  } catch {
    detailRecords.value = []
  }
}

async function accept(order) {
  if (busy.value) return
  busy.value = true
  try {
    await acceptBooking(order.orderId)
    ElMessage.success(`已接下 ${order.pet} 的服务订单`)
    detailOpen.value = false
    await load()
  } catch (err) {
    ElMessage.error(err.message || '接单失败')
  } finally {
    busy.value = false
  }
}

async function reject(order) {
  let reason = ''
  try {
    const { value } = await ElMessageBox.prompt('可以填写拒单原因，方便宠主重新安排。', '拒绝订单', {
      confirmButtonText: '确认拒绝',
      cancelButtonText: '再想想',
      inputPlaceholder: '例如：当天已有安排',
      inputValidator: () => true,
    })
    reason = value ?? ''
  } catch {
    return
  }
  try {
    await rejectBooking(order.orderId, reason.trim())
    ElMessage.success('已拒绝该订单')
    detailOpen.value = false
    await load()
  } catch (err) {
    ElMessage.error(err.message || '拒单失败')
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
    detailOpen.value = false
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

function recordFromDetail(order) {
  detailOpen.value = false
  openRecord(order)
}

function contactOwner(order) {
  ElMessageBox.alert(`${order.contact}。演示环境不会发起真实通话。`, '联系宠主', {
    confirmButtonText: '知道了',
  }).catch(() => {})
}
</script>

<template>
  <div class="orders fade-rise">
    <header class="human-page-head">
      <div>
        <h1>订单管理</h1>
        <p>共 {{ counts.pending }} 单待接单 · {{ counts.upcoming }} 单待上门 · {{ counts.serving }} 单服务中</p>
      </div>
    </header>

    <div class="tabs">
      <button
        v-for="t in tabs"
        :key="t.key"
        class="tab"
        :class="{ 'is-active': tab === t.key }"
        type="button"
        @click="tab = t.key"
      >
        {{ t.label }}
        <span class="tab-count">{{ t.count }}</span>
      </button>
    </div>

    <div class="toolbar">
      <label class="search-box">
        <AppIcon name="search" :size="16" />
        <input v-model="search" type="text" placeholder="搜索宠物、宠主、订单号或地址" />
        <button
          v-if="search"
          class="search-clear"
          type="button"
          aria-label="清空搜索"
          @click="search = ''"
        >
          <AppIcon name="plus" :size="12" />
        </button>
      </label>
      <div class="svc-chips">
        <button
          v-for="s in serviceOptions"
          :key="s"
          class="svc-chip"
          :class="{ 'is-active': serviceFilter === s }"
          type="button"
          @click="serviceFilter = s"
        >
          {{ s === 'all' ? '全部服务' : s }}
        </button>
      </div>
      <span class="result-count">共 {{ filtered.length }} 单</span>
    </div>

    <div v-if="filtered.length" class="order-list">
      <article v-for="o in filtered" :key="o.id" class="order-item page-card">
        <div class="o-avatar-wrap">
          <img :src="o.avatar" alt="" />
          <span v-if="o.statusType === 'serving'" class="live-dot"></span>
        </div>

        <div class="o-main">
          <div class="o-title">
            <strong>{{ o.service }}</strong>
            <span class="chip-status" :class="`is-${o.statusType}`">{{ o.statusText }}</span>
            <span v-if="o.status === 'PENDING_ACCEPT'" class="o-new">新单</span>
          </div>
          <p class="o-sub">{{ o.pet }} · {{ o.owner }} · {{ o.when }}</p>
          <p class="o-addr">
            <AppIcon name="location" :size="13" />{{ o.address }}
            <span v-if="o.venue" class="o-distance">{{ o.venue }}</span>
          </p>
          <p v-if="o.note" class="o-note">
            <AppIcon name="bell" :size="12" />{{ o.note }}
          </p>
          <div class="o-tags">
            <span v-for="r in o.reminders" :key="r">{{ r }}</span>
          </div>
        </div>

        <div class="o-right">
          <b class="o-price">¥{{ o.priceText }}</b>
          <span class="o-id">{{ o.id }}</span>
          <div class="o-actions">
            <button
              v-if="o.status === 'PENDING_ACCEPT'"
              class="btn btn-primary btn-sm"
              type="button"
              :disabled="busy"
              @click="accept(o)"
            >
              接单
            </button>
            <button
              v-else-if="o.status === 'ACCEPTED'"
              class="btn btn-primary btn-sm"
              type="button"
              @click="start(o)"
            >
              开始服务
            </button>
            <button
              v-else-if="o.status === 'IN_SERVICE'"
              class="btn btn-primary btn-sm"
              type="button"
              @click="openRecord(o)"
            >
              填写记录
            </button>
            <button
              v-else-if="o.status === 'COMPLETED'"
              class="btn btn-ghost btn-sm"
              type="button"
              @click="router.push('/sitter/records')"
            >
              查看记录
            </button>
            <span v-else-if="o.status === 'PENDING_CONFIRM'" class="o-wait">等待宠主确认</span>
            <button v-else class="btn btn-ghost btn-sm" type="button" @click="openDetail(o)">
              查看详情
            </button>
            <button class="detail-link" type="button" @click="openDetail(o)">订单详情</button>
            <button
              v-if="o.status === 'PENDING_ACCEPT'"
              class="detail-link"
              type="button"
              @click="reject(o)"
            >
              拒绝
            </button>
          </div>
        </div>
      </article>
    </div>

    <div v-else class="empty page-card">
      <img :src="mascot" alt="" />
      <p>{{ search || serviceFilter !== 'all' ? '没有找到匹配的订单，换个关键词试试' : '这个分类下暂时没有订单' }}</p>
    </div>

    <ServiceRecordDialog v-model="recordOpen" :order="recordOrder" @done="onRecorded" />

    <el-dialog v-model="detailOpen" width="560px" align-center append-to-body :show-close="false">
      <template #header>
        <div class="dt-head">
          <div>
            <h3>订单详情</h3>
            <p v-if="detailOrder">订单号 {{ detailOrder.id }}</p>
          </div>
          <button class="dt-close" type="button" @click="detailOpen = false">
            <AppIcon name="plus" :size="16" class="rotate" />
          </button>
        </div>
      </template>

      <div v-if="detailOrder" class="dt-body">
        <div class="dt-hero">
          <img :src="detailOrder.avatar" alt="" />
          <div class="dt-hero-main">
            <strong>{{ detailOrder.service }}</strong>
            <span>{{ detailOrder.pet }} · {{ detailOrder.owner }}</span>
            <div class="dt-hero-tags">
              <span class="chip-status" :class="`is-${detailOrder.statusType}`">
                {{ detailOrder.statusText }}
              </span>
              <span class="dt-price">¥{{ detailOrder.priceText }}</span>
            </div>
          </div>
        </div>

        <div class="dt-facts">
          <div class="dt-fact">
            <span>服务时间</span>
            <b>{{ detailOrder.when }}</b>
          </div>
          <div class="dt-fact">
            <span>服务金额</span>
            <b>¥{{ detailOrder.priceText }}</b>
          </div>
          <div v-if="detailOrder.venue" class="dt-fact is-wide">
            <span>服务场所</span>
            <b>{{ detailOrder.venue }}</b>
          </div>
          <div class="dt-fact is-wide">
            <span>服务地址</span>
            <b>{{ detailOrder.address }}</b>
          </div>
          <div class="dt-fact is-wide">
            <span>联系方式</span>
            <b>{{ detailOrder.contact }}</b>
          </div>
        </div>

        <p v-if="detailOrder.note" class="dt-note">
          <AppIcon name="bell" :size="13" />{{ detailOrder.note }}
        </p>

        <div v-if="detailOrder.reminders?.length" class="dt-remind">
          <span v-for="r in detailOrder.reminders" :key="r">{{ r }}</span>
        </div>

        <div v-if="detailRecords.length" class="dt-block">
          <h4>服务记录</h4>
          <ul class="dt-timeline">
            <li v-for="r in detailRecords" :key="r.id">
              <span class="dt-dot"><AppIcon name="check" :size="11" /></span>
              <span class="dt-time">{{ r.time }}</span>
              <div>
                <p>{{ r.text }}</p>
                <small v-if="r.meta" class="dt-meta">{{ r.meta }}</small>
              </div>
            </li>
          </ul>
        </div>

        <div v-if="detailPhotos.length" class="dt-block">
          <h4>现场照片</h4>
          <div class="dt-photos">
            <el-image
              v-for="(p, i) in detailPhotos"
              :key="i"
              :src="p"
              :preview-src-list="detailPhotos"
              :initial-index="i"
              preview-teleported
              hide-on-click-modal
              fit="cover"
              class="dt-photo"
            />
          </div>
        </div>

        <p v-if="detailOrder.reviewed" class="dt-review">
          ★ {{ detailOrder.rating }}.0 · 宠主已完成评价
        </p>
      </div>

      <template #footer>
        <div v-if="detailOrder" class="dt-foot">
          <button class="btn btn-ghost" type="button" @click="contactOwner(detailOrder)">
            联系宠主
          </button>
          <button
            v-if="detailOrder.status === 'PENDING_ACCEPT'"
            class="btn btn-ghost"
            type="button"
            @click="reject(detailOrder)"
          >
            拒绝
          </button>
          <button
            v-if="detailOrder.status === 'PENDING_ACCEPT'"
            class="btn btn-primary"
            type="button"
            :disabled="busy"
            @click="accept(detailOrder)"
          >
            接单
          </button>
          <button
            v-else-if="detailOrder.status === 'ACCEPTED'"
            class="btn btn-primary"
            type="button"
            @click="start(detailOrder)"
          >
            开始服务
          </button>
          <button
            v-else-if="detailOrder.status === 'IN_SERVICE'"
            class="btn btn-primary"
            type="button"
            @click="recordFromDetail(detailOrder)"
          >
            填写服务记录
          </button>
          <button v-else class="btn btn-primary" type="button" @click="detailOpen = false">
            关闭
          </button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.orders {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 15px;
  border-radius: 999px;
  background: var(--surface);
  border: 1.5px solid var(--line);
  font-size: 13px;
  font-weight: 800;
  color: var(--ink-2);
  transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;
}
.tab:hover {
  border-color: var(--line-strong);
}
.tab-count {
  font-size: 10.5px;
  font-weight: 900;
  color: var(--ink-3);
  background: var(--surface-warm);
  border-radius: 999px;
  padding: 1px 7px;
}
.tab.is-active {
  background: linear-gradient(180deg, var(--coral), var(--coral-deep));
  border-color: transparent;
  color: #fff;
  box-shadow: var(--shadow-pop);
}
.tab.is-active .tab-count {
  background: rgba(255, 255, 255, 0.24);
  color: #fff;
}

.order-list {
  display: grid;
  gap: 12px;
}
.order-item {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 16px 20px;
  border-radius: 22px;
}
.o-avatar-wrap {
  position: relative;
  flex: none;
}
.o-avatar-wrap img {
  width: 58px;
  height: 58px;
  border-radius: 17px;
  object-fit: cover;
  border: 2px solid var(--butter-soft);
  background: var(--butter-faint);
}
.live-dot {
  position: absolute;
  right: -2px;
  bottom: -2px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #6fbf5e;
  border: 3px solid #fff;
}

.o-main {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.o-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
}
.o-title strong {
  font-size: 15px;
  font-weight: 900;
}
.o-new {
  font-size: 10px;
  font-weight: 900;
  color: #fff;
  background: var(--sky);
  padding: 2px 7px;
  border-radius: 999px;
}
.o-sub {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink-2);
}
.o-addr {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
  flex-wrap: wrap;
}
.o-addr svg {
  flex: none;
}
.o-distance {
  margin-left: 4px;
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--sky-faint);
  color: #4e87b0;
  font-size: 10.5px;
  font-weight: 800;
}
.o-note {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11.5px;
  font-weight: 600;
  color: #8a6a33;
  background: var(--butter-faint);
  border-radius: 9px;
  padding: 3px 8px;
  margin-top: 2px;
  width: fit-content;
  max-width: 100%;
}
.o-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 3px;
}
.o-tags span {
  font-size: 10.5px;
  font-weight: 800;
  color: #8a5a22;
  background: var(--butter-faint);
  padding: 2px 8px;
  border-radius: 999px;
}

.o-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 5px;
  flex: none;
}
.o-price {
  font-size: 20px;
  font-weight: 900;
}
.o-id {
  font-size: 10px;
  font-weight: 600;
  color: var(--ink-3);
  letter-spacing: 0.3px;
}
.o-actions {
  margin-top: 2px;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 40px 0 46px;
}
.empty img {
  width: 96px;
  opacity: 0.9;
}
.empty p {
  font-size: 13px;
  font-weight: 700;
  color: var(--ink-3);
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 300px;
  max-width: 100%;
  padding: 9px 14px;
  border-radius: 999px;
  background: var(--surface);
  border: 1.5px solid var(--line);
  color: var(--ink-3);
  box-shadow: var(--shadow-card);
  transition: border-color 0.15s ease;
}
.search-box:focus-within {
  border-color: var(--coral);
}
.search-box input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: none;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  color: var(--ink);
}
.search-box input::placeholder {
  color: var(--ink-3);
  font-weight: 600;
}
.search-clear {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--surface-warm);
  color: var(--ink-3);
  display: grid;
  place-items: center;
  flex: none;
}
.search-clear:hover {
  color: var(--coral-deep);
}
.search-clear svg {
  transform: rotate(45deg);
}
.svc-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.svc-chip {
  padding: 7px 13px;
  border-radius: 999px;
  background: var(--surface);
  border: 1.5px solid var(--line);
  font-size: 12px;
  font-weight: 800;
  color: var(--ink-2);
  transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;
}
.svc-chip:hover {
  border-color: var(--line-strong);
}
.svc-chip.is-active {
  background: var(--butter-soft);
  border-color: transparent;
  color: #8a5a22;
}
.result-count {
  margin-left: auto;
  font-size: 12px;
  font-weight: 700;
  color: var(--ink-3);
}

.o-actions {
  margin-top: 2px;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 5px;
}
.o-wait {
  padding: 5px 10px;
  border-radius: 999px;
  background: var(--sky-soft);
  color: #3f7396;
  font-size: 10.5px;
  font-weight: 800;
  white-space: nowrap;
}
.detail-link {
  font-size: 11px;
  font-weight: 700;
  color: var(--ink-3);
  border-bottom: 1px dashed var(--line-strong);
}
.detail-link:hover {
  color: var(--coral-deep);
}

.dt-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.dt-head h3 {
  font-size: 19px;
  font-weight: 900;
}
.dt-head p {
  margin-top: 3px;
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-3);
}
.dt-close {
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
.dt-close:hover {
  color: var(--coral-deep);
}
.rotate {
  transform: rotate(45deg);
}

.dt-body {
  display: grid;
  gap: 12px;
  max-height: 62vh;
  overflow-y: auto;
  padding-right: 2px;
}
.dt-hero {
  display: flex;
  gap: 13px;
  align-items: center;
  padding: 13px;
  border-radius: 18px;
  background: var(--surface-warm);
  border: 1.5px dashed var(--line-strong);
}
.dt-hero img {
  width: 58px;
  height: 58px;
  border-radius: 17px;
  object-fit: cover;
  border: 2px solid var(--butter-soft);
  background: var(--butter-faint);
  flex: none;
}
.dt-hero-main {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.dt-hero-main strong {
  font-size: 15px;
  font-weight: 900;
}
.dt-hero-main > span {
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-3);
}
.dt-hero-tags {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 2px;
}
.dt-price {
  font-size: 16px;
  font-weight: 900;
}

.dt-facts {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.dt-fact {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border-radius: 13px;
  background: var(--surface-warm);
  border: 1.5px solid var(--line);
}
.dt-fact.is-wide {
  grid-column: span 2;
}
.dt-fact span {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--ink-3);
}
.dt-fact b {
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ink-2);
  word-break: break-all;
}

.dt-note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #8a6a33;
  background: var(--butter-faint);
  border-radius: 12px;
  padding: 9px 12px;
  line-height: 1.55;
}
.dt-note svg {
  flex: none;
  margin-top: 2px;
}
.dt-remind {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.dt-remind span {
  font-size: 11px;
  font-weight: 800;
  color: #8a5a22;
  background: var(--butter-faint);
  padding: 3px 9px;
  border-radius: 999px;
}

.dt-block h4 {
  font-size: 12.5px;
  font-weight: 900;
  margin-bottom: 7px;
}
.dt-timeline {
  display: grid;
  gap: 5px;
}
.dt-timeline li {
  display: grid;
  grid-template-columns: 20px 38px 1fr;
  gap: 4px;
  align-items: start;
}
.dt-dot {
  width: 20px;
  height: 20px;
  border-radius: 7px;
  background: var(--mint-soft);
  color: #4f7a45;
  display: grid;
  place-items: center;
}
.dt-time {
  font-size: 10.5px;
  font-weight: 800;
  color: var(--ink-3);
  line-height: 20px;
}
.dt-timeline p {
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-2);
  line-height: 20px;
}
.dt-meta {
  display: block;
  margin-top: 1px;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--ink-3);
  line-height: 1.5;
}
.dt-photos {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.dt-photo {
  width: 100%;
  height: 100px;
  border-radius: 12px;
  border: 1.5px solid var(--line);
  cursor: zoom-in;
  overflow: hidden;
}
.dt-photo :deep(img) {
  border-radius: 12px;
}
.dt-review {
  padding: 9px 12px;
  border-radius: 12px;
  background: var(--butter-faint);
  font-size: 12px;
  font-weight: 600;
  color: #8a6a33;
  line-height: 1.55;
}
.dt-foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

@media (max-width: 980px) {
  .order-item {
    flex-wrap: wrap;
  }
  .o-right {
    flex-direction: row;
    align-items: center;
    width: 100%;
    margin-left: 72px;
    gap: 10px;
  }
  .o-price {
    font-size: 16px;
  }
  .o-actions {
    margin-left: auto;
  }
}
</style>