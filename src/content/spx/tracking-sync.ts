import {
  postUpdateTrackingToBackend,
  resolvePendingOrderCode,
} from '../../utils/spx-tracking-sync'

export interface ActiveSpxOrderSync {
  orderCode?: string
  recipientName: string
  recipientPhone: string
  createdAt: number
  submittedAt?: number
  syncedTrackingCode?: string
}

const SPX_TRACKING_REGEX = /\b(SPXVN[0-9A-Z]{6,16}|SPX[0-9]{8,16})\b/i

export function extractSpxTrackingCodeFromText(text: string): string | null {
  if (!text) return null
  const match = text.match(SPX_TRACKING_REGEX)
  return match ? match[1].toUpperCase() : null
}

function normalizeSimpleText(str: string): string {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim()
}

export function doesRowMatchRecipient(
  rowText: string,
  recipientName?: string,
  recipientPhone?: string,
): boolean {
  if (!rowText) return false
  const digits = (recipientPhone || '').replace(/\D/g, '')
  const rowDigits = rowText.replace(/\D/g, '')
  if (digits.length >= 7) {
    const tail = digits.slice(-7)
    if (rowDigits.includes(tail)) return true
  }

  const cleanName = normalizeSimpleText(recipientName || '')
  if (cleanName.length >= 3) {
    const cleanRow = normalizeSimpleText(rowText)
    if (cleanRow.includes(cleanName)) return true
  }

  return false
}

function showSyncedTrackingBanner(trackingCode: string, orderCode?: string, synced = false) {
  const existing = document.getElementById('bookstore-ai-spx-tracking-sync-banner')
  if (existing) existing.remove()

  const banner = document.createElement('div')
  banner.id = 'bookstore-ai-spx-tracking-sync-banner'
  banner.style.cssText = `
    position: fixed;
    bottom: 18px;
    right: 18px;
    z-index: 2147483647;
    max-width: 400px;
    background: #ecfdf5;
    color: #065f46;
    border: 2px solid #10b981;
    border-radius: 10px;
    padding: 12px 14px;
    box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 12px;
    line-height: 1.45;
  `
  banner.innerHTML = `
    <div style="font-weight: 800; color: #047857; margin-bottom: 4px;">
      📦 Bookstore AI — ${synced ? 'Đã đồng bộ mã vận đơn SPX' : 'Đã bắt được mã vận đơn SPX'}
    </div>
    <div>
      • Mã vận đơn: <strong style="color: #b45309;">${trackingCode}</strong><br/>
      ${
        orderCode
          ? `• Đơn hàng Web: <strong>${orderCode}</strong> (${synced ? 'Đã gắn vào hệ thống' : 'Đã lưu tạm để gắn'})`
          : '• Đã lưu về Extension Side Panel để gắn vào đơn / tra cứu.'
      }
    </div>
  `
  document.body.appendChild(banner)

  setTimeout(() => {
    try {
      banner.remove()
    } catch { }
  }, 15000)
}

export async function syncCapturedTrackingToBackend(
  trackingCode: string,
  orderCode?: string,
): Promise<{ synced: boolean; orderCode?: string; error?: string }> {
  const resolvedOrderCode = await resolvePendingOrderCode(orderCode)
  if (!resolvedOrderCode) {
    return { synced: false, error: 'Chưa có mã đơn hệ thống để gắn' }
  }

  if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
    try {
      const bgRes = await new Promise<{
        success?: boolean
        orderCode?: string
        error?: string
      } | null>((resolve) => {
        chrome.runtime.sendMessage(
          {
            action: 'SYNC_SPX_TRACKING_TO_BACKEND',
            trackingCode,
            orderCode: resolvedOrderCode,
          },
          (res) => {
            if (chrome.runtime.lastError) {
              resolve(null)
              return
            }
            resolve(res || null)
          },
        )
      })
      if (bgRes) {
        return {
          synced: Boolean(bgRes.success),
          orderCode: bgRes.orderCode || resolvedOrderCode,
          error: bgRes.error,
        }
      }
    } catch { }
  }

  const fallback = await postUpdateTrackingToBackend({
    orderCode: resolvedOrderCode,
    trackingCode,
  })
  return {
    synced: fallback.synced,
    orderCode: fallback.orderCode || resolvedOrderCode,
    error: fallback.error,
  }
}

let watcherCleanup: (() => void) | null = null

export function startSpxTrackingWatcher(syncInfo: ActiveSpxOrderSync) {
  if (typeof chrome === 'undefined' || !chrome.storage?.local) return

  if (watcherCleanup) {
    watcherCleanup()
    watcherCleanup = null
  }

  let hasSubmitted = Boolean(syncInfo.submittedAt) || !window.location.href.includes('single-order/create')
  let capturedCode = syncInfo.syncedTrackingCode || ''

  chrome.storage.local.set({ activeSpxOrderSync: syncInfo })

  const onDocumentClick = (e: Event) => {
    const target = e.target as HTMLElement | null
    const btn = target?.closest('button, [role="button"]') as HTMLElement | null
    if (!btn) return
    const text = (btn.textContent || '').trim().toLowerCase()
    if (
      text.includes('tạo đơn') ||
      text.includes('xác nhận') ||
      text.includes('gửi đơn') ||
      text === 'submit' ||
      text === 'create'
    ) {
      hasSubmitted = true
      chrome.storage.local.set({
        activeSpxOrderSync: {
          ...syncInfo,
          submittedAt: Date.now(),
        },
      })
    }
  }

  document.addEventListener('click', onDocumentClick, true)

  const scanForTrackingCode = async () => {
    if (capturedCode) return

    // 1. Luôn kiểm tra URL trước (SPX chuyển trang detail/success kèm tracking)
    const fromUrl = extractSpxTrackingCodeFromText(window.location.href)
    if (fromUrl) {
      await handleCaptured(fromUrl)
      return
    }

    // 2. Chỉ quét DOM sau khi người dùng đã bấm Tạo đơn hoặc trang đã chuyển khỏi form tạo đơn
    if (!hasSubmitted && window.location.href.includes('single-order/create')) {
      return
    }

    // Ưu tiên 1: Modal / Notification / Result xác nhận tạo đơn thành công
    const priorityContainers = Array.from(
      document.querySelectorAll(
        '.ant-modal, .ant-modal-content, .ant-notification-notice, .ant-message, .ant-result, [class*="success"], [class*="result"]',
      ),
    ) as HTMLElement[]

    for (const el of priorityContainers) {
      if (el.closest('#bookstore-ai-spx-banner, #bookstore-ai-spx-tracking-sync-banner, #spx-ai-address-mismatch-banner')) {
        continue
      }
      const txt = el.innerText || el.textContent || ''
      const found = extractSpxTrackingCodeFromText(txt)
      if (found) {
        await handleCaptured(found)
        return
      }
    }

    // Ưu tiên 2: Bảng danh sách / bảng kết quả sau khi tạo đơn
    const tableRows = Array.from(
      document.querySelectorAll('table tr, .ant-table-row'),
    ) as HTMLElement[]
    if (tableRows.length > 0) {
      const isSingleOrderPostSubmitPage =
        !window.location.href.includes('single-order/create') && tableRows.length <= 3

      for (const row of tableRows) {
        const txt = row.innerText || row.textContent || ''
        if (
          !isSingleOrderPostSubmitPage &&
          !doesRowMatchRecipient(txt, syncInfo.recipientName, syncInfo.recipientPhone)
        ) {
          continue
        }
        const found = extractSpxTrackingCodeFromText(txt)
        if (found) {
          await handleCaptured(found)
          return
        }
      }
      if (tableRows.length > 3) {
        return
      }
    }

    // Ưu tiên 3: Trang chi tiết / kết quả tạo đơn thành công
    const detailContainers = Array.from(
      document.querySelectorAll('[class*="detail"], [class*="order"], main'),
    ) as HTMLElement[]
    for (const el of detailContainers) {
      if (el.closest('#bookstore-ai-spx-banner, #bookstore-ai-spx-tracking-sync-banner, #spx-ai-address-mismatch-banner')) {
        continue
      }
      const txt = el.innerText || el.textContent || ''
      const found = extractSpxTrackingCodeFromText(txt)
      if (found) {
        await handleCaptured(found)
        return
      }
    }
  }

  const handleCaptured = async (trackingCode: string) => {
    if (capturedCode) return
    capturedCode = trackingCode

    const targetOrderCode = await resolvePendingOrderCode(syncInfo.orderCode)
    const syncResult = await syncCapturedTrackingToBackend(trackingCode, targetOrderCode)
    const synced = syncResult.synced
    const finalOrderCode = syncResult.orderCode || targetOrderCode

    await chrome.storage.local.set({
      lastCapturedSpxTracking: {
        trackingCode,
        orderCode: finalOrderCode,
        recipientPhone: syncInfo.recipientPhone,
        capturedAt: Date.now(),
        synced,
        syncError: synced ? undefined : syncResult.error,
      },
    })

    if (synced) {
      chrome.storage.local.remove(['activeSpxOrderSync'])
    } else {
      chrome.storage.local.set({
        activeSpxOrderSync: {
          ...syncInfo,
          orderCode: finalOrderCode,
          syncedTrackingCode: trackingCode,
        },
      })
    }

    showSyncedTrackingBanner(trackingCode, finalOrderCode, synced)
    cleanup()
  }

  const observer = new MutationObserver(() => {
    void scanForTrackingCode()
  })
  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true })
  }

  const intervalId = window.setInterval(() => {
    void scanForTrackingCode()
  }, 1500)

  const timeoutId = window.setTimeout(() => {
    cleanup()
  }, 5 * 60 * 1000)

  const cleanup = () => {
    document.removeEventListener('click', onDocumentClick, true)
    observer.disconnect()
    window.clearInterval(intervalId)
    window.clearTimeout(timeoutId)
    if (watcherCleanup === cleanup) {
      watcherCleanup = null
    }
  }

  watcherCleanup = cleanup
  void scanForTrackingCode()
}

export function resumeSpxTrackingWatcherIfActive() {
  if (typeof chrome === 'undefined' || !chrome.storage?.local) return
  chrome.storage.local.get(['activeSpxOrderSync'], (res) => {
    const syncInfo = res?.activeSpxOrderSync as ActiveSpxOrderSync | undefined
    if (
      syncInfo &&
      !syncInfo.syncedTrackingCode &&
      Date.now() - (syncInfo.createdAt || 0) < 10 * 60 * 1000
    ) {
      startSpxTrackingWatcher(syncInfo)
    }
  })
}
