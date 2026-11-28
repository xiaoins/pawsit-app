<script setup>
import SitterSidebar from '@/components/SitterSidebar.vue'
</script>

<template>
  <div class="shell">
    <SitterSidebar />
    <main class="shell-main">
      <router-view />
    </main>
  </div>
</template>

<style scoped>
.shell {
  display: flex;
  gap: 20px;
  padding: 20px;
  min-height: 100vh;
  align-items: flex-start;
}
.shell-main {
  flex: 1;
  min-width: 0;
  padding: 4px 4px 28px;
}
@media (max-width: 1420px) {
  .shell {
    gap: 16px;
    padding: 16px;
  }
}
</style>