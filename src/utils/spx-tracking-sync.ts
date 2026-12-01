import { unwrapResponseEnvelope } from './api-unwrap'
import { buildAssistantHeaders, fetchWithFallback, resolveBackendBaseUrl } from './auth-headers'

export interface SyncTrackingParams {
  orderCode?: string
  trackingCode: string
  baseUrl?: string
}

export interface SyncTrackingResult {
  synced: boolean
  orderCode?: string
  trackingCode: string
  error?: string
}

/**
 * Resolve target BookStore order code from explicit parameter or chrome.storage fallback.
 */
export async function resolvePendingOrderCode(explicitOrderCode?: string): Promise<string | undefined> {
  const cleanExplicit = (explicitOrderCode || '').trim().toUpperCase()
  if (cleanExplicit) return cleanExplicit

  if (typeof chrome === 'undefined' || !chrome.storage?.local) return undefined
  try {
    const stored = (await chrome.storage.local.get([
      'activeSpxOrderSync',
      'lastCreatedOrder',
    ])) as Record<string, any>
    const activeCode = (stored?.activeSpxOrderSync?.orderCode || '').trim().toUpperCase()
    if (activeCode) return activeCode

    const lastOrder = stored?.lastCreatedOrder
    if (
      lastOrder?.orderCode &&
      Date.now() - Number(lastOrder.createdAt || 0) < 60 * 60 * 1000
    ) {
      return String(lastOrder.orderCode).trim().toUpperCase()
    }
  } catch { }
  return undefined
}

/**
 * Call backend /api/assistant/update-tracking to bind an SPX tracking code to a BookStore order.
 */
export async function postUpdateTrackingToBackend(
  params: SyncTrackingParams,
): Promise<SyncTrackingResult> {
  const trackingCode = (params.trackingCode || '').trim().toUpperCase()
  const orderCode = await resolvePendingOrderCode(params.orderCode)
  if (!orderCode || !trackingCode) {
    return {
      synced: false,
      orderCode,
      trackingCode,
      error: !orderCode ? 'Chưa xác định mã đơn BookStore để gắn' : 'Thiếu mã vận đơn SPX',
    }
  }

  try {
    const baseUrl = (params.baseUrl || (await resolveBackendBaseUrl())).replace(/\/+$/, '')
    const headers = await buildAssistantHeaders()
    const payload = JSON.stringify({
      orderCode,
      trackingCode,
      shippingMethod: 'Shopee Xpress (SPX)',
    })

    const res = await fetchWithFallback(
      [`${baseUrl}/api/assistant/update-tracking`, `${baseUrl}/api/v1/assistant/update-tracking`],
      () => ({ method: 'POST', headers, body: payload }),
    )

    if (!res) {
      return {
        synced: false,
        orderCode,
        trackingCode,
        error: `Không kết nối được backend (${baseUrl})`,
      }
    }

    const json = await res.json().catch(() => null)
    const inner = unwrapResponseEnvelope<Record<string, any>>(json)
    if (res.ok && inner?.success !== false) {
      return { synced: true, orderCode, trackingCode }
    }

    return {
      synced: false,
      orderCode,
      trackingCode,
      error: inner?.error || json?.message || `HTTP ${res.status}`,
    }
  } catch (err: any) {
    return {
      synced: false,
      orderCode,
      trackingCode,
      error: err?.message || String(err),
    }
  }
}
