import { AlertTriangle, CheckCircle2, ExternalLink, RefreshCw, ShieldAlert, Truck } from 'lucide-react'
import type {
  ChatOrderHints,
  DuplicateCheckResult,
  DuplicateOrderMatch,
  LocalRecentOrderEntry,
} from '../../types/assistant'

interface DuplicateOrderAlertCardProps {
  duplicateCheck: DuplicateCheckResult | null
  isChecking: boolean
  chatOrderHints: ChatOrderHints
  localRecentOrder: LocalRecentOrderEntry | null
  createdOrderCode: string | null
  forceCreateConfirmed: boolean
  onToggleForceCreate: (checked: boolean) => void
  onReuseOrderForSpx: (match: DuplicateOrderMatch) => void
  onGoToTracking: (trackingCode: string) => void
  onRecheck: () => void
}

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Chờ xử lý',
  CONFIRMED: 'Đã xác nhận',
  PREPARING: 'Đang chuẩn bị',
  SHIPPING: 'Đang giao',
  DELIVERED: 'Đã giao',
  RETURNED: 'Hoàn hàng',
  FAILED: 'Giao thất bại',
}

export function DuplicateOrderAlertCard({
  duplicateCheck,
  isChecking,
  chatOrderHints,
  localRecentOrder,
  createdOrderCode,
  forceCreateConfirmed,
  onToggleForceCreate,
  onReuseOrderForSpx,
  onGoToTracking,
  onRecheck,
}: DuplicateOrderAlertCardProps) {
  if (createdOrderCode) return null

  const matchedOrders = duplicateCheck?.matchedOrders || []
  const isExact = duplicateCheck?.matchLevel === 'EXACT'
  const hasBackendMatches = matchedOrders.length > 0

  const showLocalFallback =
    !hasBackendMatches &&
    Boolean(localRecentOrder?.orderCode)

  const unmatchedChatOrders = chatOrderHints.orderCodes.filter(
    (code) =>
      !matchedOrders.some((m) => m.orderCode.toUpperCase() === code.toUpperCase()) &&
      localRecentOrder?.orderCode?.toUpperCase() !== code.toUpperCase(),
  )

  if (!isChecking && !hasBackendMatches && !showLocalFallback && unmatchedChatOrders.length === 0) {
    return null
  }

  return (
    <div className="space-y-2">
      {isChecking && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-2 text-[11px] text-slate-600 flex items-center gap-1.5">
          <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-600 shrink-0" />
          <span>Đang kiểm tra đơn trùng trên hệ thống theo SĐT & sản phẩm...</span>
        </div>
      )}

      {unmatchedChatOrders.length > 0 && (
        <div className="bg-sky-50 border border-sky-200 rounded-lg p-2.5 text-xs text-sky-900 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-0.5">
            <p className="font-bold text-[11px]">
              Đoạn chat đã từng nhắc tới mã đơn: {unmatchedChatOrders.join(', ')}
            </p>
            {chatOrderHints.trackingCodes.length > 0 && (
              <p className="text-[11px] text-sky-800">
                Mã vận đơn trong chat: <strong>{chatOrderHints.trackingCodes.join(', ')}</strong>
              </p>
            )}
            <p className="text-[10.5px] text-sky-700">
              Hãy kiểm tra kỹ lịch sử hội thoại để tránh lên lại đơn đã chốt trước đó.
            </p>
          </div>
        </div>
      )}

      {showLocalFallback && localRecentOrder && (
        <div className="bg-amber-50 border border-amber-300 rounded-lg p-2.5 text-xs text-amber-900 space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-bold flex items-center gap-1.5 text-[11px]">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              SĐT này vừa được bạn lên đơn trên máy này
            </span>
            <button
              type="button"
              onClick={onRecheck}
              className="text-[10px] text-indigo-600 hover:underline font-semibold cursor-pointer"
            >
              Kiểm tra lại
            </button>
          </div>
          <p className="text-[11px]">
            Mã đơn: <strong>{localRecentOrder.orderCode}</strong> ({Number(localRecentOrder.total || 0).toLocaleString('vi-VN')} đ)
            {localRecentOrder.trackingCode ? ` • SPX: ${localRecentOrder.trackingCode}` : ''}
          </p>
          <p className="text-[10.5px] text-amber-800 truncate">{localRecentOrder.itemsSummary}</p>
        </div>
      )}

      {hasBackendMatches && (
        <div
          className={`rounded-lg border p-2.5 text-xs space-y-2 shadow-2xs ${
            isExact
              ? 'bg-rose-50 border-rose-300 text-rose-900'
              : 'bg-amber-50 border-amber-300 text-amber-900'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-1.5">
              {isExact ? (
                <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-bold text-[11.5px]">
                  {isExact
                    ? 'Cảnh báo trùng đơn! Khách đã có đơn giống hệt gần đây'
                    : 'Lưu ý: SĐT này vừa có đơn hàng gần đây'}
                </p>
                <p className="text-[10.5px] opacity-90">
                  {matchedOrders[0].reason}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRecheck}
              title="Kiểm tra lại đơn trùng"
              className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/80 border border-current/20 hover:bg-white cursor-pointer shrink-0"
            >
              ↻ Check lại
            </button>
          </div>

          <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
            {matchedOrders.slice(0, 3).map((match) => (
              <div
                key={match.id || match.orderCode}
                className="bg-white/95 rounded border border-slate-200 p-2 text-[11px] text-slate-700 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-indigo-700">{match.orderCode}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                      {STATUS_LABELS[match.status] || match.status}
                    </span>
                    {match.trackingCode && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                        {match.trackingCode}
                      </span>
                    )}
                  </div>
                  <span className="font-bold text-emerald-700 shrink-0">
                    {Number(match.total || 0).toLocaleString('vi-VN')} đ
                  </span>
                </div>

                {match.items?.length > 0 && (
                  <p className="text-[10.5px] text-slate-600 line-clamp-2">
                    Sách: {match.items.map((it) => `${it.title} (x${it.quantity})`).join(', ')}
                  </p>
                )}

                <div className="flex items-center justify-between gap-1.5 pt-0.5">
                  <span className="text-[10px] text-slate-400">
                    {match.createdAt ? new Date(match.createdAt).toLocaleString('vi-VN') : ''}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {match.trackingCode && (
                      <button
                        type="button"
                        onClick={() => onGoToTracking(match.trackingCode!)}
                        className="px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Truck className="w-3 h-3" />
                        Tracking
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onReuseOrderForSpx(match)}
                      className="px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                      title="Liên kết lại đơn này để không tạo đơn mới trên Web Quản lý"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Dùng đơn này & Điền SPX
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {isExact && (
            <label className="flex items-center gap-2 pt-1 border-t border-rose-200 text-[11px] font-semibold text-rose-950 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={forceCreateConfirmed}
                onChange={(e) => onToggleForceCreate(e.target.checked)}
                className="rounded border-rose-400 text-rose-600 focus:ring-rose-500"
              />
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                Tôi đã kiểm tra và xác nhận khách đặt thêm đơn mới
              </span>
            </label>
          )}
        </div>
      )}
    </div>
  )
}
