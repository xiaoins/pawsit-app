import { monthDay, whenText } from '@/utils/datetime'
import { petPhoto, splitImages } from '@/utils/media'

export const PENDING_PAYMENT = 'PENDING_PAYMENT'
export const PENDING_ACCEPT = 'PENDING_ACCEPT'
export const ACCEPTED = 'ACCEPTED'
export const IN_SERVICE = 'IN_SERVICE'
export const PENDING_CONFIRM = 'PENDING_CONFIRM'
export const COMPLETED = 'COMPLETED'
export const CANCELLED = 'CANCELLED'
export const REFUNDED = 'REFUNDED'

const STATUS_TYPE = {
  PENDING_PAYMENT: 'pending-pay',
  PENDING_ACCEPT: 'pending',
  ACCEPTED: 'upcoming',
  IN_SERVICE: 'serving',
  PENDING_CONFIRM: 'confirm',
  COMPLETED: 'done',
  CANCELLED: 'cancelled',
  REFUNDED: 'refunded',
}

const ACTIVE = new Set([PENDING_PAYMENT, PENDING_ACCEPT, ACCEPTED, IN_SERVICE, PENDING_CONFIRM])

export const isActiveStatus = (status) => ACTIVE.has(status)

export function parseRemark(remark = '') {
  const result = { address: '', contact: '', note: '', items: [] }
  const lines = String(remark).split(/\n+/)
  const rest = []
  for (const line of lines) {
    const text = line.trim()
    if (!text) continue
    if (text.startsWith('上门地址：')) result.address = text.slice(5).trim()
    else if (text.startsWith('联系人：')) result.contact = text.slice(4).trim()
    else if (text.startsWith('服务内容：'))
      result.items = text
        .slice(5)
        .split(/[、,，]/)
        .map((s) => s.trim())
        .filter(Boolean)
    else if (text.startsWith('备注：')) result.note = text.slice(3).trim()
    else rest.push(text)
  }
  if (!result.note && rest.length) result.note = rest.join('；')
  return result
}

export function composeRemark({ address, contact, email, reminders = [], note }) {
  const lines = []
  if (address?.trim()) lines.push(`上门地址：${address.trim()}`)
  if (contact?.trim()) lines.push(`联系人：${contact.trim()} · ${email?.trim() ?? ''}`)
  if (reminders.length) lines.push(`服务内容：${reminders.join('、')}`)
  if (note?.trim()) lines.push(`备注：${note.trim()}`)
  return lines.join('\n').slice(0, 500)
}

export function bookingWhen(vo) {
  if (vo.serviceType === 'BOARDING') {
    return `${monthDay(vo.startDate)} - ${monthDay(vo.endDate)} · ${vo.days} 天`
  }
  return whenText(vo.startDate, vo.timeSlot || '')
}

export function toOrder(vo, pets = []) {
  const parsed = parseRemark(vo.remark)
  const pet = pets.find((p) => p.id === vo.petId)
  return {
    ...vo,
    uid: vo.id,
    id: vo.orderNo,
    service: vo.serviceName,
    price: Number(vo.totalAmount ?? 0),
    priceText: Number(vo.totalAmount ?? 0).toFixed(2),
    date: monthDay(vo.startDate),
    when: bookingWhen(vo),
    slot: vo.timeSlot || '',
    pet: vo.petName || pet?.name || '宠物',
    avatar: petPhoto(pet),
    status: vo.status,
    statusText: vo.statusText,
    statusType: STATUS_TYPE[vo.status] ?? 'pending',
    address: parsed.address || vo.venueAddress || vo.venueName || '以护理师确认为准',
    contact: parsed.contact || `${vo.ownerName ?? ''} · ${vo.ownerPhone || vo.ownerEmail || ''}`,
    note: parsed.note,
    reminders: parsed.items,
    rating: vo.myRating ?? 0,
    reviewed: Boolean(vo.reviewed),
    active: isActiveStatus(vo.status),
  }
}

export const statusTypeOf = (status) => STATUS_TYPE[status] ?? 'pending'

function providerPetPhoto(vo) {
  if (vo.serviceType === 'DOG_WALK') return petPhoto({ species: 'DOG' })
  if (vo.serviceType === 'BOARDING') return petPhoto({ species: 'CAT', breed: '英短' })
  return petPhoto({ species: 'CAT' })
}

export function toProviderOrder(vo) {
  const parsed = parseRemark(vo.remark)
  return {
    ...vo,
    uid: vo.id,
    orderId: vo.id,
    id: vo.orderNo,
    service: vo.serviceName,
    pet: vo.petName || '宠物',
    owner: vo.ownerName || '宠主',
    ownerEmail: vo.ownerEmail || '',
    ownerPhone: vo.ownerPhone || '',
    price: Number(vo.totalAmount ?? 0),
    priceText: Number(vo.totalAmount ?? 0).toFixed(2),
    date: monthDay(vo.startDate),
    when: bookingWhen(vo),
    status: vo.status,
    statusText: vo.statusText,
    statusType: statusTypeOf(vo.status),
    address: parsed.address || vo.venueAddress || '上门地址接单后同步',
    contact: parsed.contact || `${vo.ownerName ?? ''} · ${vo.ownerPhone || vo.ownerEmail || ''}`,
    note: parsed.note,
    reminders: parsed.items,
    venue: vo.venueName || '',
    rating: vo.myRating ?? 0,
    reviewed: Boolean(vo.reviewed),
    avatar: providerPetPhoto(vo),
  }
}

export function toFeedingRecord(record) {
  const time = record.recordTime || ''
  return {
    id: record.id,
    time: time.slice(5, 16).replace('-', '/'),
    text: record.content || '完成一次照护',
    meta: [
      record.foodAmount ? `喂食 ${record.foodAmount}` : '',
      record.water ? `饮水 ${record.water}` : '',
      record.petStatus || '',
      record.weight ? `体重 ${record.weight}kg` : '',
    ]
      .filter(Boolean)
      .join(' · '),
    photos: splitImages(record.photos),
  }
}