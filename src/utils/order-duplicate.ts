import type { ChatOrderHints, LocalRecentOrderEntry } from '../types/assistant'

const RECENT_ORDERS_STORAGE_KEY = 'recentOrdersByPhone'
const RECENT_ORDER_TTL_MS = 48 * 60 * 60 * 1000

export function normalizePhoneKey(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('84') && digits.length >= 11) {
    return `0${digits.slice(2)}`
  }
  if (!digits.startsWith('0') && digits.length === 9) {
    return `0${digits}`
  }
  return digits
}

export function extractOrderHintsFromChat(rawChatText: string): ChatOrderHints {
  if (!rawChatText) {
    return { orderCodes: [], trackingCodes: [] }
  }

  const lines = rawChatText.split('\n')
  const sellerText = lines
    .filter((line) => {
      const trimmed = line.trim()
      return (
        trimmed.startsWith('[Người bán]:') ||
        trimmed.startsWith('Shop:') ||
        !trimmed.startsWith('[Khách hàng]:')
      )
    })
    .join('\n')

  const orderMatches = sellerText.match(/\bORD-\d+(?:-\d+)?\b/gi) || []
  const trackingMatches =
    sellerText.match(/\b(?:SPXVN[0-9A-Z]{6,16}|SPX[0-9]{8,16})\b/gi) || []

  return {
    orderCodes: Array.from(new Set(orderMatches.map((m) => m.toUpperCase()))),
    trackingCodes: Array.from(new Set(trackingMatches.map((m) => m.toUpperCase()))),
  }
}

export function buildOrderIdempotencyKey(
  sessionNonce: string,
  phone: string,
  items: Array<{ title: string; quantity: number }>,
  total: number,
): string {
  const normPhone = normalizePhoneKey(phone) || 'nophone'
  const itemsSig = items
    .map((it) => `${(it.title || '').trim().toLowerCase()}:${it.quantity}`)
    .sort()
    .join('|')
  const raw = `${sessionNonce}:${normPhone}:${Math.round(total)}:${itemsSig}`

  // FNV-1a 32-bit hash gọn nhẹ, ổn định theo nội dung phiên tạo đơn
  let hash = 0x811c9dc5
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return `ext-${normPhone}-${(hash >>> 0).toString(36)}`
}

export async function readLocalRecentOrderByPhone(
  phone: string,
): Promise<LocalRecentOrderEntry | null> {
  const key = normalizePhoneKey(phone)
  if (!key || typeof chrome === 'undefined' || !chrome.storage?.local) return null

  try {
    const res = (await chrome.storage.local.get([RECENT_ORDERS_STORAGE_KEY])) as Record<string, any>
    const map = (res?.[RECENT_ORDERS_STORAGE_KEY] || {}) as Record<string, LocalRecentOrderEntry>
    const entry = map[key]
    if (!entry) return null
    if (Date.now() - Number(entry.createdAt || 0) > RECENT_ORDER_TTL_MS) {
      return null
    }
    return entry
  } catch {
    return null
  }
}

export function recordCreatedOrderLocally(
  phone: string,
  orderCode: string,
  trackingCode: string | null,
  total: number,
  itemsSummary: string,
): LocalRecentOrderEntry {
  const now = Date.now()
  const entry: LocalRecentOrderEntry = {
    orderCode,
    trackingCode,
    total,
    itemsSummary,
    createdAt: now,
  }
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    chrome.storage.local.set({
      lastCreatedOrder: { orderCode, createdAt: now },
    })
  }
  void saveLocalRecentOrderByPhone(phone, entry)
  return entry
}

export async function saveLocalRecentOrderByPhone(
  phone: string,
  entry: LocalRecentOrderEntry,
): Promise<void> {
  const key = normalizePhoneKey(phone)
  if (!key || typeof chrome === 'undefined' || !chrome.storage?.local) return

  try {
    const res = (await chrome.storage.local.get([RECENT_ORDERS_STORAGE_KEY])) as Record<string, any>
    const existing = (res?.[RECENT_ORDERS_STORAGE_KEY] || {}) as Record<string, LocalRecentOrderEntry>
    const now = Date.now()

    const prunedEntries = Object.entries(existing)
      .filter(([, val]) => now - Number(val?.createdAt || 0) <= RECENT_ORDER_TTL_MS)
      .sort((a, b) => Number(b[1]?.createdAt || 0) - Number(a[1]?.createdAt || 0))
      .slice(0, 29)

    const nextMap: Record<string, LocalRecentOrderEntry> = Object.fromEntries(prunedEntries)
    nextMap[key] = entry

    await chrome.storage.local.set({ [RECENT_ORDERS_STORAGE_KEY]: nextMap })
  } catch {
    // Bỏ qua lỗi lưu local cache
  }
}
