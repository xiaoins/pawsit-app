<script setup>
import { computed, onBeforeUnmount, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import AppIcon from '@/components/AppIcon.vue'
import logoPaw from '@/assets/logo-paw.png'
import authBg from '@/assets/auth-bg-pets.jpg'
import wechatIcon from '@/assets/social-wechat.svg'
import alipayIcon from '@/assets/social-alipay.svg'
import { sendCode as apiSendCode } from '@/api/auth'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const DEMO = {
  owner: { account: '13800000002', password: '123456', name: '豆豆妈' },
  sitter: { account: 'sitter1@pawsit.cn', password: '123456', name: '林阿姨' },
}

const mode = ref('login')
const role = ref(
  route.query.role === 'sitter' ||
    (typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/sitter'))
    ? 'sitter'
    : 'owner',
)
const form = reactive({
  name: '',
  account: DEMO[role.value].account,
  password: DEMO[role.value].password,
  code: '',
})
const errors = reactive({ name: '', account: '', password: '', code: '' })
const showPwd = ref(false)
const countdown = ref(0)
const submitting = ref(false)
const sendingCode = ref(false)
let timer = null

const isRegister = computed(() => mode.value === 'register')
const demo = computed(() => DEMO[role.value])

function clearErrors() {
  errors.name = ''
  errors.account = ''
  errors.password = ''
  errors.code = ''
}

function fillDemo() {
  form.account = DEMO[role.value].account
  form.password = DEMO[role.value].password
}

function setMode(next) {
  mode.value = next
  clearErrors()
  if (next === 'register') {
    role.value = 'owner'
    form.name = ''
    form.account = ''
    form.password = ''
    form.code = ''
  } else {
    fillDemo()
  }
}

function setRole(next) {
  role.value = next
  clearErrors()
  if (mode.value === 'login') fillDemo()
}

async function requestCode() {
  if (countdown.value || sendingCode.value) return
  const account = form.account.trim()
  if (!/^(1[3-9]\d{9}|[^\s@]+@[^\s@]+\.[^\s@]+)$/.test(account)) {
    errors.account = '请输入正确的手机号或邮箱'
    return
  }
  errors.account = ''
  sendingCode.value = true
  try {
    const res = await apiSendCode(account, 'REGISTER')
    if (res?.debugCode) {
      form.code = res.debugCode
      ElMessage.success(`验证码已发送：${res.debugCode}（演示环境自动填入）`)
    } else {
      ElMessage.success(res?.tip || '验证码已发送')
    }
    countdown.value = 60
    timer = setInterval(() => {
      countdown.value -= 1
      if (countdown.value <= 0) clearInterval(timer)
    }, 1000)
  } catch (err) {
    ElMessage.error(err.message || '验证码发送失败')
  } finally {
    sendingCode.value = false
  }
}

function validate() {
  const account = form.account.trim()
  errors.name = isRegister.value && form.name.trim().length < 2 ? '请填写昵称（至少 2 个字）' : ''
  errors.account = /^(1[3-9]\d{9}|[^\s@]+@[^\s@]+\.[^\s@]+)$/.test(account)
    ? ''
    : '请输入正确的手机号或邮箱'
  errors.password =
    form.password.length >= 6 && form.password.length <= 20 ? '' : '密码需为 6–20 位'
  errors.code = isRegister.value && !/^\d{6}$/.test(form.code.trim()) ? '请输入 6 位验证码' : ''
  return !errors.name && !errors.account && !errors.password && !errors.code
}

function redirectFor(roleName) {
  const target = typeof route.query.redirect === 'string' ? route.query.redirect : ''
  const fallback = roleName === 'admin' ? '/admin/dashboard' : roleName === 'sitter' ? '/sitter' : '/home'
  if (!target.startsWith('/')) return fallback
  if (roleName === 'admin') return target.startsWith('/admin') ? target : fallback
  if (roleName === 'sitter') return target.startsWith('/sitter') ? target : fallback
  return target.startsWith('/admin') || target.startsWith('/sitter') ? fallback : target
}

async function submit() {
  if (submitting.value || !validate()) return
  submitting.value = true
  const account = form.account.trim()
  try {
    if (isRegister.value) {
      const user = await auth.register({
        account,
        password: form.password,
        code: form.code.trim(),
        nickname: form.name.trim(),
        role: 'OWNER',
      })
      ElMessage.success(`注册成功，欢迎你，${user.nickname}！`)
    } else {
      await auth.login({ account, password: form.password })
      ElMessage.success(`欢迎回来，${auth.name}`)
    }
    router.replace(redirectFor(auth.role))
  } catch (err) {
    ElMessage.error(err.message || '登录失败，请稍后重试')
  } finally {
    submitting.value = false
  }
}

async function socialLogin(channel) {
  if (submitting.value) return
  if (role.value === 'sitter') {
    ElMessage.info('护理师请使用手机号/邮箱 + 密码登录')
    return
  }
  submitting.value = true
  const key = channel === '微信' ? 'wechat' : 'alipay'
  try {
    await auth.social(key, {
      code: `mock-${key}-pawsit-demo`,
      nickname: channel === '微信' ? '微信用户小林' : '支付宝用户小苏',
    })
    ElMessage.success(`模拟${channel}授权登录成功`)
    router.replace(redirectFor(auth.role))
  } catch (err) {
    ElMessage.error(err.message || `${channel}登录失败`)
  } finally {
    submitting.value = false
  }
}

function forgot() {
  ElMessage.info('演示环境：请使用演示账号登录，或切换「注册」创建新账号')
}

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})
</script>

<template>
  <div class="auth-page">
    <img class="auth-bg" :src="authBg" alt="" />
    <div class="auth-veil"></div>

    <div class="auth-card">
      <div class="auth-head">
        <img class="auth-paw" :src="logoPaw" alt="爪伴" />
        <h2>{{ isRegister ? '创建账号' : role === 'sitter' ? '护理师登录' : '欢迎回来' }}</h2>
        <p class="auth-sub">
          {{
            isRegister
              ? '注册后即可预约上门服务'
              : role === 'sitter'
                ? '登录护理师工作台，查看今日订单'
                : '登录爪伴，继续照顾毛孩子'
          }}
        </p>
      </div>

      <div class="auth-tabs">
        <button type="button" :class="{ on: mode === 'login' }" @click="setMode('login')">
          登录
        </button>
        <button type="button" :class="{ on: mode === 'register' }" @click="setMode('register')">
          注册
        </button>
      </div>

      <form class="auth-form" @submit.prevent="submit">
        <label v-if="isRegister" class="field">
          <span>昵称</span>
          <input v-model="form.name" name="name" placeholder="怎么称呼你" autocomplete="nickname" />
          <small v-if="errors.name">{{ errors.name }}</small>
        </label>

        <label class="field">
          <span>手机号 / 邮箱</span>
          <input
            v-model="form.account"
            name="account"
            placeholder="请输入手机号或邮箱"
            autocomplete="username"
          />
          <small v-if="errors.account">{{ errors.account }}</small>
        </label>

        <label class="field">
          <span class="label-row">
            密码
            <button v-if="!isRegister" type="button" class="forgot" @click="forgot">忘记密码？</button>
          </span>
          <div class="pwd-row">
            <input
              v-model="form.password"
              name="password"
              :type="showPwd ? 'text' : 'password'"
              maxlength="20"
              placeholder="请输入密码"
              :autocomplete="isRegister ? 'new-password' : 'current-password'"
            />
            <button
              type="button"
              class="eye"
              :title="showPwd ? '隐藏密码' : '显示密码'"
              @click="showPwd = !showPwd"
            >
              <AppIcon :name="showPwd ? 'eye-off' : 'eye'" :size="17" />
            </button>
          </div>
          <small v-if="errors.password">{{ errors.password }}</small>
        </label>

        <label v-if="isRegister" class="field">
          <span>验证码</span>
          <div class="code-row">
            <input
              v-model="form.code"
              name="code"
              inputmode="numeric"
              maxlength="6"
              placeholder="6 位验证码"
              autocomplete="one-time-code"
            />
            <button
              type="button"
              class="code-btn"
              :disabled="countdown > 0 || sendingCode"
              @click="requestCode"
            >
              {{ countdown ? `${countdown}s 后重发` : sendingCode ? '发送中…' : '获取验证码' }}
            </button>
          </div>
          <small v-if="errors.code">{{ errors.code }}</small>
        </label>

        <button class="auth-submit" type="submit" :disabled="submitting">
          {{ submitting ? '处理中…' : isRegister ? '注册并登录' : '登录' }}
          <AppIcon name="arrow-right" :size="16" />
        </button>
      </form>

      <div v-if="!isRegister && role === 'owner'" class="social-divider"><span>其他登录方式</span></div>
      <div v-if="!isRegister && role === 'owner'" class="social-row">
        <button class="social" type="button" @click="socialLogin('微信')">
          <span class="s-ico wechat"><img :src="wechatIcon" alt="" /></span>
          微信登录
        </button>
        <button class="social" type="button" @click="socialLogin('支付宝')">
          <span class="s-ico alipay"><img :src="alipayIcon" alt="" /></span>
          支付宝登录
        </button>
      </div>
      <p v-if="!isRegister" class="role-line">
        <template v-if="role === 'owner'">
          护理师账号？<button type="button" @click="setRole('sitter')">前往护理师登录</button>
        </template>
        <template v-else>
          当前为护理师登录 ·<button type="button" @click="setRole('owner')">返回宠主登录</button>
        </template>
      </p>

      <p class="auth-switch">
        {{ isRegister ? '已有账号？' : '还没有账号？' }}
        <button type="button" @click="setMode(isRegister ? 'login' : 'register')">
          {{ isRegister ? '去登录' : '去注册' }}
        </button>
      </p>

      <p class="auth-demo">
        {{
          isRegister
            ? '演示环境：手机号验证码为模拟短信，邮箱验证码为模拟邮件，均会自动填入；也支持配置真实 SMTP'
            : `演示${role === 'sitter' ? '护理师' : '宠主'}账号：${demo.account} · 密码 ${demo.password}`
        }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.auth-page {
  position: relative;
  min-height: 100vh;
  display: flex;
  align-items: center;
  padding: 34px clamp(24px, 5.5vw, 96px);
  overflow: hidden;
  background: #fff6e9;
}

.auth-bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 68% center;
  pointer-events: none;
}

.auth-veil {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    90deg,
    rgba(255, 247, 236, 0.72) 0%,
    rgba(255, 247, 236, 0.42) 30%,
    rgba(255, 247, 236, 0.06) 56%,
    rgba(255, 247, 236, 0) 72%
  );
}

.auth-card {
  position: relative;
  z-index: 1;
  width: min(452px, 100%);
  padding: 30px 34px 24px;
  border-radius: 32px;
  background: rgba(255, 253, 248, 0.94);
  border: 1.5px solid rgba(255, 255, 255, 0.85);
  box-shadow: 0 22px 50px rgba(146, 100, 52, 0.16);
  backdrop-filter: blur(10px);
}

.auth-head {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
.auth-paw {
  width: 50px;
  height: 50px;
  object-fit: contain;
}
.auth-head h2 {
  margin-top: 8px;
  font-size: 26px;
  font-weight: 900;
  letter-spacing: 1px;
}
.auth-sub {
  margin-top: 4px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink-3);
}

.auth-tabs {
  margin-top: 18px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  padding: 5px;
  border-radius: 16px;
  background: var(--butter-faint);
}
.auth-tabs button {
  height: 37px;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 800;
  color: var(--ink-2);
  transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
}
.auth-tabs button.on {
  background: #fff;
  color: var(--coral-deep);
  box-shadow: 0 6px 14px rgba(146, 100, 52, 0.12);
}

.auth-form {
  margin-top: 15px;
  display: grid;
  gap: 12px;
}
.field {
  display: grid;
  gap: 5px;
}
.field > span,
.label-row {
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ink-2);
}
.label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.forgot {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--ink-3);
  transition: color 0.15s ease;
}
.forgot:hover {
  color: var(--coral-deep);
}
.field input {
  width: 100%;
  height: 45px;
  padding: 0 14px;
  border-radius: 14px;
  border: 1.5px solid var(--line);
  background: var(--surface-warm);
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
  outline: none;
  transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
}
.field input::placeholder {
  color: #c3ae98;
  font-weight: 500;
}
.field input:focus {
  border-color: var(--coral);
  background: #fff;
  box-shadow: 0 0 0 3px rgba(255, 138, 92, 0.14);
}
.field small {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--coral-deep);
}

.pwd-row {
  position: relative;
}
.pwd-row input {
  padding-right: 44px;
}
.eye {
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
  width: 33px;
  height: 33px;
  display: grid;
  place-items: center;
  border-radius: 10px;
  color: var(--ink-3);
  transition: color 0.15s ease, background 0.15s ease;
}
.eye:hover {
  color: var(--coral-deep);
  background: var(--butter-faint);
}

.code-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 9px;
}
.code-btn {
  height: 45px;
  padding: 0 13px;
  border-radius: 14px;
  border: 1.5px solid var(--coral);
  background: var(--coral-soft);
  color: var(--coral-deep);
  font-size: 12.5px;
  font-weight: 800;
  white-space: nowrap;
  transition: background 0.15s ease, opacity 0.15s ease;
}
.code-btn:hover:not(:disabled) {
  background: #ffe3d6;
}
.code-btn:disabled {
  cursor: default;
  opacity: 0.55;
  border-color: var(--line-strong);
  background: var(--butter-faint);
  color: var(--ink-3);
}

.auth-submit {
  margin-top: 3px;
  height: 48px;
  border-radius: 15px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: linear-gradient(180deg, var(--coral), var(--coral-deep));
  color: #fff;
  font-size: 15px;
  font-weight: 900;
  letter-spacing: 1px;
  box-shadow: var(--shadow-pop);
  transition: transform 0.15s ease, filter 0.15s ease;
}
.auth-submit:hover:not(:disabled) {
  filter: brightness(1.04);
  transform: translateY(-1px);
}
.auth-submit:disabled {
  cursor: default;
  opacity: 0.7;
}

.social-divider {
  margin: 16px 0 11px;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 11px;
  font-weight: 700;
  color: var(--ink-3);
}
.social-divider::before,
.social-divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--line);
}

.social-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.social {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 42px;
  border-radius: 13px;
  border: 1.5px solid var(--line);
  background: #fff;
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ink-2);
  transition: border-color 0.15s ease, background 0.15s ease, transform 0.15s ease;
}
.social:hover {
  border-color: var(--line-strong);
  background: var(--surface-warm);
  transform: translateY(-1px);
}
.s-ico {
  width: 24px;
  height: 24px;
  display: grid;
  place-items: center;
  flex: none;
}
.s-ico img {
  width: 100%;
  height: 100%;
  display: block;
}
.s-ico.wechat {
  width: 25px;
  height: 25px;
}

.role-line {
  margin-top: 14px;
  text-align: center;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}
.role-line button {
  font-size: 11.5px;
  font-weight: 900;
  color: var(--coral-deep);
  padding: 2px;
  margin-left: 2px;
}
.role-line button:hover {
  text-decoration: underline;
}

.auth-switch {
  margin-top: 10px;
  text-align: center;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink-3);
}
.auth-switch button {
  font-size: 12.5px;
  font-weight: 900;
  color: var(--coral-deep);
  padding: 2px 4px;
}
.auth-switch button:hover {
  text-decoration: underline;
}

.auth-demo {
  margin-top: 12px;
  padding: 9px 12px;
  border-radius: 13px;
  border: 1.5px dashed var(--line-strong);
  background: var(--butter-faint);
  font-size: 11px;
  line-height: 1.55;
  font-weight: 600;
  color: #8a6a33;
  text-align: center;
}

@media (max-width: 1100px) {
  .auth-page {
    padding: 24px;
  }
  .auth-bg {
    object-position: 76% center;
  }
}

@media (max-width: 760px) {
  .auth-page {
    padding: 14px;
    align-items: flex-start;
  }
  .auth-veil {
    background: rgba(255, 247, 236, 0.62);
  }
  .auth-card {
    margin: 3vh auto 0;
    padding: 26px 22px 20px;
  }
  .auth-bg {
    object-position: 72% center;
  }
}
</style>