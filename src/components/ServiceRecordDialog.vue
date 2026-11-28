<script setup>
import { computed, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import photoFeed from '@/assets/photo-feed.png'
import photoPlay from '@/assets/photo-play.png'
import photoWalk1 from '@/assets/photo-walk-1.png'
import photoWalk2 from '@/assets/photo-walk-2.png'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  order: { type: Object, default: null },
})
const emit = defineEmits(['update:modelValue', 'done'])

const presets = {
  walk: {
    checklist: [
      { key: 'water', label: '补水休息', icon: 'home' },
      { key: 'walk', label: '散步 30 分钟', icon: 'paw' },
      { key: 'clean', label: '清理便便', icon: 'shield' },
      { key: 'photo', label: '拍照反馈', icon: 'sparkle' },
    ],
    photos: [photoWalk1, photoWalk2],
  },
  care: {
    checklist: [
      { key: 'feed', label: '喂食换水', icon: 'home' },
      { key: 'litter', label: '清理猫砂', icon: 'paw' },
      { key: 'play', label: '陪玩互动', icon: 'sparkle' },
      { key: 'clean', label: '环境清洁', icon: 'shield' },
    ],
    photos: [photoFeed, photoPlay],
  },
}

const preset = computed(() =>
  props.order?.service?.includes('遛狗') ? presets.walk : presets.care,
)
const checklist = computed(() => preset.value.checklist)
const photoPool = computed(() => preset.value.photos)

const picked = ref([])
const note = ref('')
const photos = ref([])
const foodAmount = ref('')
const water = ref('')
const petStatus = ref('')
const weight = ref('')

const allPicked = computed({
  get: () => picked.value.length === checklist.value.length,
  set: (v) => {
    picked.value = v ? checklist.value.map((c) => c.key) : []
  },
})

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    picked.value = checklist.value.map((c) => c.key)
    note.value = ''
    photos.value = []
    foodAmount.value = ''
    water.value = ''
    petStatus.value = ''
    weight.value = ''
  },
)

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v),
})

function toggle(key) {
  picked.value = picked.value.includes(key)
    ? picked.value.filter((k) => k !== key)
    : [...picked.value, key]
}

function togglePhoto(src) {
  photos.value = photos.value.includes(src)
    ? photos.value.filter((p) => p !== src)
    : [...photos.value, src]
}

function submit() {
  const items = checklist.value
    .filter((c) => picked.value.includes(c.key))
    .map(({ label, icon }) => ({ label, icon }))
  emit('done', {
    content: [items.map((i) => i.label).join('、'), note.value.trim()]
      .filter(Boolean)
      .join('；'),
    foodAmount: foodAmount.value.trim(),
    water: water.value.trim(),
    petStatus: petStatus.value.trim(),
    weight: weight.value === '' ? undefined : Number(weight.value),
    photos: photos.value.join(','),
  })
  visible.value = false
}
</script>

<template>
  <el-dialog v-model="visible" width="520px" align-center append-to-body :show-close="false">
    <template #header>
      <div class="dlg-head">
        <div>
          <h3>填写服务记录</h3>
          <p v-if="order">订单 {{ order.id }} · {{ order.service }}</p>
        </div>
        <button class="dlg-close" type="button" @click="visible = false">
          <AppIcon name="plus" :size="16" class="rotate" />
        </button>
      </div>
    </template>

    <div v-if="order" class="dlg-body">
      <div class="dlg-order">
        <img :src="order.avatar" alt="" />
        <div class="dlg-order-main">
          <strong>{{ order.pet }} · {{ order.owner }}</strong>
          <span>{{ order.when }} · {{ order.address }}</span>
        </div>
        <span class="chip-status is-serving">{{ order.statusText || order.status }}</span>
      </div>

      <div class="dlg-label">
        <span>本次服务内容</span>
        <label class="dlg-all">
          <input v-model="allPicked" type="checkbox" />
          全选
        </label>
      </div>
      <div class="dlg-checks">
        <button
          v-for="c in checklist"
          :key="c.key"
          class="dlg-check"
          :class="{ 'is-on': picked.includes(c.key) }"
          type="button"
          @click="toggle(c.key)"
        >
          <span class="dlg-check-dot"><AppIcon name="check" :size="10" /></span>
          <AppIcon :name="c.icon" :size="15" />
          {{ c.label }}
        </button>
      </div>

      <div class="dlg-label"><span>照护数据（可选）</span></div>
      <div class="dlg-fields">
        <label class="dlg-field">
          <span>喂食量</span>
          <el-input v-model="foodAmount" maxlength="50" placeholder="例如：80g" />
        </label>
        <label class="dlg-field">
          <span>饮水情况</span>
          <el-input v-model="water" maxlength="50" placeholder="例如：正常" />
        </label>
        <label class="dlg-field">
          <span>宠物状态</span>
          <el-input v-model="petStatus" maxlength="255" placeholder="例如：精神好，排便正常" />
        </label>
        <label class="dlg-field">
          <span>体重（kg）</span>
          <el-input v-model="weight" inputmode="decimal" placeholder="例如：4.2" />
        </label>
      </div>

      <div class="dlg-label"><span>现场照片（可选）</span></div>
      <div class="dlg-photos">
        <button
          v-for="src in photoPool"
          :key="src"
          class="dlg-photo"
          :class="{ 'has-img': photos.includes(src) }"
          type="button"
          @click="togglePhoto(src)"
        >
          <img v-if="photos.includes(src)" :src="src" alt="现场照片" />
          <template v-else>
            <AppIcon name="plus" :size="18" />
            <span>添加照片</span>
          </template>
          <span v-if="photos.includes(src)" class="dlg-photo-ok">
            <AppIcon name="check" :size="11" />
          </span>
        </button>
      </div>

      <div class="dlg-label"><span>备注</span></div>
      <el-input
        v-model="note"
        type="textarea"
        :rows="3"
        resize="none"
        placeholder="记录毛孩子的状态，例如：状态很好，饮水充足。"
      />
    </div>

    <template #footer>
      <div class="dlg-foot">
        <button class="btn btn-ghost" type="button" @click="visible = false">取消</button>
        <button class="btn btn-primary" type="button" @click="submit">完成服务</button>
      </div>
    </template>
  </el-dialog>
</template>

<style scoped>
.dlg-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.dlg-head h3 {
  font-size: 19px;
  font-weight: 900;
}
.dlg-head p {
  margin-top: 3px;
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-3);
}
.dlg-close {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--surface-warm);
  border: 1.5px solid var(--line);
  color: var(--ink-3);
  display: grid;
  place-items: center;
  flex: none;
}
.dlg-close:hover {
  color: var(--coral-deep);
}
.dlg-close .rotate {
  transform: rotate(45deg);
}

.dlg-body {
  display: grid;
  gap: 12px;
}
.dlg-order {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 13px;
  border-radius: 16px;
  background: var(--surface-warm);
  border: 1.5px dashed var(--line-strong);
}
.dlg-order img {
  width: 46px;
  height: 46px;
  border-radius: 14px;
  object-fit: cover;
  border: 2px solid var(--butter-soft);
  background: var(--butter-faint);
  flex: none;
}
.dlg-order-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dlg-order-main strong {
  font-size: 14px;
  font-weight: 900;
}
.dlg-order-main span {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dlg-order .chip-status {
  margin-left: auto;
}

.dlg-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ink-3);
  margin-top: 2px;
}
.dlg-all {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--ink-2);
  cursor: pointer;
}
.dlg-all input {
  accent-color: var(--coral);
}

.dlg-checks {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.dlg-check {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 9px 11px;
  border-radius: 13px;
  border: 1.5px solid var(--line);
  background: var(--surface);
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ink-2);
  transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;
}
.dlg-check:hover {
  border-color: var(--line-strong);
}
.dlg-check.is-on {
  border-color: var(--coral);
  background: var(--coral-soft);
  color: var(--coral-deep);
}
.dlg-check-dot {
  width: 15px;
  height: 15px;
  border-radius: 50%;
  border: 1.5px solid var(--line-strong);
  color: transparent;
  display: grid;
  place-items: center;
  flex: none;
}
.dlg-check.is-on .dlg-check-dot {
  background: var(--coral);
  border-color: var(--coral);
  color: #fff;
}

.dlg-fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.dlg-field {
  display: grid;
  gap: 5px;
}
.dlg-field span {
  font-size: 11.5px;
  font-weight: 800;
  color: var(--ink-3);
}
.dlg-field :deep(.el-input__wrapper) {
  background: var(--surface-warm);
  box-shadow: 0 0 0 1.5px var(--line) inset;
  border-radius: 12px;
}
.dlg-field :deep(.el-input__wrapper.is-focus) {
  box-shadow: 0 0 0 1.5px var(--coral) inset;
}

.dlg-photos {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.dlg-photo {
  position: relative;
  height: 104px;
  border-radius: 14px;
  border: 1.5px dashed var(--line-strong);
  background: var(--surface-warm);
  color: var(--ink-3);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  font-size: 11.5px;
  font-weight: 700;
  overflow: hidden;
}
.dlg-photo:hover {
  border-color: var(--coral);
  color: var(--coral-deep);
}
.dlg-photo.has-img {
  border-style: solid;
  border-color: var(--line);
}
.dlg-photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.dlg-photo-ok {
  position: absolute;
  top: 7px;
  right: 7px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--coral);
  color: #fff;
  display: grid;
  place-items: center;
  box-shadow: 0 4px 10px rgba(238, 111, 69, 0.35);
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

.dlg-foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>