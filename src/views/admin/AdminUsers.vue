<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { createUser, deleteUser, getUsers, setUserStatus, updateUser } from '@/api/admin'
import AppIcon from '@/components/AppIcon.vue'
import { AUDIT_TEXT, AUDIT_TONE, ROLE_TEXT, shortTime } from '@/utils/admin'

const loading = ref(false)
const rows = ref([])
const total = ref(0)

const query = reactive({
  keyword: '',
  role: '',
  status: '',
  page: 1,
  size: 10,
})

const createOpen = ref(false)
const editOpen = ref(false)
const saving = ref(false)
const editingId = ref(null)
const createForm = reactive({ account: '', password: '123456', nickname: '', role: 'OWNER' })
const editForm = reactive({ nickname: '', email: '', phone: '' })

async function load() {
  loading.value = true
  try {
    const page = await getUsers({
      keyword: query.keyword.trim(),
      role: query.role,
      status: query.status,
      page: query.page,
      size: query.size,
    })
    rows.value = page.records ?? []
    total.value = page.total ?? 0
  } catch (err) {
    ElMessage.error(err.message || '用户加载失败')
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
  query.role = ''
  query.status = ''
  query.page = 1
  load()
}

function openCreate() {
  createForm.account = ''
  createForm.password = '123456'
  createForm.nickname = ''
  createForm.role = 'OWNER'
  createOpen.value = true
}

async function submitCreate() {
  if (!createForm.account.trim()) {
    ElMessage.warning('请输入手机号或邮箱')
    return
  }
  saving.value = true
  try {
    await createUser({ ...createForm, account: createForm.account.trim() })
    ElMessage.success('用户已创建')
    createOpen.value = false
    await load()
  } catch (err) {
    ElMessage.error(err.message || '创建失败')
  } finally {
    saving.value = false
  }
}

function openEdit(user) {
  editingId.value = user.id
  editForm.nickname = user.nickname || ''
  editForm.email = user.email || ''
  editForm.phone = user.phone || ''
  editOpen.value = true
}

async function submitEdit() {
  saving.value = true
  try {
    await updateUser(editingId.value, {
      nickname: editForm.nickname.trim(),
      email: editForm.email.trim() || null,
      phone: editForm.phone.trim() || null,
    })
    ElMessage.success('资料已更新')
    editOpen.value = false
    await load()
  } catch (err) {
    ElMessage.error(err.message || '修改失败')
  } finally {
    saving.value = false
  }
}

async function removeUser(user) {
  try {
    await ElMessageBox.confirm(
      `确认删除用户「${user.nickname || user.phone || user.email}」？存在宠物、订单等关联数据时会被拒绝。`,
      '删除用户',
      { confirmButtonText: '确认删除', cancelButtonText: '取消', type: 'warning' },
    )
  } catch {
    return
  }
  try {
    await deleteUser(user.id)
    ElMessage.success('用户已删除')
    await load()
  } catch (err) {
    ElMessage.error(err.message || '删除失败')
  }
}

async function toggle(user) {
  const next = user.status === 1 ? 0 : 1
  const action = next === 1 ? '启用' : '禁用'
  try {
    await ElMessageBox.confirm(
      `确认${action}用户「${user.nickname || user.phone || user.email}」？${next === 1 ? '' : '禁用后该用户已登录的会话会立即失效。'}`,
      `${action}账号`,
      { confirmButtonText: `确认${action}`, cancelButtonText: '取消', type: next === 1 ? 'info' : 'warning' },
    )
  } catch {
    return
  }
  try {
    await setUserStatus(user.id, next)
    ElMessage.success(`已${action}`)
    await load()
  } catch (err) {
    ElMessage.error(err.message || `${action}失败`)
  }
}

onMounted(load)
</script>

<template>
  <div class="admin-page fade-rise">
    <header class="human-page-head">
      <div>
        <h1>用户管理</h1>
        <p>新增、编辑、删除与启禁用平台用户</p>
      </div>
      <span class="head-count">共 {{ total }} 位用户</span>
      <button class="btn btn-primary btn-sm" type="button" @click="openCreate">
        <AppIcon name="plus" :size="15" />新增用户
      </button>
    </header>

    <section class="page-card filter-card">
      <div class="filter-row">
        <el-input
          v-model="query.keyword"
          class="filter-input"
          clearable
          placeholder="手机号 / 邮箱 / 昵称"
          @keyup.enter="search"
        />
        <el-select v-model="query.role" class="filter-select" placeholder="全部角色" clearable @change="search">
          <el-option label="宠物主人" value="OWNER" />
          <el-option label="服务人员" value="PROVIDER" />
          <el-option label="管理员" value="ADMIN" />
        </el-select>
        <el-select v-model="query.status" class="filter-select" placeholder="全部状态" clearable @change="search">
          <el-option label="启用" :value="1" />
          <el-option label="禁用" :value="0" />
        </el-select>
        <button class="btn btn-primary btn-sm" type="button" @click="search">
          <AppIcon name="search" :size="15" />查询
        </button>
        <button class="btn btn-ghost btn-sm" type="button" @click="reset">重置</button>
      </div>
    </section>

    <section class="page-card table-card">
      <div class="card-head is-butter">
        <span class="head-icon"><AppIcon name="users" :size="17" /></span>
        <h3>用户列表</h3>
      </div>
      <el-table v-loading="loading" :data="rows" class="admin-table" row-key="id">
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column label="用户" min-width="180">
          <template #default="{ row }">
            <div class="user-cell">
              <span class="user-avatar">{{ (row.nickname || row.phone || row.email || '?').slice(0, 1) }}</span>
              <div>
                <strong>{{ row.nickname || '未设置昵称' }}</strong>
                <span>{{ row.phone || row.email || '第三方账号' }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="角色" width="110">
          <template #default="{ row }">
            <span class="pill" :class="`role-${row.role.toLowerCase()}`">{{ ROLE_TEXT[row.role] || row.role }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <span class="pill" :class="row.status === 1 ? 'is-on' : 'is-off'">
              {{ row.status === 1 ? '启用' : '禁用' }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="服务人员审核" width="120">
          <template #default="{ row }">
            <span v-if="row.providerAuditStatus" class="pill" :class="`audit-${AUDIT_TONE[row.providerAuditStatus]}`">
              {{ AUDIT_TEXT[row.providerAuditStatus] || row.providerAuditStatus }}
            </span>
            <span v-else class="muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="注册时间" width="160">
          <template #default="{ row }">{{ shortTime(row.createTime) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="210" fixed="right">
          <template #default="{ row }">
            <div class="row-actions">
              <button class="table-btn" type="button" @click="openEdit(row)">编辑</button>
              <button
                class="table-btn"
                :class="row.status === 1 ? 'is-danger' : 'is-ok'"
                type="button"
                :disabled="row.role === 'ADMIN'"
                @click="toggle(row)"
              >
                {{ row.status === 1 ? '禁用' : '启用' }}
              </button>
              <button
                class="table-btn is-danger"
                type="button"
                :disabled="row.role === 'ADMIN'"
                @click="removeUser(row)"
              >
                删除
              </button>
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

    <el-dialog v-model="createOpen" width="480px" align-center :show-close="false">
      <template #header>
        <div class="dlg-head">
          <div>
            <h3>新增用户</h3>
            <p>账号可填手机号或邮箱</p>
          </div>
          <button class="dlg-close" type="button" @click="createOpen = false">
            <AppIcon name="plus" :size="16" class="rotate" />
          </button>
        </div>
      </template>
      <div class="dlg-form">
        <label class="dlg-field"><span>手机号 / 邮箱</span><el-input v-model="createForm.account" placeholder="例如 newuser@pawsit.cn" /></label>
        <label class="dlg-field"><span>初始密码</span><el-input v-model="createForm.password" placeholder="6-20 位" /></label>
        <label class="dlg-field"><span>昵称</span><el-input v-model="createForm.nickname" placeholder="不填默认按账号生成" /></label>
        <label class="dlg-field">
          <span>角色</span>
          <el-select v-model="createForm.role">
            <el-option label="宠物主人" value="OWNER" />
            <el-option label="服务人员" value="PROVIDER" />
            <el-option label="管理员" value="ADMIN" />
          </el-select>
        </label>
      </div>
      <template #footer>
        <div class="dlg-foot">
          <button class="btn btn-ghost" type="button" @click="createOpen = false">取消</button>
          <button class="btn btn-primary" type="button" :disabled="saving" @click="submitCreate">创建</button>
        </div>
      </template>
    </el-dialog>

    <el-dialog v-model="editOpen" width="480px" align-center :show-close="false">
      <template #header>
        <div class="dlg-head">
          <div>
            <h3>编辑用户</h3>
            <p>手机号与邮箱可同时绑定</p>
          </div>
          <button class="dlg-close" type="button" @click="editOpen = false">
            <AppIcon name="plus" :size="16" class="rotate" />
          </button>
        </div>
      </template>
      <div class="dlg-form">
        <label class="dlg-field"><span>昵称</span><el-input v-model="editForm.nickname" /></label>
        <label class="dlg-field"><span>邮箱</span><el-input v-model="editForm.email" placeholder="不修改可留空" /></label>
        <label class="dlg-field"><span>手机号</span><el-input v-model="editForm.phone" placeholder="不修改可留空" /></label>
      </div>
      <template #footer>
        <div class="dlg-foot">
          <button class="btn btn-ghost" type="button" @click="editOpen = false">取消</button>
          <button class="btn btn-primary" type="button" :disabled="saving" @click="submitEdit">保存</button>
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
.filter-select { width: 130px; }
.table-card { overflow: hidden; }
.admin-table { width: 100%; }
.user-cell { display: flex; align-items: center; gap: 10px; }
.user-avatar {
  width: 34px; height: 34px; border-radius: 11px; display: grid; place-items: center;
  background: var(--butter-soft); color: #8a5a22; font-weight: 900; flex: none;
}
.user-cell strong { display: block; font-size: 13px; }
.user-cell span { display: block; font-size: 11.5px; color: var(--ink-3); }
.pill {
  display: inline-flex; padding: 3px 9px; border-radius: 999px;
  font-size: 11.5px; font-weight: 800; background: var(--surface-warm); color: var(--ink-2);
}
.pill.is-on { background: var(--mint-soft); color: #477a3d; }
.pill.is-off { background: #f1e7dc; color: #9a6a45; }
.pill.role-owner { background: var(--sky-soft); color: #2f6b93; }
.pill.role-provider { background: var(--butter-soft); color: #8a5a22; }
.pill.role-admin { background: #efe6f8; color: #6a4a8e; }
.pill.audit-approved { background: var(--mint-soft); color: #477a3d; }
.pill.audit-pending { background: var(--butter-soft); color: #8a5a22; }
.pill.audit-rejected { background: #fbe3dd; color: #b4512f; }
.muted { color: var(--ink-3); }
.row-actions { display: flex; gap: 6px; flex-wrap: wrap; }
.table-btn {
  padding: 5px 9px; border-radius: 8px; font-size: 12px; font-weight: 800;
  border: 1.2px solid var(--line-strong); color: var(--ink-2); background: var(--surface);
}
.table-btn.is-danger { color: #b4512f; background: #fff5f1; border-color: #f3c7b8; }
.table-btn.is-ok { color: #477a3d; background: #f2faf0; border-color: #cbe4c4; }
.table-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.pager { padding: 12px 18px; display: flex; justify-content: flex-end; }
.dlg-head { display: flex; align-items: flex-start; justify-content: space-between; }
.dlg-head h3 { font-size: 16px; font-weight: 900; }
.dlg-head p { margin-top: 4px; font-size: 12px; color: var(--ink-3); }
.dlg-close { width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; background: var(--surface-warm); }
.rotate { transform: rotate(45deg); }
.dlg-form { display: flex; flex-direction: column; gap: 12px; }
.dlg-field { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 700; color: var(--ink-2); }
.dlg-foot { display: flex; justify-content: flex-end; gap: 10px; }
</style>
