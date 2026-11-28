<script setup>
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getStatistics } from '@/api/admin'
import AppIcon from '@/components/AppIcon.vue'
import { BOOKING_STATUS_TEXT, bookingStatusTone, money } from '@/utils/admin'

const loading = ref(true)
const stats = ref(null)

const cards = computed(() => [
  { label: '注册用户', value: stats.value?.userCount ?? 0, icon: 'users', tone: 'butter', foot: `宠主 ${stats.value?.ownerCount ?? 0} 位` },
  { label: '服务人员', value: stats.value?.providerCount ?? 0, icon: 'shield', tone: 'sky', foot: `待审核 ${stats.value?.pendingAuditCount ?? 0} 位` },
  { label: '订单总数', value: stats.value?.orderCount ?? 0, icon: 'cart', tone: 'coral', foot: `今日 ${stats.value?.todayOrderCount ?? 0} 单` },
  { label: '已完成订单', value: stats.value?.completedOrderCount ?? 0, icon: 'check', tone: 'mint', foot: '服务闭环' },
  { label: '平台成交额', value: `¥${money(stats.value?.gmv)}`, icon: 'star', tone: 'butter', foot: '待确认 + 已完成' },
])

const distribution = computed(() => {
  const map = stats.value?.statusDistribution ?? {}
  const rows = Object.entries(BOOKING_STATUS_TEXT).map(([key, label]) => ({
    key,
    label,
    tone: bookingStatusTone(key),
    count: map[key] ?? 0,
  }))
  const max = Math.max(...rows.map((r) => r.count), 1)
  return rows.map((r) => ({ ...r, percent: Math.round((r.count / max) * 100) }))
})

const pendingCount = computed(() => stats.value?.pendingAuditCount ?? 0)

async function load() {
  loading.value = true
  try {
    stats.value = await getStatistics()
  } catch (err) {
    ElMessage.error(err.message || '统计数据加载失败')
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="admin-page fade-rise">
    <header class="human-page-head">
      <div>
        <h1>运营概览</h1>
        <p>平台用户、订单与审核数据实时汇总</p>
      </div>
      <span class="head-badge">
        <AppIcon name="shield" :size="15" />
        管理员视图
      </span>
    </header>

    <div v-loading="loading" class="dash-body">
      <section class="stat-grid">
        <div v-for="c in cards" :key="c.label" class="stat-card">
          <span class="stat-ico" :class="`is-${c.tone}`"><AppIcon :name="c.icon" :size="20" /></span>
          <div class="stat-main">
            <b>{{ c.value }}</b>
            <span>{{ c.label }}</span>
            <small>{{ c.foot }}</small>
          </div>
        </div>
      </section>

      <div class="dash-grid">
        <section class="page-card">
          <div class="card-head is-butter">
            <span class="head-icon"><AppIcon name="calendar" :size="17" /></span>
            <h3>订单状态分布</h3>
            <span class="head-note">共 {{ stats?.orderCount ?? 0 }} 单</span>
          </div>
          <ul class="dist-list">
            <li v-for="row in distribution" :key="row.key" class="dist-row">
              <span class="dist-label">{{ row.label }}</span>
              <div class="dist-track">
                <span :class="`tone-${row.tone}`" :style="{ width: `${row.percent}%` }"></span>
              </div>
              <b class="dist-count">{{ row.count }}</b>
            </li>
          </ul>
        </section>

        <section class="page-card">
          <div class="card-head is-mint">
            <span class="head-icon"><AppIcon name="bell" :size="17" /></span>
            <h3>待办与快捷入口</h3>
          </div>
          <div class="todo-body">
            <router-link to="/admin/providers" class="todo-item">
              <span class="todo-ico is-coral"><AppIcon name="shield" :size="18" /></span>
              <div>
                <strong>服务人员审核</strong>
                <span>{{ pendingCount }} 位待审核</span>
              </div>
              <AppIcon name="arrow-right" :size="14" />
            </router-link>
            <router-link to="/admin/orders" class="todo-item">
              <span class="todo-ico is-sky"><AppIcon name="cart" :size="18" /></span>
              <div>
                <strong>订单管理</strong>
                <span>查询记录、筛选并导出 Excel</span>
              </div>
              <AppIcon name="arrow-right" :size="14" />
            </router-link>
            <router-link to="/admin/users" class="todo-item">
              <span class="todo-ico is-butter"><AppIcon name="users" :size="18" /></span>
              <div>
                <strong>用户管理</strong>
                <span>启用或禁用异常账号</span>
              </div>
              <AppIcon name="arrow-right" :size="14" />
            </router-link>
            <router-link to="/admin/venues" class="todo-item">
              <span class="todo-ico is-mint"><AppIcon name="location" :size="18" /></span>
              <div>
                <strong>场所管理</strong>
                <span>关闭违规或异常寄养场所</span>
              </div>
              <AppIcon name="arrow-right" :size="14" />
            </router-link>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.admin-page {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.head-badge {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 999px;
  background: var(--surface);
  border: 1.5px solid var(--line);
  font-size: 12px;
  font-weight: 800;
  color: var(--ink-2);
}

.dash-body {
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-height: 240px;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 14px;
}

.stat-card {
  display: flex;
  gap: 12px;
  padding: 18px;
  border-radius: 22px;
  background: var(--surface);
  border: 1.5px solid var(--line);
  box-shadow: var(--shadow-card);
  min-width: 0;
}

.stat-ico {
  width: 40px;
  height: 40px;
  border-radius: 13px;
  display: grid;
  place-items: center;
  flex: none;
}
.stat-ico.is-butter { background: var(--butter-soft); color: #8a5a22; }
.stat-ico.is-sky { background: var(--sky-soft); color: #2f6b93; }
.stat-ico.is-coral { background: var(--coral-soft); color: var(--coral-deep); }
.stat-ico.is-mint { background: var(--mint-soft); color: #477a3d; }

.stat-main {
  min-width: 0;
}
.stat-main b {
  display: block;
  font-size: 24px;
  font-weight: 900;
  letter-spacing: 0.2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.stat-main span {
  display: block;
  margin-top: 2px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink-2);
}
.stat-main small {
  display: block;
  margin-top: 3px;
  font-size: 11px;
  color: var(--ink-3);
}

.dash-grid {
  display: grid;
  grid-template-columns: 1.15fr 0.85fr;
  gap: 16px;
}

.head-note {
  margin-left: auto;
  font-size: 12px;
  font-weight: 700;
  color: var(--ink-3);
}

.dist-list {
  list-style: none;
  padding: 16px 20px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.dist-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.dist-label {
  width: 76px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink-2);
  flex: none;
}

.dist-track {
  flex: 1;
  height: 10px;
  border-radius: 999px;
  background: var(--surface-warm);
  border: 1px solid var(--line);
  overflow: hidden;
}

.dist-track span {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--butter-deep);
  transition: width 0.4s ease;
}
.dist-track .tone-done { background: var(--mint-deep); }
.dist-track .tone-serving { background: var(--sky); }
.dist-track .tone-confirm { background: var(--coral); }
.dist-track .tone-cancelled,
.dist-track .tone-refunded { background: #d8c3ad; }

.dist-count {
  width: 34px;
  text-align: right;
  font-size: 12.5px;
  color: var(--ink-2);
}

.todo-body {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.todo-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 14px;
  color: var(--ink);
  transition: background 0.15s ease;
}

.todo-item:hover {
  background: var(--surface-warm);
}

.todo-item div {
  flex: 1;
  min-width: 0;
}

.todo-item strong {
  display: block;
  font-size: 13px;
}

.todo-item span {
  display: block;
  margin-top: 2px;
  font-size: 11.5px;
  color: var(--ink-3);
}

.todo-ico {
  width: 36px;
  height: 36px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  flex: none;
}
.todo-ico.is-coral { background: var(--coral-soft); color: var(--coral-deep); }
.todo-ico.is-sky { background: var(--sky-soft); color: #2f6b93; }
.todo-ico.is-butter { background: var(--butter-soft); color: #8a5a22; }
.todo-ico.is-mint { background: var(--mint-soft); color: #477a3d; }

@media (max-width: 1360px) {
  .stat-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .dash-grid {
    grid-template-columns: 1fr;
  }
}
</style>
