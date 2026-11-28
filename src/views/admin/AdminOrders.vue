<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { cancelOrder, downloadOrders, getOrders } from '@/api/admin'
import AppIcon from '@/components/AppIcon.vue'
import {
  BOOKING_STATUS_TEXT,
  SERVICE_TYPE_TEXT,
  bookingStatusText,
  bookingStatusTone,
  money,
  shortTime,
} from '@/utils/admin'

const loading = ref(false)
const exporting = ref(false)
const rows = ref([])
const total = ref(0)
const dateRange = ref([])
const detailOpen = ref(false)
const detail = ref(null)

const query = reactive({ status: '', orderNo: '', ownerKeyword: '', page: 1, size: 10 })

const activeFilters = computed(() => ({
  status: query.status,
  orderNo: query.orderNo.trim(),
  ownerKeyword: query.ownerKeyword.trim(),
  startDate: dateRange.value?.[0] || '',
  endDate: dateRange.value?.[1] || '',
}))

async function load() {
  loading.value = true
  try {
    const page = await getOrders({ ...activeFilters.value, page: query.page, size: query.size })
    rows.value = page.records ?? []
    total.value = page.total ?? 0
  } catch (err) {
    ElMessage.error(err.message || '订单加载失败')
  } finally {
    loading.value = false
  }
}

function search() {
  query.page = 1
  load()
}

function reset() {
  query.status = ''
  query.orderNo = ''
  query.ownerKeyword = ''
  dateRange.value = []
  query.page = 1
  load()
}

function openDetail(row) {
  detail.value = row
  detailOpen.value = true
}

const canCancel = (row) => ['PENDING_PAYMENT', 'PENDING_ACCEPT', 'ACCEPTED'].includes(row.status)

async function cancelBooking(row) {
  let reason = ''
  try {
    const { value } = await ElMessageBox.prompt(
      '待支付订单将直接取消；已支付订单将模拟退款。可填写原因。',
      '管理员取消订单',
      { confirmButtonText: '确认取消', cancelButtonText: '返回', inputPlaceholder: '取消原因（可选）', inputValidator: () => true },
    )
    reason = value ?? ''
  } catch {
    return
  }
  try {
    await cancelOrder(row.id, reason.trim())
    ElMessage.success('订单已取消')
    detailOpen.value = false
    await load()
  } catch (err) {
    ElMessage.error(err.message || '取消失败')
  }
}

async function exportExcel() {
  exporting.value = true
  try {
    const size = await downloadOrders(activeFilters.value)
    ElMessage.success(`已导出 Excel（${(size / 1024).toFixed(1)} KB）`)
  } catch (err) {
    ElMessage.error(err.message || '导出失败')
  } finally {
    exporting.value = false
  }
}

const timeText = computed(() => {
  if (!detail.value) return ''
  const d = detail.value
  if (d.serviceType === 'BOARDING') {
    return `${d.startDate} 至 ${d.endDate} · ${d.days} 天`
  }
  return `${d.startDate} · ${d.timeSlot || '—'}${d.endDate && d.endDate !== d.startDate ? ` 至 ${d.endDate}` : ''}`
})

onMounted(load)
</script>

<template>
  <div class="admin-page fade-rise">
    <header class="human-page-head">
      <div>
        <h1>订单管理</h1>
        <p>全平台预约订单查询与数据导出</p>
      </div>
      <button class="btn btn-primary btn-sm export-btn" type="button" :disabled="exporting" @click="exportExcel">
        <AppIcon name="cart" :size="15" />{{ exporting ? '导出中…' : '导出 Excel' }}
      </button>
    </header>

    <section class="page-card filter-card">
      <div class="filter-row">
        <el-select v-model="query.status" class="filter-select" placeholder="全部状态" clearable @change="search">
          <el-option v-for="(label, value) in BOOKING_STATUS_TEXT" :key="value" :label="label" :value="value" />
        </el-select>
        <el-input v-model="query.orderNo" class="filter-input" clearable placeholder="订单号" @keyup.enter="search" />
        <el-input v-model="query.ownerKeyword" class="filter-input" clearable placeholder="宠主手机号 / 邮箱" @keyup.enter="search" />
        <el-date-picker
          v-model="dateRange"
          class="filter-date"
          type="daterange"
          value-format="YYYY-MM-DD"
          start-placeholder="下单开始"
          end-placeholder="下单结束"
          @change="search"
        />
        <button class="btn btn-primary btn-sm" type="button" @click="search">
          <AppIcon name="search" :size="15" />查询
        </button>
        <button class="btn btn-ghost btn-sm" type="button" @click="reset">重置</button>
      </div>
    </section>

    <section class="page-card table-card">
      <div class="card-head is-butter">
        <span class="head-icon"><AppIcon name="cart" :size="17" /></span>
        <h3>订单列表</h3>
        <span class="head-note">共 {{ total }} 单</span>
      </div>
      <el-table v-loading="loading" :data="rows" class="admin-table" row-key="id">
        <el-table-column label="订单号" min-width="200">
          <template #default="{ row }">
            <div class="order-cell">
              <strong>{{ row.orderNo }}</strong>
              <span>{{ shortTime(row.createTime) }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="服务" min-width="150">
          <template #default="{ row }">
            <div class="svc-cell">
              <strong>{{ row.serviceName }}</strong>
              <span>{{ SERVICE_TYPE_TEXT[row.serviceType] || row.serviceType }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="宠物 / 宠主" min-width="130">
          <template #default="{ row }">
            <div class="svc-cell">
              <strong>{{ row.petName || '—' }}</strong>
              <span>{{ row.ownerName || '—' }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="服务人员" width="110">
          <template #default="{ row }">{{ row.providerName || '—' }}</template>
        </el-table-column>
        <el-table-column label="金额" width="110">
          <template #default="{ row }"><b class="amount">¥{{ money(row.totalAmount) }}</b></template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <span class="pill" :class="`is-${bookingStatusTone(row.status)}`">
              {{ bookingStatusText(row.status) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="服务日期" width="110">
          <template #default="{ row }">{{ row.startDate }}</template>
        </el-table-column>
        <el-table-column label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <div class="row-actions">
              <button class="table-btn" type="button" @click="openDetail(row)">详情</button>
              <button v-if="canCancel(row)" class="table-btn is-danger" type="button" @click="cancelBooking(row)">取消订单</button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <div class="pager">
        <el-pagination
          v-model:current-page="query.page"
          v-model:page-size="query.size"
          background
          layout="total, prev, pager, next"
          :total="total"
          @current-change="load"
        />
      </div>
    </section>

    <el-dialog v-model="detailOpen" width="620px" align-center :show-close="false">
      <template #header>
        <div class="dlg-head">
          <div>
            <h3>订单详情</h3>
            <p v-if="detail">{{ detail.orderNo }} · {{ bookingStatusText(detail.status) }}</p>
          </div>
          <button class="dlg-close" type="button" @click="detailOpen = false">
            <AppIcon name="plus" :size="16" class="rotate" />
          </button>
        </div>
      </template>

      <div v-if="detail" class="dlg-body">
        <div class="detail-hero">
          <div>
            <strong>{{ detail.serviceName }}</strong>
            <span>{{ detail.petName }} · {{ detail.ownerName }}</span>
          </div>
          <b>¥{{ money(detail.totalAmount) }}</b>
        </div>

        <div class="kv-grid">
          <div><span>服务日期</span><b>{{ timeText }}</b></div>
          <div><span>计费</span><b>¥{{ money(detail.unitPrice) }} × {{ detail.days }} {{ detail.serviceType === 'BOARDING' ? '天' : '次' }}</b></div>
          <div><span>寄养场所</span><b>{{ detail.venueName || '—' }}</b></div>
          <div><span>场所地址</span><b>{{ detail.venueAddress || '—' }}</b></div>
          <div><span>宠物主人</span><b>{{ detail.ownerName || '—' }} · {{ detail.ownerPhone || detail.ownerEmail || '—' }}</b></div>
          <div><span>服务人员</span><b>{{ detail.providerName || '—' }} · {{ detail.providerPhone || detail.providerEmail || '—' }}</b></div>
          <div><span>支付渠道</span><b>{{ detail.payChannel || '—' }}</b></div>
          <div><span>下单时间</span><b>{{ shortTime(detail.createTime) }}</b></div>
          <div><span>支付时间</span><b>{{ shortTime(detail.paidTime) }}</b></div>
          <div><span>完成时间</span><b>{{ shortTime(detail.completeTime) }}</b></div>
        </div>

        <div class="fee-grid">
          <div><span>基础金额</span><b>¥{{ money(detail.baseAmount) }}</b></div>
          <div><span>平台服务费</span><b>¥{{ money(detail.serviceFee) }}</b></div>
          <div><span>合计</span><b class="total">¥{{ money(detail.totalAmount) }}</b></div>
        </div>

        <p v-if="detail.remark" class="remark"><AppIcon name="bell" :size="13" />{{ detail.remark }}</p>
        <p v-if="detail.cancelReason" class="remark is-danger">取消原因：{{ detail.cancelReason }}</p>
      </div>

      <template #footer>
        <div class="dlg-foot">
          <button class="btn btn-ghost" type="button" @click="detailOpen = false">关闭</button>
          <button v-if="canCancel(detail)" class="btn btn-primary" type="button" @click="cancelBooking(detail)">取消订单</button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.admin-page { display: flex; flex-direction: column; gap: 16px; }
.export-btn { margin-left: auto; }
.filter-card { padding: 16px 18px; }
.filter-row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
.filter-select { width: 140px; }
.filter-input { width: 170px; }
.filter-date { width: 260px; }
.table-card { overflow: hidden; }
.admin-table { width: 100%; }
.head-note { margin-left: auto; font-size: 12px; font-weight: 700; color: var(--ink-3); }
.order-cell strong { display: block; font-size: 12.5px; font-weight: 800; letter-spacing: 0.2px; }
.order-cell span { display: block; margin-top: 2px; font-size: 11px; color: var(--ink-3); }
.svc-cell strong { display: block; font-size: 13px; }
.svc-cell span { display: block; margin-top: 2px; font-size: 11.5px; color: var(--ink-3); }
.amount { color: var(--coral-deep); font-size: 14px; }
.pill {
  display: inline-flex; padding: 3px 9px; border-radius: 999px; font-size: 11.5px;
  font-weight: 800; background: var(--surface-warm); color: var(--ink-2);
}
.pill.is-done { background: var(--mint-soft); color: #477a3d; }
.pill.is-serving { background: var(--sky-soft); color: #2f6b93; }
.pill.is-confirm { background: var(--coral-soft); color: var(--coral-deep); }
.pill.is-cancelled, .pill.is-refunded { background: #f1e7dc; color: #9a6a45; }
.pill.is-pending, .pill.is-upcoming { background: var(--butter-soft); color: #8a5a22; }
.row-actions { display: flex; gap: 6px; flex-wrap: wrap; }
.table-btn {
  padding: 6px 10px; border-radius: 9px; font-size: 12px; font-weight: 800;
  border: 1.2px solid var(--line-strong); color: var(--ink-2); background: var(--surface);
}
.pager { padding: 12px 18px; display: flex; justify-content: flex-end; }
.dlg-head { display: flex; align-items: flex-start; justify-content: space-between; }
.dlg-head h3 { font-size: 16px; font-weight: 900; }
.dlg-head p { margin-top: 4px; font-size: 12px; color: var(--ink-3); }
.dlg-close { width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; background: var(--surface-warm); }
.rotate { transform: rotate(45deg); }
.dlg-body { display: flex; flex-direction: column; gap: 12px; }
.detail-hero {
  display: flex; justify-content: space-between; align-items: center;
  padding: 14px 16px; border-radius: 16px; background: var(--butter-faint);
}
.detail-hero strong { display: block; font-size: 15px; }
.detail-hero span { display: block; margin-top: 3px; font-size: 12px; color: var(--ink-2); }
.detail-hero b { font-size: 20px; color: var(--coral-deep); }
.kv-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.kv-grid div { padding: 9px 12px; border-radius: 11px; background: var(--surface-warm); }
.kv-grid span { display: block; font-size: 11px; color: var(--ink-3); }
.kv-grid b { display: block; margin-top: 2px; font-size: 12.5px; word-break: break-all; }
.fee-grid { display: flex; gap: 10px; padding: 10px 12px; border-radius: 12px; border: 1.5px dashed var(--line-strong); }
.fee-grid div { flex: 1; }
.fee-grid span { display: block; font-size: 11px; color: var(--ink-3); }
.fee-grid b { display: block; margin-top: 2px; font-size: 14px; }
.fee-grid .total { color: var(--coral-deep); }
.remark {
  display: flex; gap: 6px; font-size: 12px; line-height: 1.6; color: var(--ink-2);
  padding: 10px 12px; background: var(--surface-warm); border-radius: 11px;
}
.remark.is-danger { background: #fbe3dd; color: #b4512f; }
.dlg-foot { display: flex; justify-content: flex-end; gap: 10px; }
</style>
