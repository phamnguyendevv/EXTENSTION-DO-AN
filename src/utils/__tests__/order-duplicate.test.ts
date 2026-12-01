import { describe, expect, it } from 'vitest'
import { unwrapCheckDuplicateResponse, unwrapCreateOrderResponse } from '../api-unwrap'
import {
  buildOrderIdempotencyKey,
  extractOrderHintsFromChat,
  normalizePhoneKey,
} from '../order-duplicate'

describe('order-duplicate helpers', () => {
  it('chuẩn hóa đúng SĐT Việt Nam về đầu 0', () => {
    expect(normalizePhoneKey('+84 987 654 321')).toBe('0987654321')
    expect(normalizePhoneKey('84901234567')).toBe('0901234567')
    expect(normalizePhoneKey('090-123.4567')).toBe('0901234567')
  })

  it('bắt được mã đơn ORD và mã vận đơn SPX trong tin nhắn người bán', () => {
    const hints = extractOrderHintsFromChat(
      '[Khách hàng]: Cho mình đặt 1 cuốn Đắc Nhân Tâm\n' +
        '[Người bán]: Dạ shop đã lên đơn thành công!\n• Mã đơn: ORD-2025012\n• Mã vận đơn SPX: SPXVN03987654321',
    )
    expect(hints.orderCodes).toEqual(['ORD-2025012'])
    expect(hints.trackingCodes).toEqual(['SPXVN03987654321'])
  })

  it('tạo idempotencyKey ổn định khi cùng nội dung đơn hàng', () => {
    const k1 = buildOrderIdempotencyKey('s1', '+84 987654321', [{ title: 'Sách A', quantity: 2 }], 150000)
    const k2 = buildOrderIdempotencyKey('s1', '0987654321', [{ title: 'sách a', quantity: 2 }], 150000)
    const k3 = buildOrderIdempotencyKey('s2', '0987654321', [{ title: 'Sách A', quantity: 2 }], 150000)
    expect(k1).toBe(k2)
    expect(k1).not.toBe(k3)
  })
})

describe('duplicate response unwrap', () => {
  it('unwrap đúng response 409 DuplicateOrderException khi tạo đơn', () => {
    const res = unwrapCreateOrderResponse(
      {
        statusCode: 409,
        error: {
          type: 'DuplicateOrderException',
          message: 'Trùng SĐT và sản phẩm với đơn ORD-2025012',
          duplicateOrder: {
            id: 12,
            orderCode: 'ORD-2025012',
            matchType: 'EXACT',
          },
        },
      },
      409,
    )
    expect(res.isDuplicateConflict).toBe(true)
    expect(res.duplicateOrder?.orderCode).toBe('ORD-2025012')
  })

  it('unwrap đúng payload check-duplicate qua ResponseInterceptor', () => {
    const res = unwrapCheckDuplicateResponse({
      data: {
        success: true,
        data: {
          hasDuplicate: true,
          matchLevel: 'EXACT',
          matchedOrders: [{ id: 1, orderCode: 'ORD-2025001', matchType: 'EXACT' }],
        },
      },
    })
    expect(res?.hasDuplicate).toBe(true)
    expect(res?.matchLevel).toBe('EXACT')
    expect(res?.matchedOrders[0].orderCode).toBe('ORD-2025001')
  })
})
