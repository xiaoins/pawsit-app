<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import AppIcon from '@/components/AppIcon.vue'
import { createPet, deletePet, getPets, updatePet } from '@/api/pets'
import {
  genderSymbol,
  genderText,
  petAge,
  petPhoto,
  speciesText,
  weightText,
} from '@/utils/media'

const pets = ref([])
const selectedId = ref(null)
const loading = ref(true)
const saving = ref(false)
const editOpen = ref(false)
const editingId = ref(null)

const pet = computed(
  () => pets.value.find((p) => p.id === selectedId.value) ?? pets.value[0] ?? null,
)
const petTags = computed(() => {
  if (!pet.value) return []
  return [
    speciesText(pet.value.species),
    pet.value.sterilized ? '已绝育' : '未绝育',
    pet.value.vaccineInfo ? '疫苗已记录' : '疫苗待补充',
  ]
})
const healthRows = computed(() => {
  const p = pet.value
  if (!p) return []
  return [
    {
      icon: 'shield',
      tone: 'mint',
      title: '疫苗信息',
      desc: p.vaccineInfo || '暂未记录疫苗信息',
      next: p.birthday ? `生日 ${p.birthday}` : '',
    },
    {
      icon: 'heart',
      tone: 'coral',
      title: '绝育情况',
      desc: p.sterilized ? '已完成绝育' : '未绝育',
      next: '',
    },
    {
      icon: 'sparkle',
      tone: 'sky',
      title: '体重记录',
      desc: weightText(p),
      next: p.remark ? '已记录护理备注' : '可补充护理备注',
    },
  ]
})
const accessSteps = [
  '护理师会提前 10 分钟电话联系，请保持手机畅通。',
  '进门后先与毛孩子打招呼，确认粮食、饮水与猫砂位置。',
  '服务期间会拍照记录，结束后在订单中确认完成。',
]

const form = reactive({
  name: '',
  species: 'CAT',
  breed: '',
  gender: 'UNKNOWN',
  birthday: '',
  weight: '',
  sterilized: false,
  vaccineInfo: '',
  remark: '',
})

async function load(selectId) {
  loading.value = true
  try {
    const page = await getPets({ size: 50 })
    pets.value = page.records ?? []
    const target = selectId ?? selectedId.value
    selectedId.value = pets.value.some((p) => p.id === target)
      ? target
      : (pets.value[0]?.id ?? null)
  } catch (err) {
    ElMessage.error(err.message || '宠物档案加载失败')
  } finally {
    loading.value = false
  }
}

onMounted(() => load())

function selectPet(item) {
  selectedId.value = item.id
}

function resetForm() {
  Object.assign(form, {
    name: '',
    species: 'CAT',
    breed: '',
    gender: 'UNKNOWN',
    birthday: '',
    weight: '',
    sterilized: false,
    vaccineInfo: '',
    remark: '',
  })
}

function openCreate() {
  editingId.value = null
  resetForm()
  editOpen.value = true
}

function openEdit() {
  if (!pet.value) return
  editingId.value = pet.value.id
  Object.assign(form, {
    name: pet.value.name ?? '',
    species: pet.value.species ?? 'CAT',
    breed: pet.value.breed ?? '',
    gender: pet.value.gender ?? 'UNKNOWN',
    birthday: pet.value.birthday ?? '',
    weight: pet.value.weight ?? '',
    sterilized: Boolean(pet.value.sterilized),
    vaccineInfo: pet.value.vaccineInfo ?? '',
    remark: pet.value.remark ?? '',
  })
  editOpen.value = true
}

async function save() {
  if (!form.name.trim()) {
    ElMessage.warning('请填写宠物昵称')
    return
  }
  if (form.weight !== '' && (Number(form.weight) < 0.1 || Number(form.weight) > 200)) {
    ElMessage.warning('体重需在 0.1–200kg 之间')
    return
  }
  const payload = {
    name: form.name.trim(),
    species: form.species,
    breed: form.breed.trim(),
    gender: form.gender,
    sterilized: form.sterilized ? 1 : 0,
    vaccineInfo: form.vaccineInfo.trim(),
    remark: form.remark.trim(),
  }
  if (form.birthday) payload.birthday = form.birthday
  if (form.weight !== '') payload.weight = Number(form.weight)
  saving.value = true
  try {
    const saved = editingId.value
      ? await updatePet(editingId.value, payload)
      : await createPet(payload)
    editOpen.value = false
    await load(saved?.id ?? editingId.value)
    ElMessage.success(editingId.value ? '宠物档案已更新' : '宠物档案已创建')
  } catch (err) {
    ElMessage.error(err.message || '保存失败')
  } finally {
    saving.value = false
  }
}

async function removePet() {
  if (!pet.value) return
  try {
    await ElMessageBox.confirm(
      `删除后「${pet.value.name}」的档案将不再显示，历史订单仍会保留。`,
      '删除宠物档案',
      { confirmButtonText: '删除', cancelButtonText: '取消', type: 'warning' },
    )
  } catch {
    return
  }
  try {
    await deletePet(pet.value.id)
    editOpen.value = false
    ElMessage.success('宠物档案已删除')
    await load()
  } catch (err) {
    ElMessage.error(err.message || '删除失败')
  }
}
</script>

<template>
  <div class="pets fade-rise">
    <header class="human-page-head">
      <div>
        <h1>宠物档案</h1>
        <p>护理师上门前会先读一遍，让每次照护都更安心</p>
      </div>
      <span class="head-badge">
        <AppIcon name="shield" :size="16" /> 档案已同步护理师
      </span>
    </header>

    <div class="pet-switch">
      <button
        v-for="p in pets"
        :key="p.id"
        type="button"
        class="pet-switch-chip"
        :class="{ 'is-active': pet && pet.id === p.id }"
        @click="selectPet(p)"
      >
        <img :src="petPhoto(p)" alt="" />
        <span>{{ p.name }}</span>
      </button>
      <button type="button" class="pet-add" @click="openCreate">
        <AppIcon name="plus" :size="13" />添加宠物
      </button>
    </div>

    <template v-if="pet">
    <div class="pet-top">
      <section class="pet-hero page-card">
        <span class="hero-paw"><AppIcon name="paw" :size="120" /></span>
        <div class="hero-main">
          <img class="pet-avatar" :src="petPhoto(pet)" alt="" />
          <div class="hero-id">
            <div class="pet-name">
              {{ pet.name }}
              <span class="pet-sex">{{ genderSymbol(pet) }}</span>
            </div>
            <p class="pet-meta">
              {{ pet.breed || '品种待补充' }} · {{ petAge(pet) }} · {{ weightText(pet) }}
            </p>
            <div class="pet-tags">
              <span v-for="tag in petTags" :key="tag" class="mini-tag">
                <AppIcon name="check" :size="12" />{{ tag }}
              </span>
            </div>
          </div>
          <button class="btn btn-ghost btn-sm edit-btn" type="button" @click="openEdit">
            <AppIcon name="edit" :size="14" />编辑档案
          </button>
        </div>

        <div class="hero-facts">
          <div class="fact">
            <span>性别</span>
            <b>{{ genderText(pet) }}</b>
          </div>
          <div class="fact">
            <span>生日</span>
            <b>{{ pet.birthday || '待补充' }}</b>
          </div>
          <div class="fact">
            <span>性格备注</span>
            <b>{{ pet.remark || '暂未填写' }}</b>
          </div>
        </div>
      </section>

      <section class="page-card health">
        <div class="card-head is-mint">
          <span class="head-icon"><AppIcon name="shield" :size="18" /></span>
          <h3>健康档案</h3>
          <span class="head-note">来自宠物档案的实时信息</span>
        </div>
        <ul class="health-list">
          <li v-for="h in healthRows" :key="h.title" class="health-row">
            <span class="health-ico" :class="`tone-${h.tone}`">
              <AppIcon :name="h.icon" :size="17" />
            </span>
            <div class="health-main">
              <strong>{{ h.title }}</strong>
              <span>{{ h.desc }}</span>
            </div>
            <small>{{ h.next }}</small>
          </li>
        </ul>
      </section>
    </div>

    <div class="pet-bottom">
      <section class="page-card feed">
        <div class="card-head is-butter">
          <span class="head-icon"><AppIcon name="home" :size="18" /></span>
          <h3>基础信息</h3>
        </div>
        <div class="feed-list">
          <div class="feed-row">
            <span>种类</span>
            <b>{{ speciesText(pet.species) }}</b>
          </div>
          <div class="feed-row">
            <span>品种</span>
            <b>{{ pet.breed || '待补充' }}</b>
          </div>
          <div class="feed-row">
            <span>体重</span>
            <b>{{ weightText(pet) }}</b>
          </div>
          <div class="feed-row is-warn">
            <span>护理备注</span>
            <b>{{ pet.remark || '暂未填写' }}</b>
          </div>
        </div>
      </section>

      <section class="page-card access">
        <div class="card-head is-sky">
          <span class="head-icon"><AppIcon name="location" :size="18" /></span>
          <h3>上门须知</h3>
        </div>
        <ol class="access-list">
          <li v-for="(a, i) in accessSteps" :key="a">
            <span class="access-no">{{ i + 1 }}</span>
            <p>{{ a }}</p>
          </li>
        </ol>
        <div class="access-tip">
          <AppIcon name="bell" :size="15" />
          <p>护理师会在上门前 10 分钟电话联系，请提前确认门禁与粮食位置。</p>
        </div>
      </section>
    </div>
    </template>

    <div v-else-if="!loading" class="empty page-card">
      <AppIcon name="paw" :size="38" />
      <p>还没有宠物档案，添加一只毛孩子后就可以预约服务啦</p>
      <button class="btn btn-primary btn-sm" type="button" @click="openCreate">添加第一只宠物</button>
    </div>

    <el-dialog v-model="editOpen" width="560px" align-center append-to-body :show-close="false">
      <template #header>
        <div class="dlg-head">
          <div>
            <h3>{{ editingId ? '编辑宠物档案' : '添加宠物' }}</h3>
            <p>{{ editingId ? `${pet.name} · ${pet.breed || '品种待补充'}` : '填写毛孩子的基础信息' }}</p>
          </div>
          <button class="dlg-close" type="button" @click="editOpen = false">
            <AppIcon name="plus" :size="16" class="rotate" />
          </button>
        </div>
      </template>

      <div class="dlg-body">
        <div class="field">
          <label>昵称</label>
          <el-input v-model="form.name" maxlength="50" placeholder="例如：豆豆" />
        </div>
        <div class="field-row">
          <div class="field">
            <label>种类</label>
            <el-select v-model="form.species" placeholder="选择种类">
              <el-option label="猫咪" value="CAT" />
              <el-option label="狗狗" value="DOG" />
              <el-option label="其他" value="OTHER" />
            </el-select>
          </div>
          <div class="field">
            <label>品种</label>
            <el-input v-model="form.breed" maxlength="50" placeholder="例如：柯基" />
          </div>
          <div class="field">
            <label>性别</label>
            <el-select v-model="form.gender" placeholder="选择性别">
              <el-option label="公" value="MALE" />
              <el-option label="母" value="FEMALE" />
              <el-option label="未知" value="UNKNOWN" />
            </el-select>
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label>生日</label>
            <el-date-picker
              v-model="form.birthday"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="选择生日"
            />
          </div>
          <div class="field">
            <label>体重（kg）</label>
            <el-input v-model="form.weight" inputmode="decimal" placeholder="例如：4.2" />
          </div>
          <div class="field is-inline">
            <label>绝育</label>
            <el-checkbox v-model="form.sterilized">已绝育</el-checkbox>
          </div>
        </div>
        <div class="field">
          <label>疫苗信息</label>
          <el-input v-model="form.vaccineInfo" maxlength="255" placeholder="例如：2025-03 狂犬疫苗" />
        </div>
        <div class="field">
          <label>护理备注</label>
          <el-input
            v-model="form.remark"
            type="textarea"
            :rows="3"
            resize="none"
            maxlength="500"
            placeholder="性格与小习惯，例如：怕生，出门需牵绳，喜欢球。"
          />
        </div>
      </div>

      <template #footer>
        <div class="dlg-foot">
          <button
            v-if="editingId"
            class="btn btn-ghost danger-link"
            type="button"
            @click="removePet"
          >
            删除宠物
          </button>
          <button class="btn btn-ghost" type="button" @click="editOpen = false">取消</button>
          <button class="btn btn-primary" type="button" :disabled="saving" @click="save">
            {{ saving ? '保存中…' : '保存档案' }}
          </button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.pets {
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

.pet-switch {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 18px;
}
.pet-switch-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px 6px 6px;
  border-radius: 999px;
  border: 1.5px solid var(--line);
  background: var(--surface);
  font-size: 13px;
  font-weight: 800;
  color: var(--ink-2);
  transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
}
.pet-switch-chip img {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  object-fit: cover;
  background: var(--butter-faint);
}
.pet-switch-chip.is-active {
  border-color: var(--coral);
  background: #fff8f4;
  color: var(--coral-deep);
  box-shadow: inset 0 0 0 1px var(--coral);
}
.pet-add {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 9px 14px;
  border-radius: 999px;
  border: 1.5px dashed var(--line-strong);
  background: var(--butter-faint);
  font-size: 12.5px;
  font-weight: 800;
  color: #8a6a33;
}
.pet-add:hover {
  border-color: var(--coral);
  color: var(--coral-deep);
}

.pet-top {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.08fr);
  gap: 20px;
  align-items: stretch;
}

.pet-hero {
  position: relative;
  padding: 22px 24px 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  overflow: hidden;
}
.hero-paw {
  position: absolute;
  right: -18px;
  top: -26px;
  color: var(--butter-soft);
  opacity: 0.55;
  pointer-events: none;
  transform: rotate(14deg);
}
.hero-main {
  position: relative;
  display: flex;
  align-items: center;
  gap: 16px;
}
.pet-avatar {
  width: 108px;
  height: 108px;
  border-radius: 30px;
  object-fit: cover;
  border: 3px solid var(--butter-soft);
  background: var(--butter-faint);
  flex: none;
}
.hero-id {
  min-width: 0;
}
.pet-name {
  display: flex;
  align-items: baseline;
  gap: 7px;
  font-size: 26px;
  font-weight: 900;
  letter-spacing: 0.3px;
}
.pet-sex {
  font-size: 15px;
  font-weight: 900;
  color: var(--sky);
}
.pet-meta {
  margin-top: 3px;
  font-size: 13px;
  font-weight: 600;
  color: var(--ink-3);
}
.pet-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 9px;
}
.mini-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 800;
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--mint-soft);
  color: #4f7a45;
}
.edit-btn {
  margin-left: auto;
  align-self: flex-start;
  flex: none;
}
.hero-facts {
  display: grid;
  gap: 8px;
  padding-top: 14px;
  border-top: 1.5px dashed var(--line);
}
.fact {
  display: flex;
  gap: 12px;
  align-items: baseline;
}
.fact span {
  width: 58px;
  flex: none;
  font-size: 11.5px;
  font-weight: 800;
  color: var(--ink-3);
}
.fact b {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink-2);
}

.health {
  display: flex;
  flex-direction: column;
}
.head-note {
  margin-left: auto;
  font-size: 11px;
  font-weight: 700;
  color: #4f7a45;
}
.health-list {
  padding: 6px 0;
  flex: 1;
}
.health-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 13px 20px;
}
.health-row + .health-row {
  border-top: 1.5px dashed var(--line);
}
.health-ico {
  width: 40px;
  height: 40px;
  border-radius: 13px;
  display: grid;
  place-items: center;
  flex: none;
}
.tone-mint {
  background: var(--mint-soft);
  color: #4f7a45;
}
.tone-sky {
  background: var(--sky-faint);
  color: #4e87b0;
}
.tone-coral {
  background: var(--coral-soft);
  color: #d2694a;
}
.health-main {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.health-main strong {
  font-size: 13.5px;
  font-weight: 900;
}
.health-main span {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}
.health-row small {
  margin-left: auto;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--ink-3);
  text-align: right;
  max-width: 178px;
  flex: none;
}

.pet-bottom {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  align-items: stretch;
}
.feed-list {
  padding: 8px 20px 18px;
  display: grid;
  gap: 2px;
}
.feed-row {
  display: flex;
  align-items: baseline;
  gap: 12px;
  padding: 10px 0;
}
.feed-row + .feed-row {
  border-top: 1.5px dashed var(--line);
}
.feed-row span {
  width: 56px;
  flex: none;
  font-size: 11.5px;
  font-weight: 800;
  color: var(--ink-3);
}
.feed-row b {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink-2);
  line-height: 1.55;
}
.feed-row.is-warn b {
  color: #c4573a;
}

.access-list {
  padding: 14px 20px 4px;
  display: grid;
  gap: 11px;
}
.access-list li {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}
.access-no {
  width: 22px;
  height: 22px;
  border-radius: 8px;
  background: var(--sky-soft);
  color: #3f7396;
  font-size: 11px;
  font-weight: 900;
  display: grid;
  place-items: center;
  flex: none;
  margin-top: 1px;
}
.access-list p {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink-2);
  line-height: 1.55;
}
.access-tip {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  margin: 12px 20px 18px;
  padding: 10px 12px;
  border-radius: 13px;
  background: var(--butter-faint);
  color: #8a6a33;
}
.access-tip svg {
  flex: none;
  margin-top: 2px;
}
.access-tip p {
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.55;
}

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
.rotate {
  transform: rotate(45deg);
}
.dlg-body {
  display: grid;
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
.field-row {
  display: grid;
  grid-template-columns: 1.2fr 1fr 1fr;
  gap: 10px;
}
.dlg-foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
.dlg-foot .danger-link {
  margin-right: auto;
  color: var(--coral-deep);
}
.field.is-inline {
  align-content: start;
}
.field :deep(.el-select),
.field :deep(.el-date-editor) {
  width: 100%;
}

.empty {
  display: grid;
  justify-items: center;
  gap: 14px;
  padding: 54px 24px;
  text-align: center;
  color: var(--ink-3);
}
.empty p {
  font-size: 14px;
  font-weight: 600;
}

@media (max-width: 1180px) {
  .pet-top,
  .pet-bottom {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 760px) {
  .hero-main {
    flex-wrap: wrap;
  }
  .edit-btn {
    margin-left: 0;
  }
  .field-row {
    grid-template-columns: 1fr;
  }
}
</style>