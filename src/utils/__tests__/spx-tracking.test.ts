import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildSpxTrackPageUrl, parseSpxPublicTrackingResponse } from '../spx-tracking'
import { postUpdateTrackingToBackend } from '../spx-tracking-sync'

describe('spx-tracking helpers', () => {
  it('tạo đúng URL tra cứu trực tiếp trên spx.vn', () => {
    expect(buildSpxTrackPageUrl('spxvn0312345678')).toBe(
      'https://spx.vn/track?tracking_number=SPXVN0312345678',
    )
    expect(buildSpxTrackPageUrl('')).toBe('https://spx.vn/track')
  })

  it('parse đúng dữ liệu SPX API và sắp xếp checkpoint mới nhất lên đầu', () => {
    const parsed = parseSpxPublicTrackingResponse(
      {
        retcode: 0,
        data: {
          tracking_list: [
            {
              status: '1',
              timestamp: 1732800000,
              message: 'Đơn hàng đã được tạo',
            },
            {
              status: '5',
              timestamp: 1732900000,
              message: 'Giao hàng thành công',
              location: 'Quận 1, TP.HCM',
            },
          ],
        },
      },
      'spxvn0312345678',
    )

    expect(parsed).not.toBeNull()
    expect(parsed?.source).toBe('SPX_DIRECT')
    expect(parsed?.trackingCode).toBe('SPXVN0312345678')
    expect(parsed?.isDelivered).toBe(true)
    expect(parsed?.status).toBe('5')
    expect(parsed?.checkpoints[0].desc).toBe('Giao hàng thành công')
    expect(parsed?.checkpoints[0].location).toBe('Quận 1, TP.HCM')
  })

  it('trả null khi SPX không có dữ liệu hoặc retcode lỗi', () => {
    expect(parseSpxPublicTrackingResponse({ retcode: 1, data: null }, 'SPXVN1')).toBeNull()
    expect(
      parseSpxPublicTrackingResponse({ retcode: 0, data: { tracking_list: [] } }, 'SPXVN1'),
    ).toBeNull()
  })
})

describe('postUpdateTrackingToBackend', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('trả về synced: true và chuẩn hóa chữ hoa khi gọi update-tracking thành công', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({ data: { success: true, orderCode: 'ORD-2025036', trackingCode: 'SPXVN0312345678' } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    const res = await postUpdateTrackingToBackend({
      orderCode: 'ord-2025036',
      trackingCode: 'spxvn0312345678',
      baseUrl: 'http://localhost:3000',
    })

    expect(res).toEqual({
      synced: true,
      orderCode: 'ORD-2025036',
      trackingCode: 'SPXVN0312345678',
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:3000/api/assistant/update-tracking')
  })

  it('trả về synced: false nếu thiếu mã đơn hàng', async () => {
    const res = await postUpdateTrackingToBackend({
      orderCode: '',
      trackingCode: 'SPXVN0312345678',
      baseUrl: 'http://localhost:3000',
    })
    expect(res.synced).toBe(false)
    expect(res.error).toBeTruthy()
  })
})
