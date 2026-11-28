<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { providerPhoto } from '@/utils/media'
import AppIcon from '@/components/AppIcon.vue'
import logoPaw from '@/assets/logo-paw.png'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const nav = [
  { to: '/sitter', label: '工作台', icon: 'home' },
  { to: '/sitter/orders', label: '订单管理', icon: 'cart' },
  { to: '/sitter/records', label: '服务记录', icon: 'clock' },
  { to: '/sitter/earnings', label: '我的收益', icon: 'star' },
  { to: '/sitter/profile', label: '个人资料', icon: 'gear' },
]

const isActive = (item) => route.path === item.to

const providerName = computed(() => auth.provider?.realName || auth.name)
const providerAvatar = computed(() => auth.user?.avatar || providerPhoto(auth.provider))
const providerRating = computed(() => auth.provider?.ratingAvg ?? 0)
const auditText = computed(() => {
  const status = auth.provider?.auditStatus
  if (status === 'APPROVED') return '已认证'
  if (status === 'REJECTED') return '审核未通过'
  return '审核中'
})

const STORAGE = 'pawsit.sitter.sidebar.collapsed'

function readManual() {
  const v = localStorage.getItem(STORAGE)
  if (v === '1') return true
  if (v === '0') return false
  return window.innerWidth < 1500
}

const manual = ref(readManual())
const narrow = ref(window.innerWidth <= 1180)
const collapsed = computed(() => narrow.value || manual.value)
const forced = computed(() => narrow.value)

function toggle() {
  if (narrow.value) return
  manual.value = !manual.value
  localStorage.setItem(STORAGE, manual.value ? '1' : '0')
}

function onResize() {
  narrow.value = window.innerWidth <= 1180
}

onMounted(() => window.addEventListener('resize', onResize))
onBeforeUnmount(() => window.removeEventListener('resize', onResize))


function handleLogout() {
  auth.logout()
  router.replace('/login')
}
</script>

<template>
  <aside class="sitter-sidebar" :class="{ 'is-collapsed': collapsed }">
    <div class="brand">
      <span class="brand-mark"><img :src="logoPaw" alt="爪伴 PawSit" /></span>
      <div class="brand-name">
        <strong>爪伴</strong>
        <span class="brand-tag">护理师端</span>
      </div>
    </div>

    <div class="identity">
      <img :src="providerAvatar" alt="" />
      <div class="identity-main">
        <strong>{{ providerName }}</strong>
        <small>★ {{ providerRating }} · {{ auditText }}</small>
      </div>
    </div>

    <nav class="nav">
      <router-link
        v-for="item in nav"
        :key="item.to"
        :to="item.to"
        class="nav-item"
        :class="{ 'is-active': isActive(item) }"
        :title="item.label"
      >
        <span class="nav-ico"><AppIcon :name="item.icon" :size="20" /></span>
        <span class="nav-label">{{ item.label }}</span>
      </router-link>
    </nav>

    <div class="sidebar-foot">
      <button class="logout-link" type="button" title="退出登录" @click="handleLogout">
        <AppIcon name="logout" :size="15" /><span>退出登录</span>
      </button>
      <p class="foot-note">今天也要温柔对待每一只毛孩子</p>
    </div>

    <button
      v-if="!forced"
      class="collapse-btn"
      type="button"
      :title="collapsed ? '展开侧边栏' : '收起侧边栏'"
      @click="toggle"
    >
      <AppIcon :name="collapsed ? 'chevron-right' : 'chevron-left'" :size="15" />
    </button>
  </aside>
</template>

<style scoped>
.sitter-sidebar {
  width: 236px;
  flex: none;
  position: sticky;
  top: 20px;
  z-index: 20;
  height: calc(100vh - 40px);
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 24px 16px 18px;
  border-radius: 32px;
  background: linear-gradient(180deg, #dcefd6 0%, #c6e3bb 100%);
  box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.4),
    0 16px 36px rgba(90, 130, 70, 0.18);
}

.brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: #33452a;
}
.brand-mark {
  width: 54px;
  height: 54px;
  display: grid;
  place-items: center;
}
.brand-mark img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.brand-name {
  display: flex;
  align-items: baseline;
  gap: 7px;
}
.brand-name strong {
  font-size: 20px;
  font-weight: 900;
  letter-spacing: 1px;
}
.brand-tag {
  font-size: 10.5px;
  font-weight: 800;
  color: #3f6134;
  background: rgba(255, 255, 255, 0.6);
  padding: 2px 8px;
  border-radius: 999px;
  letter-spacing: 0.3px;
}

.identity {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 11px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.46);
}
.identity img {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid rgba(255, 255, 255, 0.9);
  background: var(--butter-faint);
  flex: none;
}
.identity-main {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.identity-main strong {
  font-size: 14px;
  font-weight: 900;
  color: #33452a;
}
.identity-main small {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 700;
  color: #5d7550;
  white-space: nowrap;
}
.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #6fbf5e;
  box-shadow: 0 0 0 2px rgba(111, 191, 94, 0.25);
}
.dot.off {
  background: var(--ink-3);
  box-shadow: none;
}

.nav {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 10px;
  border-radius: 999px;
  color: #3b4d31;
  font-weight: 800;
  font-size: 14.5px;
  transition: background 0.15s ease, color 0.15s ease;
}
.nav-ico {
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  color: inherit;
  flex: none;
}
.nav-item:hover {
  background: rgba(255, 255, 255, 0.4);
}
.nav-item.is-active {
  color: var(--coral-deep);
  font-weight: 900;
}

.sidebar-foot {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
}
.role-switch {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.46);
  color: #3b4d31;
  font-size: 13px;
  font-weight: 800;
  transition: background 0.15s ease, color 0.15s ease;
}
.role-switch:hover {
  background: rgba(255, 255, 255, 0.72);
  color: var(--coral-deep);
}
.role-switch .go {
  margin-left: auto;
  opacity: 0.65;
}
.logout-link {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 3px 0;
  font-size: 12px;
  font-weight: 800;
  color: #4f6a42;
  opacity: 0.85;
  transition: color 0.15s ease, opacity 0.15s ease;
}
.logout-link:hover {
  color: var(--coral-deep);
  opacity: 1;
}
.foot-note {
  font-size: 11px;
  font-weight: 700;
  color: #6b7f5e;
  text-align: center;
  line-height: 1.5;
  padding: 0 6px;
}

.collapse-btn {
  position: absolute;
  top: 40px;
  right: -13px;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: #fff;
  color: #5d7550;
  border: 1.5px solid rgba(90, 130, 70, 0.22);
  box-shadow: 0 6px 14px rgba(90, 130, 70, 0.2);
  transition: background 0.15s ease, color 0.15s ease, transform 0.15s ease;
}
.collapse-btn:hover {
  background: var(--surface-warm);
  color: var(--coral-deep);
  transform: scale(1.08);
}

.sitter-sidebar.is-collapsed {
  width: 92px;
  padding: 18px 12px;
  align-items: center;
}
.sitter-sidebar.is-collapsed .brand {
  gap: 0;
}
.sitter-sidebar.is-collapsed .brand-name,
.sitter-sidebar.is-collapsed .identity-main,
.sitter-sidebar.is-collapsed .nav-label,
.sitter-sidebar.is-collapsed .role-switch span,
.sitter-sidebar.is-collapsed .role-switch .go,
.sitter-sidebar.is-collapsed .logout-link span,
.sitter-sidebar.is-collapsed .foot-note {
  display: none;
}
.sitter-sidebar.is-collapsed .identity {
  padding: 6px;
  background: transparent;
}
.sitter-sidebar.is-collapsed .nav,
.sitter-sidebar.is-collapsed .sidebar-foot {
  width: 100%;
}
.sitter-sidebar.is-collapsed .nav-item,
.sitter-sidebar.is-collapsed .role-switch {
  justify-content: center;
  padding: 7px 0;
}
</style>