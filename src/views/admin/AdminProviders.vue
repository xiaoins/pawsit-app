<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { auditProvider, deleteUser, getProviders } from '@/api/admin'
import AppIcon from '@/components/AppIcon.vue'
import { AUDIT_TEXT, AUDIT_TONE, money, shortTime } from '@/utils/admin'

const loading = ref(false)
const rows = ref([])
const total = ref(0)
const query = reactive({ auditStatus: '', keyword: '', page: 1, size: 10 })

const dialogOpen = ref(false)
const current = ref(null)
const remark = ref('')
const saving = ref(false)

async function load() {
  loading.value = true
  try {
    const page = await getProviders({
      auditStatus: query.auditStatus,
      keyword: query.keyword.trim(),
      page: query.page,
      size: query.size,
    })
    rows.value = page.records ?? []
    total.value = page.total ?? 0
  } catch (err) {
    ElMessage.error(err.message || '服务人员加载失败')
  } finally {
    loading.value = false
  }
}

function search() {
  query.page = 1
  load()
}

function reset() {
  query.auditStatus = ''
  query.keyword = ''
  query.page = 1
  load()
}

async function removeProvider(row) {
  try {
    await ElMessageBox.confirm(
      `确认删除服务人员「${row.realName || row.nickname}」？存在场所、服务或订单时会被拒绝，可改为禁用。`,
      '删除服务人员',
      { confirmButtonText: '确认删除', cancelButtonText: '取消', type: 'warning' },
    )
  } catch {
    return
  }
  try {
    await deleteUser(row.userId)
    ElMessage.success('服务人员已删除')
    await load()
  } catch (err) {
    ElMessage.error(err.message || '删除失败')
  }
}

function openAudit(row) {
  current.value = row
  remark.value = ''
  dialogOpen.value = true
}

async function submit(action) {
  if (!current.value) return
  saving.value = true
  try {
    await auditProvider(current.value.userId, { action, remark: remark.value.trim() })
    ElMessage.success(action === 'APPROVE' ? '已通过审核' : '已驳回')
    dialogOpen.value = false
    await load()
  } catch (err) {
    ElMessage.error(err.message || '审核失败')
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="admin-page fade-rise">
    <header class="human-page-head">
      <div>
        <h1>服务人员审核</h1>
        <p>审核通过后才能发布寄养场所与服务项目</p>
      </div>
      <span class="head-count">共 {{ total }} 位</span>
      <router-link class="btn btn-primary btn-sm" to="/admin/users">新增服务人员</router-link>
    </header>

    <section class="page-card filter-card">
      <div class="filter-row">
        <el-input
          v-model="query.keyword"
          class="filter-input"
          clearable
          placeholder="姓名 / 手机号 / 邮箱 / 服务区域"
          @keyup.enter="search"
        />
        <el-select v-model="query.auditStatus" class="filter-select" placeholder="全部审核状态" clearable @change="search">
          <el-option label="待审核" value="PENDING" />
          <el-option label="已通过" value="APPROVED" />
          <el-option label="已驳回" value="REJECTED" />
        </el-select>
        <button class="btn btn-primary btn-sm" type="button" @click="search">
          <AppIcon name="search" :size="15" />查询
        </button>
        <button class="btn btn-ghost btn-sm" type="button" @click="reset">重置</button>
      </div>
    </section>

    <section class="page-card table-card">
      <div class="card-head is-sky">
        <span class="head-icon"><AppIcon name="shield" :size="17" /></span>
        <h3>审核列表</h3>
      </div>
      <el-table v-loading="loading" :data="rows" class="admin-table" row-key="userId">
        <el-table-column label="服务人员" min-width="170">
          <template #default="{ row }">
            <div class="user-cell">
              <span class="user-avatar">{{ (row.realName || row.nickname || '?').slice(0, 1) }}</span>
              <div>
                <strong>{{ row.realName || row.nickname || '未填写姓名' }}</strong>
                <span>{{ row.phone || row.email || '—' }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="serviceArea" label="服务区域" min-width="130" show-overflow-tooltip />
        <el-table-column label="从业年限" width="95">
          <template #default="{ row }">{{ row.experienceYears ?? 0 }} 年</template>
        </el-table-column>
        <el-table-column label="评分" width="90">
          <template #default="{ row }">{{ money(row.ratingAvg) }}</template>
        </el-table-column>
        <el-table-column label="完成单" width="85">
          <template #default="{ row }">{{ row.orderCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="审核状态" width="110">
          <template #default="{ row }">
            <span class="pill" :class="`audit-${AUDIT_TONE[row.auditStatus]}`">
              {{ AUDIT_TEXT[row.auditStatus] || row.auditStatus }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="提交时间" width="160">
          <template #default="{ row }">{{ shortTime(row.createTime) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <div class="row-actions">
              <button class="table-btn is-ok" type="button" @click="openAudit(row)">审核</button>
              <button class="table-btn is-danger" type="button" @click="removeProvider(row)">删除</button>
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
            <h3>服务人员审核</h3>
            <p v-if="current">{{ current.realName || current.nickname }} · {{ current.phone || current.email }}</p>
          </div>
          <button class="dlg-close" type="button" @click="dialogOpen = false">
            <AppIcon name="plus" :size="16" class="rotate" />
          </button>
        </div>
      </template>
      <div v-if="current" class="dlg-body">
        <div class="kv-grid">
          <div><span>服务区域</span><b>{{ current.serviceArea || '—' }}</b></div>
          <div><span>从业年限</span><b>{{ current.experienceYears ?? 0 }} 年</b></div>
          <div><span>评分</span><b>{{ money(current.ratingAvg) }}（{{ current.ratingCount ?? 0 }} 条）</b></div>
          <div><span>完成订单</span><b>{{ current.orderCount ?? 0 }} 单</b></div>
        </div>
        <p class="intro">{{ current.intro || '未填写个人介绍' }}</p>
        <div class="cert" v-if="current.certifications">资质：{{ current.certifications }}</div>
        <el-input v-model="remark" type="textarea" :rows="3" resize="none" placeholder="审核备注（驳回时建议填写原因）" />
      </div>
      <template #footer>
        <div class="dlg-foot">
          <button class="btn btn-ghost" type="button" :disabled="saving" @click="submit('REJECT')">驳回</button>
          <button class="btn btn-primary" type="button" :disabled="saving" @click="submit('APPROVE')">通过审核</button>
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
.filter-input { width: 230px; }
.filter-select { width: 160px; }
.table-card { overflow: hidden; }
.admin-table { width: 100%; }
.user-cell { display: flex; align-items: center; gap: 10px; }
.user-avatar {
  width: 34px; height: 34px; border-radius: 11px; display: grid; place-items: center;
  background: var(--sky-soft); color: #2f6b93; font-weight: 900; flex: none;
}
.user-cell strong { display: block; font-size: 13px; }
.user-cell span { display: block; font-size: 11.5px; color: var(--ink-3); }
.pill {
  display: inline-flex; padding: 3px 9px; border-radius: 999px; font-size: 11.5px;
  font-weight: 800; background: var(--surface-warm); color: var(--ink-2);
}
.pill.audit-approved { background: var(--mint-soft); color: #477a3d; }
.pill.audit-pending { background: var(--butter-soft); color: #8a5a22; }
.pill.audit-rejected { background: #fbe3dd; color: #b4512f; }
.row-actions { display: flex; gap: 6px; flex-wrap: wrap; }
.table-btn {
  padding: 6px 10px; border-radius: 9px; font-size: 12px; font-weight: 800;
  border: 1.2px solid var(--line-strong); color: #477a3d; background: #f2faf0; border-color: #cbe4c4;
}
.pager { padding: 12px 18px; display: flex; justify-content: flex-end; }
.dlg-head { display: flex; align-items: flex-start; justify-content: space-between; }
.dlg-head h3 { font-size: 16px; font-weight: 900; }
.dlg-head p { margin-top: 4px; font-size: 12px; color: var(--ink-3); }
.dlg-close { width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; background: var(--surface-warm); }
.rotate { transform: rotate(45deg); }
.dlg-body { display: flex; flex-direction: column; gap: 12px; }
.kv-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.kv-grid div { padding: 10px 12px; border-radius: 12px; background: var(--surface-warm); }
.kv-grid span { display: block; font-size: 11px; color: var(--ink-3); }
.kv-grid b { display: block; margin-top: 3px; font-size: 13px; }
.intro { font-size: 12.5px; line-height: 1.6; color: var(--ink-2); padding: 10px 12px; background: var(--surface-warm); border-radius: 12px; }
.cert { font-size: 11.5px; color: var(--ink-3); word-break: break-all; }
.dlg-foot { display: flex; justify-content: flex-end; gap: 10px; }
</style>
