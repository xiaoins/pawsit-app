<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  createService,
  deleteService,
  getProviders,
  getServices,
  getVenues,
  updateService,
} from '@/api/admin'
import AppIcon from '@/components/AppIcon.vue'
import { SERVICE_TYPE_TEXT, money } from '@/utils/admin'

const loading = ref(false)
const rows = ref([])
const total = ref(0)
const providers = ref([])
const venues = ref([])
const query = reactive({ type: '', providerId: '', status: '', page: 1, size: 10 })

const dialogOpen = ref(false)
const saving = ref(false)
const editingId = ref(null)
const form = reactive({
  providerId: null,
  venueId: null,
  type: 'BOARDING',
  name: '',
  description: '',
  price: 50,
  durationMinutes: 60,
  maxPets: 1,
  status: 'ON',
})

const providerVenues = computed(() => venues.value.filter((v) => v.providerId === form.providerId))

function providerLabel(id) {
  const p = providers.value.find((x) => x.userId === id)
  return p ? p.realName || p.nickname || `#${id}` : `#${id}`
}
function venueLabel(id) {
  return venues.value.find((v) => v.id === id)?.name || '—'
}

async function load() {
  loading.value = true
  try {
    const page = await getServices({
      type: query.type,
      providerId: query.providerId || undefined,
      status: query.status,
      page: query.page,
      size: query.size,
    })
    rows.value = page.records ?? []
    total.value = page.total ?? 0
  } catch (err) {
    ElMessage.error(err.message || '服务项目加载失败')
  } finally {
    loading.value = false
  }
}

function search() {
  query.page = 1
  load()
}
function reset() {
  query.type = ''
  query.providerId = ''
  query.status = ''
  query.page = 1
  load()
}

function openCreate() {
  editingId.value = null
  form.providerId = providers.value[0]?.userId ?? null
  form.venueId = providerVenues.value[0]?.id ?? null
  form.type = 'BOARDING'
  form.name = ''
  form.description = ''
  form.price = 50
  form.durationMinutes = 60
  form.maxPets = 1
  form.status = 'ON'
  dialogOpen.value = true
}

function openEdit(row) {
  editingId.value = row.id
  form.providerId = row.providerId
  form.venueId = row.venueId
  form.type = row.type
  form.name = row.name
  form.description = row.description || ''
  form.price = Number(row.price)
  form.durationMinutes = row.durationMinutes ?? 60
  form.maxPets = row.maxPets ?? 1
  form.status = row.status
  dialogOpen.value = true
}

async function submit() {
  if (!form.providerId || !form.name.trim()) {
    ElMessage.warning('请选择服务人员并填写服务名称')
    return
  }
  if (form.type === 'BOARDING' && !form.venueId) {
    ElMessage.warning('寄养服务必须选择场所')
    return
  }
  saving.value = true
  try {
    const payload = {
      ...form,
      venueId: form.venueId || null,
      price: Number(form.price),
      durationMinutes: Number(form.durationMinutes),
      maxPets: Number(form.maxPets),
    }
    if (editingId.value) {
      await updateService(editingId.value, payload)
      ElMessage.success('服务项目已更新')
    } else {
      await createService(payload)
      ElMessage.success('服务项目已创建')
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
      `确认删除服务「${row.name}」？有进行中订单时会被拒绝，可改为下架。`,
      '删除服务项目',
      { confirmButtonText: '确认删除', cancelButtonText: '取消', type: 'warning' },
    )
  } catch {
    return
  }
  try {
    await deleteService(row.id)
    ElMessage.success('服务项目已删除')
    await load()
  } catch (err) {
    ElMessage.error(err.message || '删除失败')
  }
}

onMounted(async () => {
  await load()
  try {
    const [pPage, vPage] = await Promise.all([
      getProviders({ auditStatus: 'APPROVED', size: 100 }),
      getVenues({ size: 200 }),
    ])
    providers.value = pPage.records ?? []
    venues.value = vPage.records ?? []
  } catch {
    providers.value = []
    venues.value = []
  }
})
</script>

<template>
  <div class="admin-page fade-rise">
    <header class="human-page-head">
      <div>
        <h1>服务项目</h1>
        <p>管理员维护全平台寄养、上门喂养与遛狗服务</p>
      </div>
      <span class="head-count">共 {{ total }} 个服务</span>
      <button class="btn btn-primary btn-sm" type="button" @click="openCreate">
        <AppIcon name="plus" :size="15" />新增服务
      </button>
    </header>

    <section class="page-card filter-card">
      <div class="filter-row">
        <el-select v-model="query.type" class="filter-select" placeholder="全部类型" clearable @change="search">
          <el-option label="寄养" value="BOARDING" />
          <el-option label="上门喂养" value="HOME_FEEDING" />
          <el-option label="遛狗" value="DOG_WALK" />
        </el-select>
        <el-select v-model="query.providerId" class="filter-select" placeholder="全部服务人员" clearable @change="search">
          <el-option v-for="p in providers" :key="p.userId" :label="p.realName || p.nickname" :value="p.userId" />
        </el-select>
        <el-select v-model="query.status" class="filter-select" placeholder="全部状态" clearable @change="search">
          <el-option label="上架" value="ON" />
          <el-option label="下架" value="OFF" />
        </el-select>
        <button class="btn btn-primary btn-sm" type="button" @click="search">
          <AppIcon name="search" :size="15" />查询
        </button>
        <button class="btn btn-ghost btn-sm" type="button" @click="reset">重置</button>
      </div>
    </section>

    <section class="page-card table-card">
      <div class="card-head is-butter">
        <span class="head-icon"><AppIcon name="paw" :size="17" /></span>
        <h3>服务列表</h3>
      </div>
      <el-table v-loading="loading" :data="rows" class="admin-table" row-key="id">
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column label="服务" min-width="170">
          <template #default="{ row }">
            <div class="svc-cell">
              <strong>{{ row.name }}</strong>
              <span>{{ SERVICE_TYPE_TEXT[row.type] || row.type }} · {{ row.unit === 'DAY' ? '按天' : '按次' }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="服务人员" width="130">
          <template #default="{ row }">{{ providerLabel(row.providerId) }}</template>
        </el-table-column>
        <el-table-column label="场所" width="150">
          <template #default="{ row }">{{ row.venueId ? venueLabel(row.venueId) : '—' }}</template>
        </el-table-column>
        <el-table-column label="价格" width="110">
          <template #default="{ row }">¥{{ money(row.price) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <span class="pill" :class="row.status === 'ON' ? 'is-on' : 'is-off'">
              {{ row.status === 'ON' ? '上架' : '下架' }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <div class="row-actions">
              <button class="table-btn" type="button" @click="openEdit(row)">编辑</button>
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

    <el-dialog v-model="dialogOpen" width="540px" align-center :show-close="false">
      <template #header>
        <div class="dlg-head">
          <div>
            <h3>{{ editingId ? '编辑服务项目' : '新增服务项目' }}</h3>
            <p>寄养必须绑定所属服务人员的场所</p>
          </div>
          <button class="dlg-close" type="button" @click="dialogOpen = false">
            <AppIcon name="plus" :size="16" class="rotate" />
          </button>
        </div>
      </template>
      <div class="dlg-form">
        <label class="dlg-field">
          <span>所属服务人员</span>
          <el-select v-model="form.providerId" placeholder="选择服务人员">
            <el-option
              v-for="p in providers"
              :key="p.userId"
              :label="`${p.realName || p.nickname}（#${p.userId}）`"
              :value="p.userId"
            />
          </el-select>
        </label>
        <label class="dlg-field">
          <span>服务场所（寄养必填）</span>
          <el-select v-model="form.venueId" clearable placeholder="上门服务可不填">
            <el-option v-for="v in providerVenues" :key="v.id" :label="v.name" :value="v.id" />
          </el-select>
        </label>
        <div class="dlg-row">
          <label class="dlg-field"><span>类型</span>
            <el-select v-model="form.type" @change="form.venueId = null">
              <el-option label="寄养" value="BOARDING" />
              <el-option label="上门喂养" value="HOME_FEEDING" />
              <el-option label="遛狗" value="DOG_WALK" />
            </el-select>
          </label>
          <label class="dlg-field"><span>状态</span>
            <el-select v-model="form.status">
              <el-option label="上架" value="ON" />
              <el-option label="下架" value="OFF" />
            </el-select>
          </label>
        </div>
        <label class="dlg-field"><span>服务名称</span><el-input v-model="form.name" /></label>
        <div class="dlg-row">
          <label class="dlg-field"><span>价格（元）</span><el-input v-model.number="form.price" /></label>
          <label class="dlg-field"><span>单次时长（分钟）</span><el-input v-model.number="form.durationMinutes" /></label>
          <label class="dlg-field"><span>最多宠物数</span><el-input v-model.number="form.maxPets" /></label>
        </div>
        <label class="dlg-field"><span>服务说明</span><el-input v-model="form.description" type="textarea" :rows="3" /></label>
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
.filter-select { width: 150px; }
.table-card { overflow: hidden; }
.admin-table { width: 100%; }
.svc-cell strong { display: block; font-size: 13px; }
.svc-cell span { display: block; margin-top: 2px; font-size: 11.5px; color: var(--ink-3); }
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
.pager { padding: 12px 18px; display: flex; justify-content: flex-end; }
.dlg-head { display: flex; align-items: flex-start; justify-content: space-between; }
.dlg-head h3 { font-size: 16px; font-weight: 900; }
.dlg-head p { margin-top: 4px; font-size: 12px; color: var(--ink-3); }
.dlg-close { width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; background: var(--surface-warm); }
.rotate { transform: rotate(45deg); }
.dlg-form { display: flex; flex-direction: column; gap: 12px; }
.dlg-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.dlg-field { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 700; color: var(--ink-2); }
.dlg-foot { display: flex; justify-content: flex-end; gap: 10px; }
</style>
