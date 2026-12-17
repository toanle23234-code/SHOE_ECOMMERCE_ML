const PENDING_EVENTS_KEY = 'shoe-ecommerce-pending-behavior-events'
const MAX_PENDING_EVENTS = 500

export const createBehaviorEventId = (cryptoSource = globalThis.crypto) => {
  if (typeof cryptoSource?.randomUUID === 'function') {
    return cryptoSource.randomUUID()
  }
  if (typeof cryptoSource?.getRandomValues !== 'function') {
    throw new Error('Không thể tạo mã sự kiện hành vi an toàn.')
  }

  const bytes = cryptoSource.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0'))
  return [
    hex.slice(0, 4).join(''),
    hex.slice(4, 6).join(''),
    hex.slice(6, 8).join(''),
    hex.slice(8, 10).join(''),
    hex.slice(10, 16).join(''),
  ].join('-')
}

export const readPendingBehaviorEvents = (storage) => {
  const stored = storage.getItem(PENDING_EVENTS_KEY)
  if (!stored) return []

  const events = JSON.parse(stored)
  if (
    !Array.isArray(events) ||
    events.some((event) =>
      !event ||
      typeof event !== 'object' ||
      typeof event.clientEventId !== 'string'
    )
  ) {
    throw new Error('Hàng đợi hành vi trong trình duyệt không hợp lệ.')
  }
  return events
}

export const enqueueBehaviorEvent = (storage, event) => {
  const pending = readPendingBehaviorEvents(storage)
  if (pending.some((item) => item.clientEventId === event.clientEventId)) return
  if (pending.length >= MAX_PENDING_EVENTS) {
    throw new Error('Hàng đợi ghi nhận hành vi đã đầy; cần kết nối lại máy chủ.')
  }
  storage.setItem(
    PENDING_EVENTS_KEY,
    JSON.stringify([...pending, event]),
  )
}

export const removePendingBehaviorEvent = (storage, clientEventId) => {
  const pending = readPendingBehaviorEvents(storage)
  const remaining = pending.filter(
    (event) => event.clientEventId !== clientEventId,
  )
  if (remaining.length) {
    storage.setItem(PENDING_EVENTS_KEY, JSON.stringify(remaining))
  } else {
    storage.removeItem(PENDING_EVENTS_KEY)
  }
}
