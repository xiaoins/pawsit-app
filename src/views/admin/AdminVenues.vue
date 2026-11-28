<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  createVenue,
  deleteVenue,
  getProviders,
  getVenues,
  setVenueStatus,
  updateVenue,
} from '@/api/admin'
import AppIcon from '@/components/AppIcon.vue'
import { shortTime } from '@/utils/admin'

const loading = ref(false)
const rows = ref([])
const total = ref(0)
const providers = ref([])
const query = reactive({ keyword: '', status: '', page: 1, size: 10 })

const dialogOpen = ref(false)
const saving = ref(false)
const editingId = ref(null)
const form = reactive({
  providerId: null,
  name: '',
  city: '上海',
  address: '',
  capacity: 5,
  facilities: '',
  description: '',
  status: 'OPEN',
})

async function load() {
  loading.value = true
  try {
    const page = await getVenues({
      keyword: query.keyword.trim(),
      status: query.status,
      page: query.page,
      size: query.size,
    })
    rows.value = page.records ?? []
    total.value = page.total ?? 0
  } catch (err) {
    ElMessage.error(err.message || '场所加载失败')
  } finally {
    loading.value = false
  }
}

function search() {
  query.page = 1
  load()
}

function reset() {
  query.keyword = ''
  query.status = ''
  query.page = 1
  load()
}

function providerLabel(id) {
  const p = providers.value.find((x) => x.userId === id)
  return p ? p.realName || p.nickname || `#${id}` : `#${id}`
}

function openCreate() {
  editingId.value = null
  form.providerId = providers.value[0]?.userId ?? null
  form.name = ''
  form.city = '上海'
  form.address = ''
  form.capacity = 5
  form.facilities = ''
  form.description = ''
  form.status = 'OPEN'
  dialogOpen.value = true
}

function openEdit(row) {
  editingId.value = row.id
  form.providerId = row.providerId
  form.name = row.name
  form.city = row.city
  form.address = row.address
  form.capacity = row.capacity ?? 5
  form.facilities = row.facilities || ''
  form.description = row.description || ''
  form.status = row.status
  dialogOpen.value = true
}

async function submit() {
  if (!form.providerId || !form.name.trim() || !form.address.trim()) {
    ElMessage.warning('请填写所属服务人员、名称和地址')
    return
  }
  saving.value = true
  try {
    if (editingId.value) {
      await updateVenue(editingId.value, { ...form })
      ElMessage.success('场所已更新')
    } else {
      await createVenue({ ...form })
      ElMessage.success('场所已创建')
    }
    dialogOpen.value = false
    await load()
  } catch (err) {
    ElMessage.error(err.message || '保存失败')
  } finally {
    saving.value = false
  }
}

async function remove(row) {
  try {
    await ElMessageBox.confirm(
      `确认删除场所「${row.name}」？有服务项目或进行中订单时会被拒绝。`,
      '删除场所',
      { confirmButtonText: '确认删除', cancelButtonText: '取消', type: 'warning' },
    )
  } catch {
    return
  }
  try {
    await deleteVenue(row.id)
    ElMessage.success('场所已删除')
    await load()
  } catch (err) {
    ElMessage.error(err.message || '删除失败')
  }
}

async function toggle(row) {
  const next = row.status === 'OPEN' ? 'CLOSED' : 'OPEN'
  try {
    await ElMessageBox.confirm(
      next === 'CLOSED'
        ? `关闭「${row.name}」后，该场所将不能被预约，确认关闭？`
        : `确认重新开放「${row.name}」？`,
      next === 'CLOSED' ? '关闭场所' : '开放场所',
      { confirmButtonText: '确认', cancelButtonText: '取消', type: next === 'CLOSED' ? 'warning' : 'info' },
    )
  } catch {
    return
  }
  try {
    await setVenueStatus(row.id, next)
    ElMessage.success(next === 'CLOSED' ? '场所已关闭' : '场所已开放')
    await load()
  } catch (err) {
    ElMessage.error(err.message || '操作失败')
  }
}

onMounted(async () => {
  await load()
  try {
    const page = await getProviders({ auditStatus: 'APPROVED', size: 100 })
    providers.value = page.records ?? []
  } catch {
    providers.value = []
  }
})
</script>

<template>
  <div class="admin-page fade-rise">
    <header class="human-page-head">
      <div>
        <h1>场所管理</h1>
        <p>新增、编辑、删除寄养场所，或关闭异常场所</p>
      </div>
      <span class="head-count">共 {{ total }} 个场所</span>
      <button class="btn btn-primary btn-sm" type="button" @click="openCreate">
        <AppIcon name="plus" :size="15" />新增场所
      </button>
    </header>

    <section class="page-card filter-card">
      <div class="filter-row">
        <el-input
          v-model="query.keyword"
          class="filter-input"
          clearable
          placeholder="场所名称 / 城市 / 地址"
          @keyup.enter="search"
        />
        <el-select v-model="query.status" class="filter-select" placeholder="全部状态" clearable @change="search">
          <el-option label="营业中" value="OPEN" />
          <el-option label="已关闭" value="CLOSED" />
        </el-select>
        <button class="btn btn-primary btn-sm" type="button" @click="search">
          <AppIcon name="search" :size="15" />查询
        </button>
        <button class="btn btn-ghost btn-sm" type="button" @click="reset">重置</button>
      </div>
    </section>

    <section class="page-card table-card">
      <div class="card-head is-mint">
        <span class="head-icon"><AppIcon name="location" :size="17" /></span>
        <h3>场所列表</h3>
      </div>
      <el-table v-loading="loading" :data="rows" class="admin-table" row-key="id">
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column label="场所" min-width="200">
          <template #default="{ row }">
            <div class="venue-cell">
              <strong>{{ row.name }}</strong>
              <span>{{ row.city }} · {{ row.address }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="服务人员" width="130">
          <template #default="{ row }">{{ providerLabel(row.providerId) }}</template>
        </el-table-column>
        <el-table-column label="可容纳" width="90">
          <template #default="{ row }">{{ row.capacity }} 只</template>
        </el-table-column>
        <el-table-column label="设施" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ row.facilities || '—' }}</template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <span class="pill" :class="row.status === 'OPEN' ? 'is-on' : 'is-off'">
              {{ row.status === 'OPEN' ? '营业中' : '已关闭' }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" width="160">
          <template #default="{ row }">{{ shortTime(row.createTime) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="210" fixed="right">
          <template #default="{ row }">
            <div class="row-actions">
              <button class="table-btn" type="button" @click="openEdit(row)">编辑</button>
              <button
                class="table-btn"
                :class="row.status === 'OPEN' ? 'is-danger' : 'is-ok'"
                type="button"
                @click="toggle(row)"
              >
                {{ row.status === 'OPEN' ? '关闭' : '开放' }}
              </button>
              <button class="table-btn is-danger" type="button" @click="remove(row)">删除</button>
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

    <el-dialog v-model="dialogOpen" width="520px" align-center :show-close="false">
      <template #header>
        <div class="dlg-head">
          <div>
            <h3>{{ editingId ? '编辑场所' : '新增场所' }}</h3>
            <p>场所必须归属于已审核通过的服务人员</p>
          </div>
          <button class="dlg-close" type="button" @click="dialogOpen = false">
            <AppIcon name="plus" :size="16" class="rotate" />
          </button>
        </div>
      </template>
      <div class="dlg-form">
        <label class="dlg-field">
          <span>所属服务人员</span>
          <el-select v-model="form.providerId" :disabled="Boolean(editingId)" placeholder="选择服务人员">
            <el-option
              v-for="p in providers"
              :key="p.userId"
              :label="`${p.realName || p.nickname}（#${p.userId}）`"
              :value="p.userId"
            />
          </el-select>
        </label>
        <div class="dlg-row">
          <label class="dlg-field"><span>场所名称</span><el-input v-model="form.name" /></label>
          <label class="dlg-field"><span>城市</span><el-input v-model="form.city" /></label>
        </div>
        <label class="dlg-field"><span>详细地址</span><el-input v-model="form.address" /></label>
        <div class="dlg-row">
          <label class="dlg-field"><span>可容纳数量</span><el-input v-model.number="form.capacity" /></label>
          <label class="dlg-field"><span>状态</span>
            <el-select v-model="form.status">
              <el-option label="营业中" value="OPEN" />
              <el-option label="已关闭" value="CLOSED" />
            </el-select>
          </label>
        </div>
        <label class="dlg-field"><span>设施（逗号分隔）</span><el-input v-model="form.facilities" /></label>
        <label class="dlg-field"><span>介绍</span><el-input v-model="form.description" type="textarea" :rows="3" /></label>
      </div>
      <template #footer>
        <div class="dlg-foot">
          <button class="btn btn-ghost" type="button" @click="dialogOpen = false">取消</button>
          <button class="btn btn-primary" type="button" :disabled="saving" @click="submit">保存</button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.admin-page { display: flex; flex-direction: column; gap: 16px; }
.head-count {
  margin-left: auto; padding: 8px 14px; border-radius: 999px; background: var(--surface);
  border: 1.5px solid var(--line); font-size: 12px; font-weight: 800; color: var(--ink-2);
}
.filter-card { padding: 16px 18px; }
.filter-row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
.filter-input { width: 260px; }
.filter-select { width: 140px; }
.table-card { overflow: hidden; }
.admin-table { width: 100%; }
.venue-cell strong { display: block; font-size: 13px; }
.venue-cell span { display: block; margin-top: 2px; font-size: 11.5px; color: var(--ink-3); }
.pill {
  display: inline-flex; padding: 3px 9px; border-radius: 999px; font-size: 11.5px;
  font-weight: 800; background: var(--surface-warm); color: var(--ink-2);
}
.pill.is-on { background: var(--mint-soft); color: #477a3d; }
.pill.is-off { background: #f1e7dc; color: #9a6a45; }
.row-actions { display: flex; gap: 6px; flex-wrap: wrap; }
.table-btn {
  padding: 5px 9px; border-radius: 8px; font-size: 12px; font-weight: 800;
  border: 1.2px solid var(--line-strong); color: var(--ink-2); background: var(--surface);
}
.table-btn.is-danger { color: #b4512f; background: #fff5f1; border-color: #f3c7b8; }
.table-btn.is-ok { color: #477a3d; background: #f2faf0; border-color: #cbe4c4; }
.pager { padding: 12px 18px; display: flex; justify-content: flex-end; }
.dlg-head { display: flex; align-items: flex-start; justify-content: space-between; }
.dlg-head h3 { font-size: 16px; font-weight: 900; }
.dlg-head p { margin-top: 4px; font-size: 12px; color: var(--ink-3); }
.dlg-close { width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; background: var(--surface-warm); }
.rotate { transform: rotate(45deg); }
.dlg-form { display: flex; flex-direction: column; gap: 12px; }
.dlg-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.dlg-field { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 700; color: var(--ink-2); }
.dlg-foot { display: flex; justify-content: flex-end; gap: 10px; }
</style>
