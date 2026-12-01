import type { TrackingCheckpoint, TrackingResult } from '../types/assistant'

interface SpxPublicCheckpoint {
  status?: string | number
  timestamp?: number
  message?: string
  location?: string
}

const SPX_STATUS_LABELS: Record<string, string> = {
  '1': 'Đơn hàng đã được tạo',
  '2': 'SPX đã tiếp nhận kiện hàng',
  '3': 'Đang luân chuyển / Trung chuyển bưu cục',
  '4': 'Đang giao hàng tới người nhận',
  '5': 'Giao hàng thành công',
  '6': 'Giao hàng thất bại / Chờ giao lại',
  '7': 'Đang hoàn hàng',
  '8': 'Đơn hàng đã hủy',
  ORDER_CREATED: 'Đơn hàng đã được tạo',
  PICKED_UP: 'SPX đã lấy hàng',
  IN_TRANSIT: 'Đang vận chuyển',
  DELIVERING: 'Đang giao đến người nhận',
  OUT_FOR_DELIVERY: 'Đang giao hàng',
  DELIVERED: 'Giao hàng thành công',
  DELIVERY_FAILED: 'Giao hàng thất bại',
  RETURNING: 'Đang chuyển hoàn',
  RETURNED: 'Đã trả hàng cho người gửi',
  CANCELLED: 'Đã hủy đơn',
}

function toEpochMs(ts?: number): number {
  if (!ts || !Number.isFinite(ts)) return 0
  return ts > 1e11 ? ts : ts * 1000
}

export function buildSpxTrackPageUrl(trackingCode?: string): string {
  const clean = (trackingCode || '').trim().toUpperCase()
  if (!clean) return 'https://spx.vn/track'
  return `https://spx.vn/track?tracking_number=${encodeURIComponent(clean)}`
}

export function parseSpxPublicTrackingResponse(
  json: any,
  trackingCode: string,
): TrackingResult | null {
  if (!json || typeof json !== 'object' || json.retcode !== 0 || !json.data) {
    return null
  }

  const rawList: SpxPublicCheckpoint[] = Array.isArray(json.data.tracking_list)
    ? json.data.tracking_list
    : []
  if (rawList.length === 0) return null

  const sorted = [...rawList].sort(
    (a, b) => toEpochMs(b.timestamp) - toEpochMs(a.timestamp),
  )

  const checkpoints: TrackingCheckpoint[] = sorted.map((cp) => {
    const epochMs = toEpochMs(cp.timestamp)
    const dateObj = epochMs > 0 ? new Date(epochMs) : new Date()
    return {
      time:
        epochMs > 0
          ? dateObj.toLocaleString('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
            })
          : 'Vừa xong',
      desc: cp.message || '',
      location: cp.location || undefined,
    }
  })

  const latestRawStatus = String(sorted[0]?.status ?? '').trim().toUpperCase()
  const latestDesc = checkpoints[0]?.desc || ''
  const statusText =
    SPX_STATUS_LABELS[latestRawStatus] || latestDesc || 'Đang vận chuyển'

  const isDelivered =
    latestRawStatus === '5' ||
    latestRawStatus === 'DELIVERED' ||
    statusText.toLowerCase().includes('thành công')
  const isReturned =
    latestRawStatus === '7' ||
    latestRawStatus === 'RETURNED' ||
    latestRawStatus === 'RETURNING' ||
    statusText.toLowerCase().includes('hoàn')
  const isCancelled =
    latestRawStatus === '8' ||
    latestRawStatus === 'CANCELLED' ||
    statusText.toLowerCase().includes('hủy')
  const isFailed =
    !isDelivered &&
    !isReturned &&
    !isCancelled &&
    (latestRawStatus === '6' ||
      latestRawStatus === 'DELIVERY_FAILED' ||
      statusText.toLowerCase().includes('thất bại'))

  const cleanCode = trackingCode.trim().toUpperCase()
  return {
    success: true,
    trackingCode: cleanCode,
    carrierUrl: buildSpxTrackPageUrl(cleanCode),
    status: latestRawStatus || 'IN_TRANSIT',
    statusText,
    source: 'SPX_DIRECT',
    isDelivered,
    isReturned,
    isCancelled,
    isFailed,
    checkpoints,
  }
}

export async function fetchSpxPublicTracking(
  trackingCode: string,
): Promise<TrackingResult | null> {
  const cleanCode = (trackingCode || '').trim().toUpperCase()
  if (!cleanCode) return null

  const controller = new AbortController()
  const timeoutId = globalThis.setTimeout(() => controller.abort(), 7000)

  try {
    const res = await fetch(
      `https://spx.vn/api/v2/fleet_order/tracking/search?sls_tracking_number=${encodeURIComponent(cleanCode)}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json, text/plain, */*',
        },
        signal: controller.signal,
      },
    )
    if (!res.ok) return null
    const json = await res.json().catch(() => null)
    return parseSpxPublicTrackingResponse(json, cleanCode)
  } catch {
    return null
  } finally {
    globalThis.clearTimeout(timeoutId)
  }
}
