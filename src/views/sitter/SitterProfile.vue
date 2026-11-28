<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getProfile, saveProfile } from '@/api/provider'
import { useAuthStore } from '@/stores/auth'
import { providerPhoto } from '@/utils/media'
import AppIcon from '@/components/AppIcon.vue'

const auth = useAuthStore()
const profile = ref(null)
const loading = ref(true)
const saving = ref(false)

const form = reactive({
  realName: '',
  idCard: '',
  experienceYears: '',
  intro: '',
  certifications: '',
  serviceArea: '',
})

const auditStatus = computed(
  () => profile.value?.auditStatus ?? auth.provider?.auditStatus ?? 'PENDING',
)
const auditText = computed(() => {
  if (auditStatus.value === 'APPROVED') return '已认证'
  if (auditStatus.value === 'REJECTED') return '审核未通过'
  return '审核中'
})
const auditClass = computed(() => {
  if (auditStatus.value === 'APPROVED') return 'is-done'
  if (auditStatus.value === 'REJECTED') return 'is-cancelled'
  return 'is-upcoming'
})
const avatar = computed(() => auth.user?.avatar || providerPhoto(profile.value))
const rating = computed(() => profile.value?.ratingAvg ?? 0)
const tags = computed(() => {
  const list = (profile.value?.certifications ?? '')
    .split(/[,，]/)
    .map((s) => s.trim())
    .filter(Boolean)
  if (!list.length) list.push('资质待补充')
  if (profile.value?.serviceArea) list.push(profile.value.serviceArea)
  return list
})
const certs = computed(() => [
  {
    icon: 'users',
    label: '实名认证',
    note: profile.value?.realName ? '已填写' : '待填写',
    ok: Boolean(profile.value?.realName),
  },
  {
    icon: 'shield',
    label: '平台审核',
    note: auditText.value,
    ok: auditStatus.value === 'APPROVED',
  },
  {
    icon: 'check',
    label: '资质证书',
    note: profile.value?.certifications ? '已记录' : '待补充',
    ok: Boolean(profile.value?.certifications),
  },
  {
    icon: 'location',
    label: '服务区域',
    note: profile.value?.serviceArea || '待填写',
    ok: Boolean(profile.value?.serviceArea),
  },
])

async function load() {
  loading.value = true
  try {
    profile.value = await getProfile()
    Object.assign(form, {
      realName: profile.value.realName ?? '',
      idCard: profile.value.idCard ?? '',
      experienceYears: profile.value.experienceYears ?? '',
      intro: profile.value.intro ?? '',
      certifications: profile.value.certifications ?? '',
      serviceArea: profile.value.serviceArea ?? '',
    })
  } catch (err) {
    ElMessage.error(err.message || '资料加载失败')
  } finally {
    loading.value = false
  }
}

onMounted(load)

async function save() {
  if (!form.realName.trim()) {
    ElMessage.warning('请填写真实姓名')
    return
  }
  const years = form.experienceYears === '' ? 0 : Number(form.experienceYears)
  if (!Number.isInteger(years) || years < 0 || years > 60) {
    ElMessage.warning('从业年限需为 0–60 的整数')
    return
  }
  saving.value = true
  try {
    profile.value = await saveProfile({
      realName: form.realName.trim(),
      idCard: form.idCard.trim(),
      experienceYears: years,
      intro: form.intro.trim(),
      certifications: form.certifications.trim(),
      serviceArea: form.serviceArea.trim(),
    })
    await auth.refresh()
    ElMessage.success('资料已保存')
  } catch (err) {
    ElMessage.error(err.message || '保存失败')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="profile fade-rise">
    <header class="human-page-head">
      <div>
        <h1>个人资料</h1>
        <p>资料越完整，宠主越放心把毛孩子交给你</p>
      </div>
    </header>

    <div class="profile-grid">
      <div class="profile-main">
        <section class="page-card id-card">
          <div class="id-cover">
            <AppIcon name="paw" :size="120" class="cover-paw" />
          </div>
          <div class="id-body">
            <img class="id-avatar" :src="avatar" alt="" />
            <div class="id-main">
              <div class="id-name">
                <h2>{{ profile?.realName || auth.name }}</h2>
                <span class="chip-status" :class="auditClass">{{ auditText }}</span>
              </div>
              <p class="id-title">
                {{ profile?.experienceYears ?? 0 }} 年经验 ·
                {{ profile?.serviceArea || '服务区域待填写' }}
              </p>
              <div class="id-stars">
                <AppIcon
                  v-for="i in 5"
                  :key="i"
                  name="star"
                  :size="14"
                  :class="{ dim: i > Math.round(rating) }"
                />
                <b>{{ rating }}</b>
                <small>（{{ profile?.ratingCount ?? 0 }} 条评价）</small>
              </div>
              <div class="id-tags">
                <span v-for="t in tags" :key="t">{{ t }}</span>
              </div>
            </div>
          </div>
          <div class="id-stats">
            <div><b>{{ profile?.orderCount ?? 0 }}</b><span>累计完成</span></div>
            <div><b>{{ profile?.ratingCount ?? 0 }}</b><span>累计评价</span></div>
            <div><b>{{ rating }}<i>分</i></b><span>服务评分</span></div>
            <div><b>{{ profile?.experienceYears ?? 0 }}<i>年</i></b><span>从业年限</span></div>
          </div>
        </section>

        <section class="page-card">
          <div class="card-head is-butter">
            <span class="head-icon"><AppIcon name="gear" :size="18" /></span>
            <h3>资料设置</h3>
          </div>
          <div class="set-body">
            <div class="set-grid2">
              <label class="set-field">
                <span class="set-label">真实姓名</span>
                <el-input v-model="form.realName" maxlength="50" placeholder="用于平台实名认证" />
              </label>
              <label class="set-field">
                <span class="set-label">从业年限</span>
                <el-input
                  v-model="form.experienceYears"
                  inputmode="numeric"
                  placeholder="例如：5"
                />
              </label>
              <label class="set-field">
                <span class="set-label">服务区域</span>
                <el-input v-model="form.serviceArea" maxlength="200" placeholder="例如：上海市浦东新区" />
              </label>
              <label class="set-field">
                <span class="set-label">身份证号</span>
                <el-input v-model="form.idCard" maxlength="30" placeholder="用于平台实名认证" />
              </label>
            </div>

            <label class="set-field">
              <span class="set-label">资质证书</span>
              <el-input
                v-model="form.certifications"
                maxlength="500"
                placeholder="多个证书用逗号分隔，例如：健康证,宠物护理培训"
              />
            </label>

            <label class="set-field">
              <span class="set-label">个人介绍</span>
              <el-input
                v-model="form.intro"
                type="textarea"
                :rows="3"
                resize="none"
                maxlength="1000"
                placeholder="介绍一下自己擅长的宠物类型和服务风格"
              />
            </label>

            <p class="set-hint">
              资料会展示给宠主，平台审核状态更新后会自动生效。
            </p>

            <button
              class="btn btn-primary save-btn"
              type="button"
              :disabled="saving || loading"
              @click="save"
            >
              {{ saving ? '保存中…' : '保存资料' }}
            </button>
          </div>
        </section>
      </div>

      <aside class="profile-rail">
        <section class="page-card">
          <div class="card-head is-mint">
            <span class="head-icon"><AppIcon name="shield" :size="18" /></span>
            <h3>认证信息</h3>
          </div>
          <ul class="cert-list">
            <li v-for="c in certs" :key="c.label">
              <span class="cert-ico"><AppIcon :name="c.icon" :size="16" /></span>
              <span class="cert-name">{{ c.label }}</span>
              <span class="cert-ok" :class="{ 'is-off': !c.ok }">
                <AppIcon :name="c.ok ? 'check' : 'bell'" :size="11" />{{ c.note }}
              </span>
            </li>
          </ul>
          <p class="cert-tip">认证信息由平台审核，资料修改后会同步给宠主</p>
        </section>

        <div class="tip">
          <span class="tip-ico"><AppIcon name="bell" :size="17" /></span>
          <div>
            <strong>资料小技巧</strong>
            <p>完善个人介绍、资质和服务区域，宠主更容易放心下单。</p>
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.profile {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.profile-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 356px;
  gap: 20px;
  align-items: start;
}
.profile-main,
.profile-rail {
  display: grid;
  gap: 20px;
  min-width: 0;
  align-content: start;
}

.id-cover {
  position: relative;
  height: 92px;
  background: linear-gradient(120deg, #ffe9ae 0%, #ffd37a 55%, #ffbd6a 100%);
  overflow: hidden;
}
.cover-paw {
  position: absolute;
  right: -12px;
  top: -20px;
  color: rgba(255, 255, 255, 0.35);
  transform: rotate(-14deg);
}
.id-body {
  position: relative;
  z-index: 1;
  display: flex;
  gap: 16px;
  padding: 14px 22px 0;
  align-items: flex-start;
  margin-top: 0;
}
.id-avatar {
  width: 96px;
  height: 96px;
  margin-top: -50px;
  border-radius: 50%;
  object-fit: cover;
  border: 4px solid #fff;
  background: var(--butter-faint);
  box-shadow: 0 10px 24px rgba(146, 100, 52, 0.16);
  flex: none;
}
.id-main {
  padding-bottom: 4px;
  min-width: 0;
}
.id-name {
  display: flex;
  align-items: center;
  gap: 10px;
}
.id-name h2 {
  font-size: 23px;
  font-weight: 900;
}
.id-title {
  margin-top: 2px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink-3);
}
.id-stars {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 3px;
  margin-top: 4px;
  color: #f0a63c;
}
.id-stars .dim {
  opacity: 0.3;
}
.id-stars b {
  font-size: 13px;
  margin-left: 3px;
  color: #e08e22;
}
.id-stars small {
  font-size: 11px;
  font-weight: 700;
  color: var(--ink-3);
  white-space: nowrap;
}
.id-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.id-tags span {
  font-size: 10.5px;
  font-weight: 800;
  color: #8a5a22;
  background: var(--butter-faint);
  padding: 3px 9px;
  border-radius: 999px;
}

.id-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  margin: 18px 22px 20px;
  padding-top: 16px;
  border-top: 1.5px dashed var(--line);
}
.id-stats div {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
}
.id-stats b {
  font-size: 19px;
  font-weight: 900;
}
.id-stats b i {
  font-style: normal;
  font-size: 9.5px;
  font-weight: 700;
  color: var(--ink-3);
  margin-left: 1px;
}
.id-stats span {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--ink-3);
}

.set-body {
  padding: 18px 20px 20px;
  display: grid;
  gap: 16px;
}
.set-grid2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.set-field {
  display: grid;
  gap: 8px;
}
.set-label {
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ink-3);
  letter-spacing: 0.3px;
}
.set-hint {
  margin-top: 3px;
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-3);
}
.chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.pick {
  padding: 7px 16px;
  border-radius: 999px;
  border: 1.5px solid var(--line);
  background: var(--surface);
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ink-2);
  transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;
}
.pick:hover {
  border-color: var(--line-strong);
}
.pick.is-on {
  border-color: var(--coral);
  background: var(--coral-soft);
  color: var(--coral-deep);
}
.set-switch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 14px;
  border-radius: 16px;
  background: var(--surface-warm);
  border: 1.5px dashed var(--line-strong);
}
.online-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 16px;
  border-radius: 999px;
  background: var(--mint-soft);
  color: #4f7a45;
  font-size: 12.5px;
  font-weight: 800;
  flex: none;
}
.online-pill .dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #6fbf5e;
  box-shadow: 0 0 0 3px rgba(111, 191, 94, 0.22);
}
.online-pill.off {
  background: #f1e9dc;
  color: var(--ink-3);
}
.online-pill.off .dot {
  background: var(--ink-3);
  box-shadow: none;
}
.save-btn {
  justify-self: start;
  padding: 11px 34px;
}

.cert-list {
  padding: 10px 20px 4px;
  display: grid;
  gap: 10px;
}
.cert-list li {
  display: flex;
  align-items: center;
  gap: 9px;
}
.cert-ico {
  width: 30px;
  height: 30px;
  border-radius: 10px;
  background: var(--mint-soft);
  color: #4f7a45;
  display: grid;
  place-items: center;
  flex: none;
}
.cert-name {
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ink);
}
.cert-ok {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 10.5px;
  font-weight: 800;
  color: #4f7a45;
  background: var(--mint-soft);
  padding: 3px 9px;
  border-radius: 999px;
}
.cert-ok.is-off {
  color: var(--ink-3);
  background: var(--surface-warm);
}
.cert-tip {
  margin: 10px 20px 16px;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--ink-3);
}
.cert-tip::before {
  content: '·';
  margin-right: 4px;
}

.tip {
  display: flex;
  gap: 12px;
  background: var(--butter-faint);
  border: 1.5px dashed var(--line-strong);
  border-radius: 22px;
  padding: 14px 16px;
  align-items: flex-start;
}
.tip-ico {
  width: 34px;
  height: 34px;
  border-radius: 11px;
  background: #fff;
  display: grid;
  place-items: center;
  color: #c48a23;
  flex: none;
}
.tip strong {
  font-size: 13px;
  font-weight: 900;
  display: block;
  margin-bottom: 2px;
  color: #7a5a24;
}
.tip p {
  font-size: 12.5px;
  font-weight: 600;
  color: #8a6a33;
  line-height: 1.5;
}

:deep(.el-textarea__inner) {
  background: var(--surface-warm);
  box-shadow: 0 0 0 1.5px var(--line) inset;
  border-radius: 14px;
  padding: 10px 14px;
  font-family: var(--font-sans);
  line-height: 1.6;
}
:deep(.el-textarea__inner:focus) {
  box-shadow: 0 0 0 1.5px var(--coral) inset;
}

@media (max-width: 1180px) {
  .profile-grid {
    grid-template-columns: 1fr;
  }
  .profile-rail {
    grid-template-columns: 1fr 1fr;
    align-items: start;
  }
}
@media (max-width: 980px) {
  .profile-rail {
    grid-template-columns: 1fr;
  }
  .id-body {
    flex-wrap: wrap;
  }
  .id-stats {
    grid-template-columns: repeat(2, 1fr);
  }
  .set-grid2 {
    grid-template-columns: 1fr;
  }
}
</style>