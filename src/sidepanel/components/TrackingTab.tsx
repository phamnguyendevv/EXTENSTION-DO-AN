import { ExternalLink, Info, RefreshCw, Search } from 'lucide-react'
import type { TrackingResult } from '../../types/assistant'
import { buildSpxTrackPageUrl } from '../../utils/spx-tracking'

interface TrackingTabProps {
  trackingInput: string
  setTrackingInput: (val: string) => void
  isTracking: boolean
  isSyncing: boolean
  syncMessage: string
  trackingResult: TrackingResult | null
  onTrack: () => void
  onSyncStatus: () => void
}

function getStatusBadgeClass(result: TrackingResult): string {
  const statusUpper = (result.status || '').toUpperCase()
  if (result.isDelivered || statusUpper === 'DELIVERED' || statusUpper === '5') {
    return 'bg-emerald-100 text-emerald-800'
  }
  if (
    result.isReturned ||
    result.isCancelled ||
    result.isFailed ||
    statusUpper === 'RETURNED' ||
    statusUpper === 'RETURNING' ||
    statusUpper === 'CANCELLED' ||
    statusUpper === 'FAILED' ||
    statusUpper === 'DELIVERY_FAILED' ||
    statusUpper === '6' ||
    statusUpper === '7' ||
    statusUpper === '8'
  ) {
    return 'bg-rose-100 text-rose-800'
  }
  if (statusUpper === 'NOT_FOUND' || statusUpper === 'UNKNOWN') {
    return 'bg-slate-200 text-slate-700'
  }
  return 'bg-amber-100 text-amber-800'
}

function getSourceBadge(source?: string) {
  if (source === 'SPX_API') {
    return (
      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
        Dữ liệu thực từ SPX
      </span>
    )
  }
  if (source === 'SPX_DIRECT') {
    return (
      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
        Tra cứu trực tiếp SPX
      </span>
    )
  }
  if (source === 'SYSTEM_ESTIMATE') {
    return (
      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200">
        Ước tính từ đơn nội bộ
      </span>
    )
  }
  return (
    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
      Chưa có dữ liệu từ SPX
    </span>
  )
}

export function TrackingTab({
  trackingInput,
  setTrackingInput,
  isTracking,
  isSyncing,
  syncMessage,
  trackingResult,
  onTrack,
  onSyncStatus,
}: TrackingTabProps) {
  const canSyncOrder = Boolean(
    trackingResult?.source === 'SPX_API' && trackingResult?.order && trackingResult?.trackingCode,
  )

  return (
    <div className="space-y-3">
      <div className="bg-white rounded-lg border border-slate-200 p-3 shadow-xs space-y-3">
        <div className="font-bold text-xs text-slate-800">Tra cứu vận đơn Shopee Xpress</div>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Nhập mã vận đơn SPXVN... hoặc mã đơn ORD-..."
            value={trackingInput}
            onChange={(e) => setTrackingInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !isTracking) {
                onTrack()
              }
            }}
            className="flex-1 text-xs border border-slate-300 rounded px-2.5 py-1.5 uppercase font-medium"
          />
          <button
            onClick={onTrack}
            disabled={isTracking}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-1.5 rounded text-xs font-medium flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Search className={`w-3.5 h-3.5 ${isTracking ? 'animate-spin' : ''}`} />
            {isTracking ? 'Đang tra...' : 'Tra cứu'}
          </button>
          <a
            href={buildSpxTrackPageUrl(trackingInput)}
            target="_blank"
            rel="noreferrer"
            className="bg-amber-500 hover:bg-amber-600 text-white px-2.5 py-1.5 rounded text-xs font-medium flex items-center gap-1 shrink-0"
            title="Mở trang tra cứu chính thức của SPX Express trong tab mới"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            spx.vn
          </a>
        </div>
      </div>

      {trackingResult && (
        <div className="bg-white rounded-lg border border-slate-200 p-3 shadow-xs space-y-3">
          <div className="flex items-start justify-between border-b pb-2 gap-2">
            <div>
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Mã vận đơn</span>
              <p className="font-bold text-xs text-amber-700">
                {trackingResult.trackingCode || '(Chưa gắn mã vận đơn)'}
              </p>
              <div className="mt-1">{getSourceBadge(trackingResult.source)}</div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${getStatusBadgeClass(trackingResult)}`}>
                {trackingResult.statusText}
              </span>
              {trackingResult.carrierUrl && (
                <a
                  href={trackingResult.carrierUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-slate-400 hover:text-amber-600 p-0.5"
                  title="Mở cổng tra cứu SPX Express trực tiếp"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>

          {trackingResult.message && (
            <div className="bg-slate-50 border border-slate-200 rounded p-2 text-[11px] text-slate-700 flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
              <span>{trackingResult.message}</span>
            </div>
          )}

          {trackingResult.order && (
            <div className="bg-slate-50 border border-slate-200 rounded p-2 text-xs space-y-1">
              <div className="flex items-center justify-between font-semibold text-slate-700">
                <span>Đơn hàng liên kết:</span>
                <span className="text-indigo-600 font-bold">
                  {trackingResult.order.orderCode || `#${trackingResult.order.id}`}
                </span>
              </div>
              <p className="text-slate-600 truncate">
                Khách: <strong>{trackingResult.order.customerName}</strong> (
                {trackingResult.order.customerPhone})
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                {trackingResult.order.customerAddress}
              </p>
              <div className="flex items-center justify-between pt-1 border-t border-slate-200 text-[11px]">
                <span className="text-slate-500">Thu hộ COD / Tổng:</span>
                <span className="font-bold text-emerald-700">
                  {Number(trackingResult.order.total || 0).toLocaleString('vi-VN')} đ
                </span>
              </div>
            </div>
          )}

          {canSyncOrder && (
            <div className="space-y-1">
              <button
                type="button"
                onClick={onSyncStatus}
                disabled={isSyncing}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-medium py-1.5 px-3 rounded flex items-center justify-center gap-1.5 transition-colors cursor-pointer text-xs shadow-2xs"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                {isSyncing ? 'Đang đồng bộ về Web...' : 'Đồng bộ trạng thái về Web Quản Lý'}
              </button>
              {syncMessage && (
                <p className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-2 py-1">
                  {syncMessage}
                </p>
              )}
            </div>
          )}

          <div className="space-y-2 text-xs">
            <span className="font-bold text-slate-700">Hành trình chi tiết:</span>
            <div className="border-l-2 border-amber-300 ml-2 pl-3 space-y-3">
              {trackingResult.checkpoints && trackingResult.checkpoints.length > 0 ? (
                trackingResult.checkpoints.map((cp, idx) => (
                  <div key={idx} className="relative">
                    <div className="absolute -left-[19px] top-1 w-2.5 h-2.5 rounded-full bg-amber-500 border-2 border-white" />
                    <span className="text-[10px] font-semibold text-slate-400">{cp.time}</span>
                    <p className="text-slate-700 text-xs">{cp.desc}</p>
                    {cp.location && (
                      <span className="text-[10px] text-slate-400 block">
                        Địa điểm: {cp.location}
                      </span>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-slate-400 text-xs">Chưa có mốc hành trình.</p>
              )}
            </div>
          </div>

          {trackingResult.trackingCode && (
            <a
              href={`https://spx.vn/track?tracking_number=${encodeURIComponent(trackingResult.trackingCode)}`}
              target="_blank"
              rel="noreferrer"
              className="w-full bg-amber-500 hover:bg-amber-600 text-white font-medium py-1.5 px-3 rounded flex items-center justify-center gap-1.5 transition-colors cursor-pointer text-xs shadow-xs"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Xem trực tiếp trên spx.vn
            </a>
          )}
        </div>
      )}
    </div>
  )
}
