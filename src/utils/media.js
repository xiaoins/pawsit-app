import avatarCat from '@/assets/avatar-cat.png'
import avatarGrey from '@/assets/avatar-cat-grey.png'
import avatarCorgi from '@/assets/avatar-corgi.png'
import avatarSitter from '@/assets/avatar-sitter.png'
import avatarSitter2 from '@/assets/avatar-sitter-2.png'
import photoFeed from '@/assets/photo-feed.png'
import photoPlay from '@/assets/photo-play.png'
import photoWalk from '@/assets/photo-walk-1.png'

export const splitImages = (value) =>
  typeof value === 'string' && value.trim()
    ? value
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : []

export function petPhoto(pet) {
  if (pet?.avatar) return pet.avatar
  if (pet?.species === 'DOG') return avatarCorgi
  if (pet?.species === 'CAT') return /英短|蓝猫/.test(pet.breed ?? '') ? avatarGrey : avatarCat
  return avatarCat
}

export function providerPhoto(provider, index = 0) {
  if (provider?.avatar) return provider.avatar
  return index % 2 ? avatarSitter2 : avatarSitter
}

export function servicePhoto(service) {
  const own = splitImages(service?.images)
  if (own.length) return own[0]
  if (service?.type === 'DOG_WALK') return photoWalk
  if (service?.type === 'BOARDING') return photoPlay
  return photoFeed
}

export function petAge(pet) {
  if (!pet?.birthday) return '年龄待补充'
  const born = new Date(`${pet.birthday}T00:00:00`)
  const now = new Date()
  let months = (now.getFullYear() - born.getFullYear()) * 12 + now.getMonth() - born.getMonth()
  if (now.getDate() < born.getDate()) months -= 1
  if (months < 0) return '年龄待补充'
  if (months < 12) return `${months} 个月`
  const years = Math.floor(months / 12)
  const rest = months % 12
  return rest ? `${years} 岁 ${rest} 个月` : `${years} 岁`
}

export const genderSymbol = (pet) =>
  pet?.gender === 'MALE' ? '♂' : pet?.gender === 'FEMALE' ? '♀' : '·'

export const genderText = (pet) =>
  pet?.gender === 'MALE' ? '公' : pet?.gender === 'FEMALE' ? '母' : '未知'

export const speciesText = (species) =>
  species === 'DOG' ? '狗狗' : species === 'CAT' ? '猫咪' : '其他'

export const weightText = (pet) => (pet?.weight ? `${Number(pet.weight)}kg` : '体重待补充')