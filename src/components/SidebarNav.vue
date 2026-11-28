<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import mascot from '@/assets/mascot.png'
import logoPaw from '@/assets/logo-paw.png'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const nav = [
  { to: '/home', label: '首页', icon: 'home' },
  { to: '/booking', label: '预约服务', icon: 'calendar' },
  { to: '/pets', label: '宠物档案', icon: 'paw' },
  { to: '/orders', label: '我的订单', icon: 'cart' },
  { to: '/settings', label: '设置', icon: 'gear' },
]

const isActive = (item) => route.path === item.to

const STORAGE = 'pawsit.sidebar.collapsed'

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
  <aside class="sidebar" :class="{ 'is-collapsed': collapsed }">
    <div class="brand">
      <span class="brand-mark"><img :src="logoPaw" alt="爪伴 PawSit" /></span>
      <div class="brand-name">
        <strong>爪伴</strong>
        <span>PawSit</span>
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
      <button class="logout-link" type="button" @click="handleLogout">
        <AppIcon name="logout" :size="15" /><span>退出登录</span>
      </button>
      <div class="mascot">
        <img class="mascot-cat" :src="mascot" alt="小橘" />
        <div class="mascot-copy">
          <strong>科学养宠</strong>
          <strong>快乐相伴</strong>
        </div>
      </div>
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
.sidebar {
  width: 236px;
  flex: none;
  position: sticky;
  top: 20px;
  z-index: 20;
  height: calc(100vh - 40px);
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding: 24px 16px 18px;
  border-radius: 32px;
  background: linear-gradient(180deg, #ffdd8f 0%, #ffd070 100%);
  box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.35),
    0 16px 36px rgba(200, 140, 50, 0.18);
  transition: width 0.25s ease, padding 0.25s ease;
}

.brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: #5a3b14;
}

.brand-mark {
  width: 58px;
  height: 58px;
  display: grid;
  place-items: center;
  flex: none;
  transition: width 0.25s ease, height 0.25s ease;
}
.brand-mark img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.brand-name {
  display: flex;
  align-items: baseline;
  gap: 6px;
}
.brand-name strong {
  font-size: 20px;
  font-weight: 900;
  letter-spacing: 1px;
}
.brand-name span {
  font-size: 12.5px;
  font-weight: 800;
  color: #8a5a22;
  letter-spacing: 0.4px;
}

.nav {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 999px;
  color: #4a3112;
  font-weight: 800;
  font-size: 14.5px;
  transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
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
  background: rgba(255, 255, 255, 0.32);
}

.nav-item.is-active {
  color: var(--coral-deep);
  font-weight: 900;
}

.sidebar-foot {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
}

.role-switch {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.42);
  color: #5a3b14;
  font-size: 13px;
  font-weight: 800;
  transition: background 0.15s ease, color 0.15s ease;
}
.role-switch:hover {
  background: rgba(255, 255, 255, 0.68);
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
  color: #8a5a22;
  opacity: 0.8;
  transition: color 0.15s ease, opacity 0.15s ease;
}
.logout-link:hover {
  color: var(--coral-deep);
  opacity: 1;
}

.mascot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0;
  width: 100%;
}

.mascot-cat {
  width: 132px;
  height: auto;
  -webkit-mask-image: linear-gradient(180deg, #000 74%, rgba(0, 0, 0, 0) 100%);
  mask-image: linear-gradient(180deg, #000 74%, rgba(0, 0, 0, 0) 100%);
  transform: rotate(-2deg);
  user-select: none;
  pointer-events: none;
}

.mascot-copy {
  margin-top: -14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1.3;
  color: #5a3b14;
  font-size: 13px;
  font-weight: 900;
  letter-spacing: 1px;
}

.collapse-btn {
  position: absolute;
  top: 40px;
  right: -13px;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: #fff;
  border: 1.5px solid var(--line);
  display: grid;
  place-items: center;
  color: var(--ink-2);
  box-shadow: 0 6px 14px rgba(146, 100, 52, 0.18);
  transition: background 0.15s ease, color 0.15s ease, transform 0.15s ease;
}
.collapse-btn:hover {
  background: var(--surface-warm);
  color: var(--coral-deep);
  transform: scale(1.08);
}

/* 收起态 */
.sidebar.is-collapsed {
  width: 92px;
  padding: 18px 12px;
  align-items: center;
}
.sidebar.is-collapsed .brand {
  gap: 0;
}
.sidebar.is-collapsed .brand-name,
.sidebar.is-collapsed .nav-label,
.sidebar.is-collapsed .mascot-copy {
  display: none;
}
.sidebar.is-collapsed .nav {
  width: 100%;
}
.sidebar.is-collapsed .nav-item {
  justify-content: center;
  padding: 8px 0;
}
.sidebar.is-collapsed .mascot-cat {
  width: 56px;
}
.sidebar.is-collapsed .role-switch {
  justify-content: center;
  padding: 9px 0;
}
.sidebar.is-collapsed .role-switch span,
.sidebar.is-collapsed .role-switch .go,
.sidebar.is-collapsed .logout-link span {
  display: none;
}
</style>