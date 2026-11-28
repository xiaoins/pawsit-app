<script setup>
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getBookings, getRecords } from '@/api/provider'
import { toFeedingRecord, toProviderOrder } from '@/utils/booking'
import AppIcon from '@/components/AppIcon.vue'
import mascot from '@/assets/mascot.png'

const search = ref('')
const serviceFilter = ref('all')
const cards = ref([])
const loading = ref(true)

const photoCount = computed(() =>
  cards.value.reduce((sum, o) => sum + (o.photos?.length ?? 0), 0),
)

const serviceOptions = computed(() => [
  'all',
  ...new Set(cards.value.map((o) => o.service)),
])

const filtered = computed(() => {
  let list = cards.value
  if (serviceFilter.value !== 'all') {
    list = list.filter((o) => o.service === serviceFilter.value)
  }
  const q = search.value.trim()
  if (q) {
    list = list.filter((o) =>
      [o.pet, o.owner, o.id, o.service, o.address].join(' ').includes(q),
    )
  }
  return list
})

async function load() {
  loading.value = true
  try {
    const page = await getBookings({ status: 'COMPLETED', size: 100 })
    const orders = (page.records ?? []).map(toProviderOrder)
    cards.value = await Promise.all(
      orders.map(async (order) => {
        try {
          const records = await getRecords(order.orderId)
          const mapped = (records ?? []).map(toFeedingRecord)
          return { ...order, records: mapped, photos: mapped.flatMap((r) => r.photos ?? []) }
        } catch {
          return { ...order, records: [], photos: [] }
        }
      }),
    )
  } catch (err) {
    ElMessage.error(err.message || '服务记录加载失败')
  } finally {
    loading.value = false
  }
}

onMounted(load)

const detailOpen = ref(false)
const detail = ref(null)

function openDetail(o) {
  detail.value = o
  detailOpen.value = true
}

function onCardKey(e, o) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    openDetail(o)
  }
}
</script>

<template>
  <div class="records fade-rise">
    <header class="human-page-head">
      <div>
        <h1>服务记录</h1>
        <p>累计已完成 {{ cards.length }} 单 · 共 {{ photoCount }} 张现场照片</p>
      </div>
      <span class="head-badge">
        <AppIcon name="shield" :size="16" /> 记录同步给宠主
      </span>
    </header>

    <div class="toolbar">
      <label class="search-box">
        <AppIcon name="search" :size="16" />
        <input v-model="search" type="text" placeholder="搜索宠物、宠主或订单号" />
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
      <span class="result-count">共 {{ filtered.length }} 条记录</span>
    </div>

    <div v-if="filtered.length" class="rec-grid">
      <article
        v-for="o in filtered"
        :key="o.id"
        class="rec-card page-card"
        role="button"
        tabindex="0"
        :aria-label="`查看 ${o.pet} 的${o.service}记录`"
        @click="openDetail(o)"
        @keydown="onCardKey($event, o)"
      >
        <header class="rec-head">
          <img :src="o.avatar" alt="" />
          <div class="rec-title">
            <div class="rec-title-row">
              <strong>{{ o.service }}</strong>
              <span class="chip-status is-done">已完成</span>
            </div>
            <p>{{ o.pet }} · {{ o.owner }} · {{ o.when }}</p>
          </div>
          <div class="rec-money">
            <b>¥{{ o.priceText }}</b>
            <span v-if="o.rating" class="rec-rating">★ {{ o.rating }}.0</span>
          </div>
        </header>

        <ul class="timeline">
          <li v-for="r in o.records.slice(0, 3)" :key="r.id" class="tl-item">
            <span class="tl-dot"><AppIcon name="check" :size="12" /></span>
            <span class="tl-time">{{ r.time }}</span>
            <p>{{ r.text }}</p>
          </li>
          <li v-if="!o.records.length" class="tl-empty">该订单还没有填写服务记录</li>
        </ul>

        <div v-if="o.photos?.length" class="rec-photos">
          <img v-for="(p, i) in o.photos" :key="i" :src="p" alt="现场照片" />
        </div>

        <div class="rec-more">
          查看完整记录
          <AppIcon name="arrow-right" :size="14" />
        </div>
      </article>
    </div>

    <div v-else class="empty page-card">
      <img :src="mascot" alt="" />
      <p>{{ search || serviceFilter !== 'all' ? '没有找到匹配的记录' : '完成第一单后，这里会留下服务记录' }}</p>
    </div>

    <el-dialog v-model="detailOpen" width="620px" align-center append-to-body :show-close="false">
      <template #header>
        <div v-if="detail" class="rd-head">
          <img class="rd-avatar" :src="detail.avatar" alt="" />
          <div class="rd-head-main">
            <h3>{{ detail.service }}</h3>
            <p>{{ detail.pet }} · {{ detail.owner }} · 订单号 {{ detail.id }}</p>
          </div>
          <button class="dt-close" type="button" aria-label="关闭" @click="detailOpen = false">
            <AppIcon name="plus" :size="16" class="rotate" />
          </button>
        </div>
      </template>

      <div v-if="detail" class="rd-body">
        <div class="rd-facts">
          <div class="rd-fact">
            <span>服务时间</span>
            <b>{{ detail.when }}</b>
          </div>
          <div class="rd-fact">
            <span>服务金额</span>
            <b class="rd-price">¥{{ detail.priceText }}</b>
          </div>
          <div v-if="detail.rating" class="rd-fact">
            <span>宠主评分</span>
            <b>★ {{ detail.rating }}.0</b>
          </div>
          <div class="rd-fact is-wide">
            <span>服务地址</span>
            <b>{{ detail.address }}</b>
          </div>
          <div class="rd-fact is-wide">
            <span>联系方式</span>
            <b>{{ detail.contact }}</b>
          </div>
        </div>

        <div v-if="detail.reminders?.length" class="rd-remind">
          <span v-for="r in detail.reminders" :key="r">{{ r }}</span>
        </div>

        <div class="rd-block">
          <h4>服务时间轴</h4>
          <ul class="rd-timeline">
            <li v-for="r in detail.records" :key="r.id">
              <span class="rd-dot"><AppIcon name="check" :size="11" /></span>
              <span class="rd-time">{{ r.time }}</span>
              <div>
                <p>{{ r.text }}</p>
                <small v-if="r.meta" class="rd-meta">{{ r.meta }}</small>
              </div>
            </li>
            <li v-if="!detail.records.length" class="tl-empty">该订单还没有填写服务记录</li>
          </ul>
        </div>

        <div v-if="detail.photos?.length" class="rd-block">
          <h4>现场照片 <small>点击图片可放大查看</small></h4>
          <div class="rd-photos">
            <el-image
              v-for="(p, i) in detail.photos"
              :key="i"
              :src="p"
              :preview-src-list="detail.photos"
              :initial-index="i"
              preview-teleported
              hide-on-click-modal
              fit="cover"
              class="rd-photo"
            />
          </div>
        </div>
      </div>

      <template #footer>
        <div class="rd-foot">
          <button class="btn btn-primary" type="button" @click="detailOpen = false">关闭</button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.records {
  display: flex;
  flex-direction: column;
  gap: 18px;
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

.rec-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
  align-items: start;
}
.rec-card {
  padding: 0;
  cursor: pointer;
  transition: transform 0.16s ease, box-shadow 0.16s ease;
}
.rec-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-pop);
}
.rec-card:focus-visible {
  outline: 3px solid var(--coral);
  outline-offset: 2px;
}
.rec-more {
  margin: 0 18px 16px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  font-size: 12px;
  font-weight: 800;
  color: var(--coral-deep);
}
.rec-head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 18px 12px;
}
.rec-head img {
  width: 52px;
  height: 52px;
  border-radius: 15px;
  object-fit: cover;
  border: 2px solid var(--butter-soft);
  background: var(--butter-faint);
  flex: none;
}
.rec-title {
  min-width: 0;
}
.rec-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.rec-title-row strong {
  font-size: 14.5px;
  font-weight: 900;
}
.rec-title p {
  margin-top: 2px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}
.rec-money {
  margin-left: auto;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  flex: none;
}
.rec-money b {
  font-size: 16px;
  font-weight: 900;
}
.rec-rating {
  font-size: 11px;
  font-weight: 800;
  color: #e08e22;
}

.timeline {
  padding: 4px 18px 10px;
  display: grid;
  gap: 7px;
}
.tl-item {
  display: grid;
  grid-template-columns: 22px 38px 1fr;
  align-items: start;
  gap: 4px;
}
.tl-dot {
  width: 22px;
  height: 22px;
  border-radius: 8px;
  background: var(--mint-soft);
  color: #4f7a45;
  display: grid;
  place-items: center;
}
.tl-time {
  font-size: 10.5px;
  font-weight: 800;
  color: var(--ink-3);
  line-height: 22px;
}
.tl-item p {
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-2);
  line-height: 22px;
}
.tl-empty {
  padding: 4px 0 8px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}

.rec-photos {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  padding: 0 18px 12px;
}
.rec-photos img {
  width: 100%;
  height: 104px;
  object-fit: cover;
  border-radius: 12px;
  border: 1.5px solid var(--line);
}

.rec-review {
  margin: 0 18px 16px;
  padding: 9px 12px;
  border-radius: 12px;
  background: var(--butter-faint);
  font-size: 12px;
  font-weight: 600;
  color: #8a6a33;
  line-height: 1.55;
}

.rd-head {
  display: flex;
  align-items: center;
  gap: 12px;
}
.rd-avatar {
  width: 46px;
  height: 46px;
  border-radius: 14px;
  object-fit: cover;
  border: 2px solid var(--butter-soft);
  background: var(--butter-faint);
  flex: none;
}
.rd-head-main {
  min-width: 0;
}
.rd-head h3 {
  font-size: 19px;
  font-weight: 900;
}
.rd-head p {
  margin-top: 3px;
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-3);
}
.dt-close {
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
.dt-close:hover {
  color: var(--coral-deep);
}
.rotate {
  transform: rotate(45deg);
}

.rd-body {
  display: grid;
  gap: 12px;
  max-height: 64vh;
  overflow-y: auto;
  padding-right: 2px;
}
.rd-facts {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.rd-fact {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border-radius: 13px;
  background: var(--surface-warm);
  border: 1.5px solid var(--line);
}
.rd-fact.is-wide {
  grid-column: span 2;
}
.rd-fact span {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--ink-3);
}
.rd-fact b {
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ink-2);
  word-break: break-all;
}
.rd-fact .rd-price {
  color: var(--coral-deep);
}

.rd-remind {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.rd-remind span {
  padding: 5px 10px;
  border-radius: 999px;
  background: var(--sky-soft);
  color: #456c86;
  font-size: 11px;
  font-weight: 800;
}

.rd-block h4 {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 7px;
  font-size: 13px;
  font-weight: 900;
}
.rd-block h4 small {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--ink-3);
}
.rd-timeline {
  display: grid;
  gap: 6px;
}
.rd-timeline li {
  display: grid;
  grid-template-columns: 22px 40px 1fr;
  gap: 5px;
  align-items: start;
}
.rd-dot {
  width: 22px;
  height: 22px;
  border-radius: 8px;
  background: var(--mint-soft);
  color: #4f7a45;
  display: grid;
  place-items: center;
}
.rd-time {
  font-size: 10.5px;
  font-weight: 800;
  color: var(--ink-3);
  line-height: 22px;
}
.rd-timeline p {
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-2);
  line-height: 22px;
}
.rd-meta {
  display: block;
  margin-top: 1px;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--ink-3);
  line-height: 1.5;
}

.rd-photos {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.rd-photo {
  width: 100%;
  height: 128px;
  border-radius: 12px;
  border: 1.5px solid var(--line);
  cursor: zoom-in;
  overflow: hidden;
}
.rd-photo :deep(img) {
  border-radius: 12px;
}

.rd-review {
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--butter-faint);
  font-size: 12px;
  font-weight: 600;
  color: #8a6a33;
  line-height: 1.55;
}
.rd-foot {
  display: flex;
  justify-content: flex-end;
}

@media (max-width: 1180px) {
  .rec-grid {
    grid-template-columns: 1fr;
  }
}
</style>