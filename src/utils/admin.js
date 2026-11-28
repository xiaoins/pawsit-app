export const ROLE_TEXT = {
  OWNER: '宠物主人',
  PROVIDER: '服务人员',
  ADMIN: '管理员',
}

export const AUDIT_TEXT = {
  PENDING: '待审核',
  APPROVED: '已通过',
  REJECTED: '已驳回',
}

export const AUDIT_TONE = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
}

export const BOOKING_STATUS_TEXT = {
  PENDING_PAYMENT: '待支付',
  PENDING_ACCEPT: '待接单',
  ACCEPTED: '待服务',
  IN_SERVICE: '服务中',
  PENDING_CONFIRM: '待确认',
  COMPLETED: '已完成',
  CANCELLED: '已取消',
  REFUNDED: '已退款',
}

export const BOOKING_STATUS_TONE = {
  PENDING_PAYMENT: 'pending',
  PENDING_ACCEPT: 'pending',
  ACCEPTED: 'upcoming',
  IN_SERVICE: 'serving',
  PENDING_CONFIRM: 'confirm',
  COMPLETED: 'done',
  CANCELLED: 'cancelled',
  REFUNDED: 'refunded',
}

export const SERVICE_TYPE_TEXT = {
  BOARDING: '寄养',
  HOME_FEEDING: '上门喂养',
  DOG_WALK: '遛狗',
}

export const money = (value) => Number(value ?? 0).toFixed(2)

export const shortTime = (value) => (value ? String(value).slice(0, 16) : '-')

export const isoDay = (value) => (value ? String(value).slice(0, 10) : '-')

export const bookingStatusText = (status) => BOOKING_STATUS_TEXT[status] || status
export const bookingStatusTone = (status) => BOOKING_STATUS_TONE[status] || 'pending'
