<script setup>
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getBookings, getStats } from '@/api/provider'
import { toProviderOrder } from '@/utils/booking'
import AppIcon from '@/components/AppIcon.vue'

const stats = ref(null)
const orders = ref([])
const loading = ref(true)

const fmt = (n) =>
  Number(n ?? 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const gross = computed(() =>
  orders.value.reduce((sum, o) => sum + Number(o.totalAmount ?? 0), 0),
)
const fee = computed(() =>
  orders.value.reduce((sum, o) => sum + Number(o.serviceFee ?? 0), 0),
)
const net = computed(() =>
  orders.value.reduce((sum, o) => sum + Number(o.baseAmount ?? 0), 0),
)
const avgPrice = computed(() => (orders.value.length ? gross.value / orders.value.length : 0))
const incomeByType = computed(() => {
  const map = new Map()
  for (const o of orders.value) {
    const key = o.serviceName || o.serviceTypeText || '其他服务'
    map.set(key, (map.get(key) ?? 0) + Number(o.baseAmount ?? 0))
  }
  return [...map.entries()]
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount)
})
const maxAmount = computed(() =>
  Math.max(...incomeByType.value.map((t) => t.amount), 1),
)
const toneOf = (i) => ['is-butter', 'is-coral', 'is-mint', 'is-sky'][i % 4]

async function load() {
  loading.value = true
  try {
    const [statData, page] = await Promise.all([
      getStats(),
      getBookings({ status: 'COMPLETED', size: 100 }),
    ])
    stats.value = statData
    orders.value = (page.records ?? []).map(toProviderOrder)
  } catch (err) {
    ElMessage.error(err.message || '收益数据加载失败')
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="earn fade-rise">
    <header class="human-page-head">
      <div>
        <h1>我的收益</h1>
        <p>收入按已完成订单统计 · 平台服务费以订单明细为准</p>
      </div>
      <span class="head-badge">
        <AppIcon name="shield" :size="16" /> 收益明细可追溯
      </span>
    </header>

    <div class="stat-grid">
      <div class="stat-card is-hero">
        <span class="stat-ico"><AppIcon name="star" :size="21" /></span>
        <div class="stat-main">
          <b>¥{{ fmt(net) }}</b>
          <span>累计实收</span>
          <small>已扣除平台服务费</small>
        </div>
      </div>
      <div class="stat-card">
        <span class="stat-ico tone-sky"><AppIcon name="check" :size="21" /></span>
        <div class="stat-main">
          <b>{{ orders.length }}<i>单</i></b>
          <span>累计完成</span>
          <small>全部服务记录完整</small>
        </div>
      </div>
      <div class="stat-card">
        <span class="stat-ico tone-coral"><AppIcon name="cart" :size="21" /></span>
        <div class="stat-main">
          <b>¥{{ fmt(fee) }}</b>
          <span>平台服务费</span>
          <small>按订单明细收取</small>
        </div>
      </div>
      <div class="stat-card">
        <span class="stat-ico tone-mint"><AppIcon name="home" :size="21" /></span>
        <div class="stat-main">
          <b>¥{{ fmt(avgPrice) }}</b>
          <span>平均客单价</span>
          <small>按已完成订单计算</small>
        </div>
      </div>
    </div>

    <div class="earn-grid">
      <section class="page-card">
        <div class="card-head is-butter">
          <span class="head-icon"><AppIcon name="star" :size="18" /></span>
          <h3>服务收入构成</h3>
        </div>
        <div class="bar-body">
          <div v-for="(t, i) in incomeByType" :key="t.name" class="bar-item">
            <div class="bar-top">
              <span>{{ t.name }}</span>
              <b>¥{{ fmt(t.amount) }}</b>
            </div>
            <div class="bar-track">
              <span :class="toneOf(i)" :style="{ width: `${(t.amount / maxAmount) * 100}%` }"></span>
            </div>
          </div>
        </div>
      </section>

      <section class="page-card">
        <div class="card-head is-sky">
          <span class="head-icon"><AppIcon name="shield" :size="18" /></span>
          <h3>结算说明</h3>
        </div>
        <ul class="rule-list">
          <li><span>统计范围</span><strong>已完成订单</strong></li>
          <li><span>收入口径</span><strong>订单金额 - 平台服务费</strong></li>
          <li><span>平台服务费</span><strong>以每单明细为准</strong></li>
          <li><span>数据来源</span><strong>平台实时订单</strong></li>
        </ul>
        <p class="rule-tip">
          <AppIcon name="bell" :size="13" />
          如对结算金额有疑问，可在「服务记录」中核对每单明细与照片。
        </p>
      </section>
    </div>

    <section class="page-card">
      <div class="card-head is-mint">
        <span class="head-icon"><AppIcon name="cart" :size="18" /></span>
        <h3>结算明细</h3>
        <span class="head-note">共 {{ orders.length }} 笔</span>
      </div>
      <div class="table-wrap">
        <div class="bill-row bill-head">
          <span>日期</span>
          <span>服务</span>
          <span>宠主</span>
          <span class="num">服务金额</span>
          <span class="num">平台服务费</span>
          <span class="num">实收</span>
        </div>
        <div v-for="o in orders" :key="o.id" class="bill-row">
          <span class="bill-date">{{ o.date }}</span>
          <span class="bill-service">{{ o.service }}</span>
          <span>{{ o.owner }}</span>
          <span class="num">¥{{ fmt(o.totalAmount) }}</span>
          <span class="num fee">-¥{{ fmt(o.serviceFee) }}</span>
          <span class="num net">¥{{ fmt(o.baseAmount) }}</span>
        </div>
        <div v-if="!orders.length" class="bill-row">
          <span class="bill-empty">完成第一单后，这里会出现结算明细</span>
        </div>
        <div class="bill-row bill-total">
          <span>合计</span>
          <span></span>
          <span></span>
          <span class="num">¥{{ fmt(gross) }}</span>
          <span class="num fee">-¥{{ fmt(fee) }}</span>
          <span class="num net">¥{{ fmt(net) }}</span>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.earn {
  display: flex;
  flex-direction: column;
  gap: 18px;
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
.stat-card.is-hero {
  background: linear-gradient(135deg, #fff6e2 0%, #ffe9ae 100%);
  border-color: var(--butter);
}
.stat-ico {
  width: 46px;
  height: 46px;
  border-radius: 15px;
  display: grid;
  place-items: center;
  flex: none;
  background: var(--butter-soft);
  color: #a97a1e;
}
.stat-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.stat-main b {
  font-size: 23px;
  font-weight: 900;
  line-height: 1.15;
  letter-spacing: 0.2px;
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

.earn-grid {
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: 20px;
  align-items: start;
}

.bar-body {
  padding: 16px 20px 20px;
  display: grid;
  gap: 14px;
}
.bar-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 6px;
}
.bar-top span {
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ink-2);
}
.bar-top b {
  font-size: 13px;
  font-weight: 900;
}
.bar-track {
  height: 11px;
  border-radius: 999px;
  background: var(--surface-warm);
  border: 1px solid var(--line);
  overflow: hidden;
}
.bar-track span {
  display: block;
  height: 100%;
  border-radius: 999px;
  min-width: 8px;
}
.bar-track .is-butter {
  background: linear-gradient(90deg, #ffe09a, var(--butter-deep));
}
.bar-track .is-coral {
  background: linear-gradient(90deg, #ffb796, var(--coral));
}
.bar-track .is-mint {
  background: linear-gradient(90deg, #cfe7c7, var(--mint-deep));
}
.bar-track .is-sky {
  background: linear-gradient(90deg, #cfe7f7, #6fa9cf);
}

.rule-list {
  padding: 12px 20px 4px;
  display: grid;
  gap: 9px;
}
.rule-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12.5px;
}
.rule-list span {
  font-weight: 700;
  color: var(--ink-3);
}
.rule-list strong {
  font-weight: 800;
  color: var(--ink);
}
.rule-tip {
  display: flex;
  gap: 6px;
  margin: 12px 20px 18px;
  padding: 9px 11px;
  border-radius: 12px;
  background: var(--sky-faint);
  font-size: 11.5px;
  font-weight: 600;
  color: #4e87b0;
  line-height: 1.5;
}
.rule-tip svg {
  flex: none;
  margin-top: 1px;
}

.head-note {
  margin-left: auto;
  font-size: 12px;
  font-weight: 700;
  color: var(--ink-3);
}

.table-wrap {
  padding: 6px 0 4px;
  overflow-x: auto;
}
.bill-row {
  display: grid;
  grid-template-columns: 78px 1.3fr 1fr 96px 110px 96px;
  gap: 8px;
  align-items: center;
  padding: 10px 20px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink-2);
  min-width: 640px;
}
.bill-row + .bill-row {
  border-top: 1.5px dashed var(--line);
}
.bill-empty {
  grid-column: 1 / -1;
  text-align: center;
  padding: 18px 0;
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-3);
}
.bill-head {
  font-size: 11px;
  font-weight: 800;
  color: var(--ink-3);
  padding-top: 8px;
  padding-bottom: 8px;
}
.bill-date {
  font-weight: 700;
  color: var(--ink-3);
}
.bill-service {
  font-weight: 800;
  color: var(--ink);
}
.num {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.bill-row .fee {
  color: #c2694a;
}
.bill-row .net {
  font-weight: 900;
  color: var(--ink);
}
.bill-total {
  background: var(--surface-warm);
  font-weight: 900;
  color: var(--ink);
  border-top: 1.5px solid var(--line);
  padding: 12px 20px;
}
.bill-total .net {
  color: var(--coral-deep);
  font-size: 14px;
}

@media (max-width: 1180px) {
  .stat-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
@media (max-width: 980px) {
  .earn-grid {
    grid-template-columns: 1fr;
  }
}
</style>