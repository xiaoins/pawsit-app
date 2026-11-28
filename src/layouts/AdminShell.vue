<script setup>
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import logoPaw from '@/assets/logo-paw.png'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const nav = [
  { to: '/admin/dashboard', label: '运营概览', icon: 'home' },
  { to: '/admin/users', label: '用户管理', icon: 'users' },
  { to: '/admin/providers', label: '服务人员审核', icon: 'shield' },
  { to: '/admin/venues', label: '场所管理', icon: 'location' },
  { to: '/admin/services', label: '服务项目', icon: 'paw' },
  { to: '/admin/orders', label: '订单管理', icon: 'cart' },
]

const isActive = (item) => route.path === item.to

function logout() {
  auth.logout()
  router.replace('/login')
}
</script>

<template>
  <div class="admin-shell">
    <aside class="admin-sidebar">
      <div class="admin-brand">
        <span class="brand-mark"><img :src="logoPaw" alt="爪伴 PawSit" /></span>
        <div class="brand-copy">
          <strong>爪伴 PawSit</strong>
          <span>平台管理后台</span>
        </div>
      </div>

      <nav class="admin-nav">
        <router-link
          v-for="item in nav"
          :key="item.to"
          :to="item.to"
          class="admin-nav-item"
          :class="{ 'is-active': isActive(item) }"
        >
          <AppIcon :name="item.icon" :size="19" />
          <span>{{ item.label }}</span>
        </router-link>
      </nav>

      <div class="admin-foot">
        <div class="admin-user">
          <span class="admin-avatar">{{ (auth.name || '管').slice(0, 1) }}</span>
          <div>
            <strong>{{ auth.name || '平台管理员' }}</strong>
            <span>{{ auth.phone || auth.email || 'ADMIN' }}</span>
          </div>
        </div>
        <button class="admin-logout" type="button" @click="logout">
          <AppIcon name="logout" :size="16" />退出登录
        </button>
        <p class="admin-tip">
          <AppIcon name="shield" :size="13" />
          管理员操作均有记录，请谨慎处理
        </p>
      </div>
    </aside>

    <main class="admin-main">
      <router-view />
    </main>
  </div>
</template>

<style scoped>
.admin-shell {
  display: flex;
  gap: 20px;
  padding: 20px;
  min-height: 100vh;
  align-items: flex-start;
}

.admin-sidebar {
  width: 244px;
  flex: none;
  position: sticky;
  top: 20px;
  height: calc(100vh - 40px);
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px 16px 18px;
  border-radius: 32px;
  background: linear-gradient(180deg, #4a382c 0%, #33261d 100%);
  color: #fff7e8;
  box-shadow: 0 18px 40px rgba(51, 38, 29, 0.28);
}

.admin-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 6px;
}

.brand-mark {
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: var(--butter);
  display: grid;
  place-items: center;
  flex: none;
}

.brand-mark img {
  width: 30px;
  height: 30px;
  object-fit: contain;
}

.brand-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.brand-copy strong {
  font-size: 15px;
  letter-spacing: 0.2px;
}

.brand-copy span {
  font-size: 11.5px;
  color: rgba(255, 247, 232, 0.62);
}

.admin-nav {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.admin-nav-item {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 11px 13px;
  border-radius: 14px;
  font-size: 13.5px;
  font-weight: 700;
  color: rgba(255, 247, 232, 0.74);
  transition: background 0.15s ease, color 0.15s ease;
}

.admin-nav-item:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
}

.admin-nav-item.is-active {
  background: var(--butter);
  color: #4a2f14;
  box-shadow: 0 10px 22px rgba(255, 211, 122, 0.28);
}

.admin-foot {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 0 6px;
}

.admin-user {
  display: flex;
  align-items: center;
  gap: 10px;
}

.admin-avatar {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  background: rgba(255, 211, 122, 0.2);
  color: var(--butter);
  font-weight: 900;
  flex: none;
}

.admin-user strong {
  display: block;
  font-size: 13.5px;
}

.admin-user span {
  font-size: 11.5px;
  color: rgba(255, 247, 232, 0.55);
}

.admin-logout {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 10px;
  border-radius: 12px;
  border: 1px solid rgba(255, 247, 232, 0.18);
  color: rgba(255, 247, 232, 0.82);
  font-size: 12.5px;
  font-weight: 700;
}

.admin-logout:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
}

.admin-tip {
  display: flex;
  gap: 6px;
  align-items: flex-start;
  font-size: 11px;
  line-height: 1.5;
  color: rgba(255, 247, 232, 0.45);
}

.admin-main {
  flex: 1;
  min-width: 0;
  padding: 4px 4px 28px;
}

@media (max-width: 1200px) {
  .admin-shell {
    flex-direction: column;
    padding: 14px;
  }

  .admin-sidebar {
    width: 100%;
    height: auto;
    position: static;
    flex-direction: row;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;
  }

  .admin-nav {
    flex-direction: row;
    flex-wrap: wrap;
  }

  .admin-foot {
    margin-left: auto;
    flex-direction: row;
    align-items: center;
  }

  .admin-tip {
    display: none;
  }
}
</style>
