import { createRouter, createWebHashHistory } from 'vue-router'
import AppShell from '@/layouts/AppShell.vue'
import SitterShell from '@/layouts/SitterShell.vue'
import AdminShell from '@/layouts/AdminShell.vue'
import HomeView from '@/views/HomeView.vue'
import BookingView from '@/views/BookingView.vue'
import LoginView from '@/views/LoginView.vue'
import PetsView from '@/views/PetsView.vue'
import OrdersView from '@/views/OrdersView.vue'
import SettingsView from '@/views/SettingsView.vue'
import { useAuthStore } from '@/stores/auth'
import SitterDashboard from '@/views/sitter/SitterDashboard.vue'
import SitterOrders from '@/views/sitter/SitterOrders.vue'
import SitterRecords from '@/views/sitter/SitterRecords.vue'
import SitterEarnings from '@/views/sitter/SitterEarnings.vue'
import SitterProfile from '@/views/sitter/SitterProfile.vue'
import AdminDashboard from '@/views/admin/AdminDashboard.vue'
import AdminUsers from '@/views/admin/AdminUsers.vue'
import AdminProviders from '@/views/admin/AdminProviders.vue'
import AdminVenues from '@/views/admin/AdminVenues.vue'
import AdminServices from '@/views/admin/AdminServices.vue'
import AdminOrders from '@/views/admin/AdminOrders.vue'

const routes = [
  {
    path: '/login',
    name: 'login',
    component: LoginView,
    meta: { title: '登录' },
  },
  {
    path: '/',
    component: AppShell,
    meta: { role: 'owner' },
    children: [
      { path: '', redirect: '/home' },
      { path: 'home', name: 'home', component: HomeView, meta: { title: '首页' } },
      { path: 'booking', name: 'booking', component: BookingView, meta: { title: '预约服务' } },
      {
        path: 'pets',
        name: 'pets',
        component: PetsView,
        meta: { title: '宠物档案' },
      },
      {
        path: 'orders',
        name: 'orders',
        component: OrdersView,
        meta: { title: '我的订单' },
      },
      {
        path: 'settings',
        name: 'settings',
        component: SettingsView,
        meta: { title: '设置' },
      },
    ],
  },
  {
    path: '/sitter',
    component: SitterShell,
    meta: { role: 'sitter' },
    children: [
      {
        path: '',
        name: 'sitter-home',
        component: SitterDashboard,
        meta: { title: '护理师工作台' },
      },
      {
        path: 'orders',
        name: 'sitter-orders',
        component: SitterOrders,
        meta: { title: '订单管理' },
      },
      {
        path: 'records',
        name: 'sitter-records',
        component: SitterRecords,
        meta: { title: '服务记录' },
      },
      {
        path: 'earnings',
        name: 'sitter-earnings',
        component: SitterEarnings,
        meta: { title: '我的收益' },
      },
      {
        path: 'profile',
        name: 'sitter-profile',
        component: SitterProfile,
        meta: { title: '个人资料' },
      },
    ],
  },
  {
    path: '/admin',
    component: AdminShell,
    meta: { role: 'admin' },
    redirect: '/admin/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'admin-dashboard',
        component: AdminDashboard,
        meta: { title: '运营概览' },
      },
      {
        path: 'users',
        name: 'admin-users',
        component: AdminUsers,
        meta: { title: '用户管理' },
      },
      {
        path: 'providers',
        name: 'admin-providers',
        component: AdminProviders,
        meta: { title: '服务人员审核' },
      },
      {
        path: 'venues',
        name: 'admin-venues',
        component: AdminVenues,
        meta: { title: '场所管理' },
      },
      {
        path: 'services',
        name: 'admin-services',
        component: AdminServices,
        meta: { title: '服务项目' },
      },
      {
        path: 'orders',
        name: 'admin-orders',
        component: AdminOrders,
        meta: { title: '订单管理' },
      },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/home' },
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

function homeOf(role) {
  if (role === 'admin') return '/admin/dashboard'
  if (role === 'sitter') return '/sitter'
  return '/home'
}

router.beforeEach((to) => {
  const auth = useAuthStore()
  if (to.name === 'login') {
    if (!auth.isLoggedIn) return true
    return homeOf(auth.role)
  }
  if (!auth.isLoggedIn) {
    const redirect = to.fullPath && to.fullPath !== '/' ? to.fullPath : undefined
    return { name: 'login', query: redirect ? { redirect } : {} }
  }
  if (auth.role === 'admin') {
    return to.path.startsWith('/admin') ? true : '/admin/dashboard'
  }
  if (to.path.startsWith('/admin')) {
    return homeOf(auth.role)
  }
  const required = to.matched.map((r) => r.meta.role).find(Boolean)
  if (required && required !== auth.role) {
    return homeOf(auth.role)
  }
  return true
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · 爪伴 PawSit` : '爪伴 PawSit'
})

export default router