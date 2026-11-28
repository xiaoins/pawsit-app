<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import AppIcon from '@/components/AppIcon.vue'
import mascot from '@/assets/mascot.png'
import {
  cancelBooking,
  confirmBooking,
  getBookings,
  getRecords,
  payBooking,
  reviewBooking,
} from '@/api/bookings'
import { getPets } from '@/api/pets'
import { useBookingStore } from '@/stores/booking'
import {
  ACCEPTED,
  COMPLETED,
  PENDING_ACCEPT,
  PENDING_CONFIRM,
  PENDING_PAYMENT,
  isActiveStatus,
  toOrder,
} from '@/utils/booking'
import { todayISO } from '@/utils/datetime'
import { providerPhoto } from '@/utils/media'

const router = useRouter()
const draft = useBookingStore()

const orders = ref([])
const pets = ref([])
const loading = ref(true)
const busy = ref(false)
const tab = ref('all')
const detailOpen = ref(false)
const detailOrder = ref(null)
const detailRecords = ref([])
const reviewOpen = ref(false)
const reviewOrder = ref(null)
const rating = ref(5)
const reviewText = ref('')
const detailPhotos = computed(() => detailRecords.value.flatMap((r) => r.photos))

const priority = { serving: 0, 'pending-pay': 1, pending: 2, confirm: 3, upcoming: 4, done: 8 }
const myOrders = computed(() =>
  [...orders.value].sort(
    (a, b) => (priority[a.statusType] ?? 5) - (priority[b.statusType] ?? 5),
  ),
)
const activeCount = computed(
  () => myOrders.value.filter((o) => isActiveStatus(o.status)).length,
)
const doneCount = computed(
  () => myOrders.value.filter((o) => o.status === COMPLETED).length,
)

const tabs = computed(() => [
  { key: 'all', label: '全部', count: myOrders.value.length },
  { key: 'active', label: '进行中', count: activeCount.value },
  { key: 'done', label: '已完成', count: doneCount.value },
])

const filtered = computed(() => {
  if (tab.value === 'active') return myOrders.value.filter((o) => isActiveStatus(o.status))
  if (tab.value === 'done') return myOrders.value.filter((o) => o.status === COMPLETED)
  return myOrders.value
})

async function load() {
  loading.value = true
  try {
    const [bookingPage, petPage] = await Promise.all([
      getBookings({ size: 100 }),
      getPets({ size: 50 }),
    ])
    pets.value = petPage.records ?? []
    orders.value = (bookingPage.records ?? []).map((vo) => toOrder(vo, pets.value))
  } catch (err) {
    ElMessage.error(err.message || '订单加载失败')
  } finally {
    loading.value = false
  }
}

onMounted(load)

const canPay = (o) => o.status === PENDING_PAYMENT
const canCancel = (o) => [PENDING_PAYMENT, PENDING_ACCEPT, ACCEPTED].includes(o.status)
const canConfirm = (o) => o.status === PENDING_CONFIRM
const canReview = (o) => o.status === COMPLETED && !o.reviewed
const providerAvatarOf = (o) => providerPhoto({ userId: o.providerId }, o.providerId % 2)

async function openDetail(order) {
  detailOrder.value = order
  detailRecords.value = []
  detailOpen.value = true
  try {
    const records = await getRecords(order.uid)
    detailRecords.value = (records ?? []).map((r) => ({
      id: r.id,
      time: (r.recordTime || '').slice(11, 16),
      text: r.content || '完成一次照护',
      meta: [
        r.foodAmount ? `喂食 ${r.foodAmount}` : '',
        r.water ? `饮水 ${r.water}` : '',
        r.petStatus || '',
        r.weight ? `体重 ${r.weight}kg` : '',
      ]
        .filter(Boolean)
        .join(' · '),
      photos: r.photos
        ? r.photos
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
    }))
  } catch {
    detailRecords.value = []
  }
}

function contactSitter(order) {
  if (!order.providerName) {
    ElMessage.info('订单还在等待护理师接单')
    return
  }
  ElMessageBox.alert(
    `${order.providerName} · ${order.providerPhone || order.providerEmail || '联系方式未公开'}。演示环境不会发起真实通话。`,
    '联系护理师',
    { confirmButtonText: '知道了' },
  ).catch(() => {})
}

function openReview(order) {
  reviewOrder.value = order
  rating.value = order.rating || 5
  reviewText.value = ''
  reviewOpen.value = true
}

async function submitReview() {
  if (!rating.value) {
    ElMessage.warning('请先选择评分')
    return
  }
  busy.value = true
  try {
    await reviewBooking(reviewOrder.value.uid, {
      rating: rating.value,
      content: reviewText.value.trim(),
      images: '',
    })
    reviewOpen.value = false
    ElMessage.success('评价已提交，感谢你的反馈')
    await load()
  } catch (err) {
    ElMessage.error(err.message || '评价提交失败')
  } finally {
    busy.value = false
  }
}

async function payOrder(order) {
  try {
    await ElMessageBox.confirm(
      `模拟支付 ¥${order.priceText}，不会产生真实扣款。`,
      '支付订单',
      { confirmButtonText: '确认支付', cancelButtonText: '稍后再付', type: 'info' },
    )
  } catch {
    return
  }
  busy.value = true
  try {
    await payBooking(order.uid, 'MOCK')
    ElMessage.success('支付成功，等待护理师接单')
    detailOpen.value = false
    await load()
  } catch (err) {
    ElMessage.error(err.message || '支付失败')
  } finally {
    busy.value = false
  }
}

async function cancelOrder(order) {
  let reason = ''
  try {
    const res = await ElMessageBox.prompt('填写取消原因（可留空）', '取消订单', {
      confirmButtonText: '确认取消',
      cancelButtonText: '再想想',
      inputPlaceholder: '例如：行程有变',
    })
    reason = res.value ?? ''
  } catch {
    return
  }
  busy.value = true
  try {
    await cancelBooking(order.uid, reason)
    ElMessage.success('订单已取消')
    detailOpen.value = false
    await load()
  } catch (err) {
    ElMessage.error(err.message || '取消失败')
  } finally {
    busy.value = false
  }
}

async function confirmOrder(order) {
  try {
    await ElMessageBox.confirm('确认护理师已完成本次服务？确认后订单将完成。', '确认服务完成', {
      confirmButtonText: '确认完成',
      cancelButtonText: '还没好',
    })
  } catch {
    return
  }
  busy.value = true
  try {
    await confirmBooking(order.uid)
    ElMessage.success('已确认服务完成')
    detailOpen.value = false
    await load()
  } catch (err) {
    ElMessage.error(err.message || '确认失败')
  } finally {
    busy.value = false
  }
}

function rebook(order) {
  draft.setBooking({
    serviceItemId: order.serviceItemId,
    petId: order.petId,
    date: todayISO(),
    endDate: null,
  })
  detailOpen.value = false
  router.push('/booking')
}
</script>

<template>
  <div class="orders fade-rise">
    <header class="human-page-head">
      <div>
        <h1>我的订单</h1>
        <p>共 {{ myOrders.length }} 单 · 进行中 {{ activeCount }} 单 · 已完成 {{ doneCount }} 单</p>
      </div>
      <router-link to="/booking" class="head-cta btn btn-primary btn-sm">
        <AppIcon name="plus" :size="14" />预约服务
      </router-link>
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

    <div v-if="filtered.length" class="ord-list">
      <article v-for="o in filtered" :key="o.id" class="ord page-card">
        <div class="ord-top">
          <span
            class="ord-ico"
            :class="`tone-${o.statusType === 'done' ? 'mint' : o.serviceType === 'BOARDING' ? 'coral' : 'butter'}`"
          >
            <AppIcon
              :name="o.serviceType === 'BOARDING' ? 'heart' : o.serviceType === 'DOG_WALK' ? 'paw' : 'home'"
              :size="22"
            />
          </span>
          <div class="ord-main">
            <div class="ord-title">
              <strong>{{ o.service }}</strong>
              <span class="chip-status" :class="`is-${o.statusType}`">{{ o.statusText }}</span>
            </div>
            <p>{{ o.pet }} · {{ o.when }} · 订单 {{ o.id }}</p>
          </div>
          <div class="ord-price">
            <b>¥{{ o.priceText }}</b>
            <span>{{ o.date }}</span>
          </div>
        </div>

        <div class="ord-body">
          <div v-if="o.providerName" class="ord-sitter">
            <img :src="providerAvatarOf(o)" alt="" />
            <div class="ord-sitter-main">
              <strong>{{ o.providerName }}</strong>
              <span>{{ o.providerPhone || o.providerEmail || '平台已认证护理师' }}</span>
            </div>
            <span class="ord-duration">
              <AppIcon name="clock" :size="13" />
              {{ o.days > 1 ? `${o.days} 天` : o.slot || o.serviceTypeText }}
            </span>
          </div>
          <div v-else class="ord-waiting">
            <AppIcon name="bell" :size="14" />
            {{ o.status === 'PENDING_PAYMENT' ? '订单待支付，支付后进入接单池' : '订单已提交，正在等待护理师接单' }}
          </div>

          <p class="ord-addr">
            <AppIcon name="location" :size="13" />{{ o.address }}
          </p>

          <div v-if="o.reminders?.length" class="ord-tags">
            <span v-for="r in o.reminders" :key="r">{{ r }}</span>
          </div>
        </div>

        <div class="ord-foot">
          <button class="btn btn-ghost btn-sm" type="button" @click="openDetail(o)">
            订单详情
          </button>
          <button
            v-if="canPay(o)"
            class="btn btn-primary btn-sm"
            type="button"
            :disabled="busy"
            @click="payOrder(o)"
          >
            去支付
          </button>
          <button
            v-else-if="canCancel(o)"
            class="btn btn-ghost btn-sm"
            type="button"
            :disabled="busy"
            @click="cancelOrder(o)"
          >
            取消订单
          </button>
          <button
            v-if="canConfirm(o)"
            class="btn btn-primary btn-sm"
            type="button"
            :disabled="busy"
            @click="confirmOrder(o)"
          >
            确认完成
          </button>
          <button
            v-else-if="canReview(o)"
            class="btn btn-primary btn-sm"
            type="button"
            @click="openReview(o)"
          >
            评价服务
          </button>
          <button
            v-else-if="!canPay(o) && !canCancel(o)"
            class="btn btn-primary btn-sm"
            type="button"
            @click="rebook(o)"
          >
            再次预约
          </button>
        </div>
      </article>
    </div>

    <div v-else-if="!loading" class="empty page-card">
      <img :src="mascot" alt="" />
      <p>{{ tab === 'all' ? '还没有订单，先从一次上门喂养开始吧' : '这个分类下暂时没有订单' }}</p>
      <router-link v-if="tab === 'all'" to="/booking" class="btn btn-primary btn-sm">
        去预约
      </router-link>
    </div>
    <div v-else class="empty page-card">
      <p>正在加载订单…</p>
    </div>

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
            <span>{{ detailOrder.pet }} · {{ detailOrder.when }}</span>
            <div class="dt-hero-tags">
              <span class="chip-status" :class="`is-${detailOrder.statusType}`">
                {{ detailOrder.statusText }}
              </span>
              <b class="dt-price">¥{{ detailOrder.priceText }}</b>
            </div>
          </div>
        </div>

        <div class="dt-facts">
          <div class="dt-fact">
            <span>服务时间</span>
            <b>{{ detailOrder.when }}</b>
          </div>
          <div class="dt-fact">
            <span>计费信息</span>
            <b>
              ¥{{ detailOrder.unitPrice }} × {{ detailOrder.days }}
              {{ detailOrder.serviceType === 'BOARDING' ? '天' : '次' }}
            </b>
          </div>
          <div class="dt-fact is-wide">
            <span>服务地址</span>
            <b>{{ detailOrder.address }}</b>
          </div>
          <div class="dt-fact is-wide">
            <span>联系人</span>
            <b>{{ detailOrder.contact }}</b>
          </div>
        </div>

        <div v-if="detailOrder.providerName" class="dt-sitter">
          <img :src="providerAvatarOf(detailOrder)" alt="" />
          <div>
            <strong>{{ detailOrder.providerName }}</strong>
            <span>{{ detailOrder.providerPhone || detailOrder.providerEmail || '平台认证护理师' }}</span>
          </div>
          <span class="dt-sitter-tag">
            <AppIcon name="shield" :size="13" />已认证
          </span>
        </div>

        <p v-if="detailOrder.note" class="dt-note">
          <AppIcon name="bell" :size="13" />{{ detailOrder.note }}
        </p>

        <div v-if="detailRecords.length" class="dt-block">
          <h4>服务记录</h4>
          <ul class="dt-timeline">
            <li v-for="r in detailRecords" :key="r.id">
              <span class="dt-dot"><AppIcon name="check" :size="11" /></span>
              <span class="dt-time">{{ r.time }}</span>
              <p>{{ r.text }}</p>
              <small v-if="r.meta" class="dt-meta">{{ r.meta }}</small>
            </li>
          </ul>
        </div>

        <div v-if="detailPhotos.length" class="dt-block">
          <h4>现场照片</h4>
          <div class="dt-photos">
            <el-image
              v-for="(p, i) in detailPhotos"
              :key="`${p}-${i}`"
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

        <div v-if="detailOrder.reviewed" class="dt-review">
          <div class="dt-stars">
            <AppIcon
              v-for="i in 5"
              :key="i"
              name="star"
              :size="14"
              :class="{ dim: i > detailOrder.rating }"
            />
            <span>我的评分 {{ detailOrder.rating }}.0</span>
          </div>
        </div>
      </div>

      <template #footer>
        <div v-if="detailOrder" class="dt-foot">
          <button class="btn btn-ghost" type="button" @click="contactSitter(detailOrder)">
            联系护理师
          </button>
          <button
            v-if="canPay(detailOrder)"
            class="btn btn-primary"
            type="button"
            :disabled="busy"
            @click="payOrder(detailOrder)"
          >
            去支付
          </button>
          <button
            v-else-if="canCancel(detailOrder)"
            class="btn btn-ghost"
            type="button"
            :disabled="busy"
            @click="cancelOrder(detailOrder)"
          >
            取消订单
          </button>
          <button
            v-if="canConfirm(detailOrder)"
            class="btn btn-primary"
            type="button"
            :disabled="busy"
            @click="confirmOrder(detailOrder)"
          >
            确认完成
          </button>
          <button
            v-else-if="canReview(detailOrder)"
            class="btn btn-primary"
            type="button"
            @click="detailOpen = false; openReview(detailOrder)"
          >
            评价服务
          </button>
          <button
            v-else-if="!canPay(detailOrder) && !canCancel(detailOrder)"
            class="btn btn-primary"
            type="button"
            @click="rebook(detailOrder)"
          >
            再次预约
          </button>
        </div>
      </template>
    </el-dialog>

    <el-dialog v-model="reviewOpen" width="460px" align-center append-to-body :show-close="false">
      <template #header>
        <div class="dlg-head">
          <div>
            <h3>评价本次服务</h3>
            <p v-if="reviewOrder">{{ reviewOrder.service }} · {{ reviewOrder.when }}</p>
          </div>
          <button class="dlg-close" type="button" @click="reviewOpen = false">
            <AppIcon name="plus" :size="16" class="rotate" />
          </button>
        </div>
      </template>

      <div v-if="reviewOrder" class="rv-body">
        <div class="rv-order">
          <img :src="reviewOrder.avatar" alt="" />
          <div>
            <strong>{{ reviewOrder.pet }} 的服务</strong>
            <span>{{ reviewOrder.providerName || '待分配护理师' }}</span>
          </div>
        </div>
        <div class="rv-stars">
          <button
            v-for="i in 5"
            :key="i"
            class="rv-star"
            :class="{ 'is-on': i <= rating }"
            type="button"
            :aria-label="`${i} 星`"
            @click="rating = i"
          >
            <AppIcon name="star" :size="26" />
          </button>
          <b>{{ rating }}.0</b>
        </div>
        <el-input
          v-model="reviewText"
          type="textarea"
          :rows="3"
          resize="none"
          placeholder="说说护理师做得好的地方，或者还想改进的细节～"
        />
        <p class="rv-hint">评价会同步给护理师，也会帮助其他宠主做选择。</p>
      </div>

      <template #footer>
        <div class="dlg-foot">
          <button class="btn btn-ghost" type="button" @click="reviewOpen = false">取消</button>
          <button class="btn btn-primary" type="button" :disabled="busy" @click="submitReview">
            提交评价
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

.head-cta {
  margin-left: auto;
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

.ord-list {
  display: grid;
  gap: 14px;
}
.ord {
  padding: 18px 20px 14px;
}
.ord-top {
  display: flex;
  align-items: center;
  gap: 14px;
}
.ord-ico {
  width: 52px;
  height: 52px;
  border-radius: 16px;
  display: grid;
  place-items: center;
  flex: none;
}
.tone-butter {
  background: var(--butter-faint);
  color: #b07b22;
}
.tone-sky {
  background: var(--sky-faint);
  color: #4e87b0;
}
.tone-mint {
  background: var(--mint-soft);
  color: #4f7a45;
}
.ord-main {
  min-width: 0;
  flex: 1;
}
.ord-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.ord-title strong {
  font-size: 16px;
  font-weight: 900;
}
.ord-main p {
  margin-top: 3px;
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-3);
}
.ord-price {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  flex: none;
}
.ord-price b {
  font-size: 20px;
  font-weight: 900;
}
.ord-price span {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--ink-3);
}

.ord-body {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1.5px dashed var(--line);
  display: grid;
  gap: 8px;
}
.ord-sitter {
  display: flex;
  align-items: center;
  gap: 10px;
}
.ord-sitter img {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid var(--butter-soft);
  background: var(--butter-faint);
  flex: none;
}
.ord-sitter-main {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.ord-sitter-main strong {
  font-size: 12.5px;
  font-weight: 900;
}
.ord-sitter-main span {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--ink-3);
}
.ord-duration {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 800;
  color: #4e87b0;
  background: var(--sky-faint);
  padding: 3px 9px;
  border-radius: 999px;
  white-space: nowrap;
}
.ord-waiting {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  color: #8a6a33;
  background: var(--butter-faint);
  border-radius: 11px;
  padding: 8px 11px;
  width: fit-content;
  max-width: 100%;
}
.ord-addr {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
  flex-wrap: wrap;
}
.ord-addr svg {
  flex: none;
}
.ord-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.ord-tags span {
  font-size: 10.5px;
  font-weight: 800;
  color: #8a5a22;
  background: var(--butter-faint);
  padding: 2px 8px;
  border-radius: 999px;
}
.ord-foot {
  margin-top: 12px;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 44px 0 48px;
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

.dt-sitter {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 14px;
  background: var(--mint-soft);
}
.dt-sitter img {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid #fff;
  flex: none;
}
.dt-sitter div {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.dt-sitter strong {
  font-size: 13px;
  font-weight: 900;
}
.dt-sitter span {
  font-size: 11px;
  font-weight: 600;
  color: #4f7a45;
}
.dt-sitter-tag {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10.5px;
  font-weight: 800;
  color: #4f7a45;
  background: rgba(255, 255, 255, 0.72);
  padding: 3px 8px;
  border-radius: 999px;
  white-space: nowrap;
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
  grid-column: 3;
  font-size: 10.5px;
  font-weight: 700;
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
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--butter-faint);
}
.dt-stars {
  display: flex;
  align-items: center;
  gap: 2px;
  color: #f0a63c;
}
.dt-stars .dim {
  opacity: 0.3;
}
.dt-stars span {
  margin-left: 5px;
  font-size: 11.5px;
  font-weight: 800;
  color: #e08e22;
}
.dt-review p {
  margin-top: 5px;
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

.dlg-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.dlg-head h3 {
  font-size: 19px;
  font-weight: 900;
}
.dlg-head p {
  margin-top: 3px;
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-3);
}
.dlg-close {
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
.dlg-close:hover {
  color: var(--coral-deep);
}
.dlg-foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
.rv-body {
  display: grid;
  gap: 14px;
}
.rv-order {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 13px;
  border-radius: 16px;
  background: var(--surface-warm);
  border: 1.5px dashed var(--line-strong);
}
.rv-order img {
  width: 44px;
  height: 44px;
  border-radius: 14px;
  object-fit: cover;
  border: 2px solid var(--butter-soft);
  background: var(--butter-faint);
  flex: none;
}
.rv-order div {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.rv-order strong {
  font-size: 13.5px;
  font-weight: 900;
}
.rv-order span {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}
.rv-stars {
  display: flex;
  align-items: center;
  gap: 4px;
}
.rv-star {
  color: var(--line-strong);
  transition: color 0.12s ease, transform 0.12s ease;
}
.rv-star:hover {
  transform: scale(1.08);
}
.rv-star.is-on {
  color: #f0a63c;
}
.rv-stars b {
  margin-left: 6px;
  font-size: 16px;
  font-weight: 900;
  color: #e08e22;
}
.rv-hint {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}

@media (max-width: 760px) {
  .ord-foot {
    flex-wrap: wrap;
  }
  .ord-price b {
    font-size: 17px;
  }
  .dt-facts {
    grid-template-columns: 1fr;
  }
  .dt-fact.is-wide {
    grid-column: auto;
  }
}
</style>