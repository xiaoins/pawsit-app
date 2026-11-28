<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { changePassword, updateProfile } from '@/api/users'
import { useAuthStore } from '@/stores/auth'
import AppIcon from '@/components/AppIcon.vue'
import mascot from '@/assets/mascot.png'

const auth = useAuthStore()
const router = useRouter()

const profile = reactive({ name: auth.name, email: auth.email, phone: auth.phone })
const savingProfile = ref(false)
const pwd = reactive({ old: '', next: '', confirm: '' })
const savingPwd = ref(false)

async function saveProfile() {
  if (profile.name.trim().length < 2) {
    ElMessage.warning('昵称至少 2 个字')
    return
  }
  savingProfile.value = true
  try {
    await updateProfile({ nickname: profile.name.trim() })
    await auth.refresh()
    ElMessage.success('个人资料已保存')
  } catch (err) {
    ElMessage.error(err.message || '保存失败')
  } finally {
    savingProfile.value = false
  }
}

async function savePassword() {
  if (pwd.next.length < 6 || pwd.next.length > 20) {
    ElMessage.warning('新密码需为 6–20 位')
    return
  }
  if (pwd.next !== pwd.confirm) {
    ElMessage.warning('两次输入的新密码不一致')
    return
  }
  savingPwd.value = true
  try {
    await changePassword({ oldPassword: pwd.old, newPassword: pwd.next })
    pwd.old = ''
    pwd.next = ''
    pwd.confirm = ''
    ElMessage.success('密码已更新，下次登录请使用新密码')
  } catch (err) {
    ElMessage.error(err.message || '密码修改失败')
  } finally {
    savingPwd.value = false
  }
}

async function logout() {
  try {
    await ElMessageBox.confirm('退出后需要重新登录才能继续预约和查看订单。', '退出登录', {
      confirmButtonText: '退出登录',
      cancelButtonText: '再想想',
      type: 'warning',
    })
  } catch {
    return
  }
  auth.logout()
  router.replace('/login')
}
</script>

<template>
  <div class="settings fade-rise">
    <header class="human-page-head">
      <div>
        <h1>设置</h1>
        <p>账号资料与登录安全，都在这里</p>
      </div>
      <span class="head-badge">
        <AppIcon name="shield" :size="16" /> 账号安全已保护
      </span>
    </header>

    <div class="set-grid">
      <div class="set-main">
        <section class="page-card profile">
          <div class="card-head is-butter">
            <span class="head-icon"><AppIcon name="users" :size="18" /></span>
            <h3>个人资料</h3>
            <span class="head-note">宠主账号</span>
          </div>
          <div class="profile-body">
            <div class="profile-id">
              <img :src="mascot" alt="" />
              <div>
                <strong>{{ auth.name }}</strong>
                <span>{{ auth.user?.roleText || '宠主' }} · {{ auth.phone || auth.email }}</span>
              </div>
            </div>
            <div class="form-grid">
              <div class="field">
                <label>昵称</label>
                <el-input v-model="profile.name" maxlength="50" placeholder="请输入昵称" />
              </div>
              <div class="field">
                <label>登录邮箱</label>
                <el-input v-model="profile.email" disabled />
              </div>
              <div class="field">
                <label>登录手机号</label>
                <el-input v-model="profile.phone" disabled />
              </div>
            </div>
            <div class="profile-foot">
              <span>昵称会展示在订单与评价中；手机号与邮箱均可用于登录。</span>
              <button
                class="btn btn-primary btn-sm"
                type="button"
                :disabled="savingProfile"
                @click="saveProfile"
              >
                {{ savingProfile ? '保存中…' : '保存资料' }}
              </button>
            </div>
          </div>
        </section>

        <section class="page-card pwd-card">
          <div class="card-head is-sky">
            <span class="head-icon"><AppIcon name="shield" :size="18" /></span>
            <h3>修改登录密码</h3>
            <span class="head-note">6–20 位字符</span>
          </div>
          <div class="pwd-body">
            <div class="field-row">
              <div class="field">
                <label>当前密码</label>
                <el-input
                  v-model="pwd.old"
                  type="password"
                  show-password
                  placeholder="输入当前密码"
                />
              </div>
              <div class="field">
                <label>新密码</label>
                <el-input
                  v-model="pwd.next"
                  type="password"
                  show-password
                  placeholder="6–20 位新密码"
                />
              </div>
              <div class="field">
                <label>确认新密码</label>
                <el-input
                  v-model="pwd.confirm"
                  type="password"
                  show-password
                  placeholder="再次输入新密码"
                />
              </div>
            </div>
            <div class="pwd-foot">
              <span class="pwd-tip">
                <AppIcon name="shield" :size="13" />为了账号安全，建议定期更换密码。
              </span>
              <button
                class="btn btn-primary btn-sm"
                type="button"
                :disabled="savingPwd"
                @click="savePassword"
              >
                {{ savingPwd ? '提交中…' : '更新密码' }}
              </button>
            </div>
          </div>
        </section>
      </div>

      <aside class="set-rail">
        <section class="page-card account">
          <div class="card-head is-mint">
            <span class="head-icon"><AppIcon name="shield" :size="18" /></span>
            <h3>账号与安全</h3>
          </div>
          <div class="acct-list">
            <div class="acct-row">
              <span class="acct-ico"><AppIcon name="users" :size="16" /></span>
              <div>
                <strong>登录邮箱</strong>
                <span>用于登录与订单联系</span>
              </div>
              <b class="acct-state">{{ auth.email || '未绑定' }}</b>
            </div>
            <div class="acct-row">
              <span class="acct-ico"><AppIcon name="users" :size="16" /></span>
              <div>
                <strong>登录手机号</strong>
                <span>短信验证码暂为模拟通道</span>
              </div>
              <b class="acct-state">{{ auth.phone || '未绑定' }}</b>
            </div>
            <div class="acct-row">
              <span class="acct-ico"><AppIcon name="shield" :size="16" /></span>
              <div>
                <strong>账号角色</strong>
                <span>当前账号的类型</span>
              </div>
              <b class="acct-state">{{ auth.user?.roleText || '宠主' }}</b>
            </div>
          </div>
          <div class="acct-foot">
            <button class="btn btn-ghost btn-sm logout" type="button" @click="logout">
              <AppIcon name="logout" :size="14" />退出登录
            </button>
            <span>PawSit v1.0</span>
          </div>
        </section>

        <div class="tip">
          <span class="tip-ico"><AppIcon name="heart" :size="16" /></span>
          <div>
            <strong>隐私说明</strong>
            <p>联系方式仅用于订单沟通，不会展示给其他宠主或第三方。</p>
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.settings {
  display: flex;
  flex-direction: column;
  gap: 20px;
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
  color: #4f7a45;
}

.set-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 372px;
  gap: 20px;
  align-items: start;
}
.set-main,
.set-rail {
  display: grid;
  gap: 20px;
  min-width: 0;
  align-content: start;
}

.head-note {
  margin-left: auto;
  font-size: 11px;
  font-weight: 700;
  color: var(--ink-3);
}

.profile-body {
  padding: 18px 20px 20px;
  display: grid;
  gap: 16px;
}
.profile-id {
  display: flex;
  align-items: center;
  gap: 14px;
}
.profile-id img {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  object-fit: contain;
  background: var(--butter-faint);
  border: 2px solid var(--butter-soft);
  padding: 6px;
  flex: none;
}
.profile-id div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.profile-id strong {
  font-size: 19px;
  font-weight: 900;
}
.profile-id span {
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-3);
}
.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.field {
  display: grid;
  gap: 6px;
}
.field label {
  font-size: 12px;
  font-weight: 800;
  color: var(--ink-2);
}
.profile-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 14px;
  border-top: 1.5px dashed var(--line);
}
.profile-foot span {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}

.pwd-body {
  padding: 18px 20px 20px;
  display: grid;
  gap: 16px;
}
.field-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.field :deep(.el-input) {
  width: 100%;
}
.pwd-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 14px;
  border-top: 1.5px dashed var(--line);
}
.pwd-tip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}
.pwd-tip svg {
  flex: none;
  color: #4f7a45;
}

.acct-list {
  padding: 4px 0;
}
.acct-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 11px 18px;
  text-align: left;
}
.acct-row + .acct-row {
  border-top: 1.5px dashed var(--line);
}
.acct-ico {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--coral-soft);
  color: #d2694a;
  display: grid;
  place-items: center;
  flex: none;
}
.acct-row div {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.acct-row strong {
  font-size: 12.5px;
  font-weight: 900;
}
.acct-row span {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--ink-3);
}
.acct-state {
  margin-left: auto;
  font-size: 10.5px;
  font-weight: 800;
  color: #4f7a45;
  background: var(--mint-soft);
  padding: 2px 8px;
  border-radius: 999px;
  flex: none;
}
.acct-row.is-link:hover {
  background: var(--surface-warm);
}
.acct-arrow {
  margin-left: auto;
  color: var(--ink-3);
  flex: none;
}
.acct-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 18px 16px;
  border-top: 1.5px dashed var(--line);
}
.acct-foot span {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--ink-3);
}
.logout {
  color: var(--coral-deep);
  gap: 5px;
}

.tip {
  display: flex;
  gap: 11px;
  background: var(--butter-faint);
  border: 1.5px dashed var(--line-strong);
  border-radius: 22px;
  padding: 13px 15px;
  align-items: flex-start;
}
.tip-ico {
  width: 32px;
  height: 32px;
  border-radius: 11px;
  background: #fff;
  display: grid;
  place-items: center;
  color: #d2694a;
  flex: none;
}
.tip strong {
  display: block;
  margin-bottom: 2px;
  font-size: 12.5px;
  font-weight: 900;
  color: #7a5a24;
}
.tip p {
  font-size: 11.5px;
  font-weight: 600;
  color: #8a6a33;
  line-height: 1.55;
}

@media (max-width: 1180px) {
  .set-grid {
    grid-template-columns: 1fr;
  }
  .set-rail {
    grid-template-columns: 1fr 1fr;
    align-items: start;
  }
  .set-rail .tip {
    grid-column: span 2;
  }
}
@media (max-width: 860px) {
  .set-rail {
    grid-template-columns: 1fr;
  }
  .set-rail .tip {
    grid-column: auto;
  }
  .form-grid,
  .field-row {
    grid-template-columns: 1fr;
  }
  .profile-foot,
  .pwd-foot {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>