import {
  normalizeVnText,
  resolveOrderDimensions,
  resolveWeightKgAndQty,
  type SpxOrderData,
} from '../../utils/spx-address'
import {
  dispatchMouseClick,
  isElementVisible,
  isInsideSection2,
  safelyClick,
  setAntDesignNumber,
  simulateTyping,
  sleep,
} from './dom-helpers'

// Helper tìm thẻ card chứa Section 4 (TUYỆT ĐỐI KHÔNG BAO GỒM SECTION 2 HAY THẺ FORM TOÀN TRANG)
export function findSection4Card(): HTMLElement {
  const headings = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6, div, span, p')).filter((el) => {
    if (el.children.length > 2) return false
    const t = (el.textContent || '').trim().toLowerCase()
    return t.includes('thông tin bưu gửi') || t.includes('thong tin buu gui')
  }) as HTMLElement[]

  for (const h of headings) {
    if (!isElementVisible(h)) continue
    const card = h.closest('.ant-card, [class*="card"]') as HTMLElement | null
    if (card && card !== document.body && card.tagName !== 'FORM') {
      if (card.querySelectorAll('input').length >= 1 && !isInsideSection2(card)) {
        return card
      }
    }

    let cur: HTMLElement | null = h.parentElement
    while (cur && cur !== document.body && cur.tagName !== 'FORM') {
      const inps = cur.querySelectorAll('input')
      const text = (cur.textContent || '').toLowerCase()
      if (inps.length >= 1 && !text.includes('2. địa chỉ người nhận') && !text.includes('1. địa chỉ người gửi')) {
        return cur
      }
      cur = cur.parentElement
    }
  }

  const allCheckboxLabels = Array.from(document.querySelectorAll('label, span, div')).filter((el) => {
    return el.children.length === 0 && (el.textContent || '').trim().toLowerCase().includes('lưu vào danh sách sản phẩm')
  })

  for (const lbl of allCheckboxLabels) {
    const card = lbl.closest('.ant-card, [class*="card"], div')
    if (card && card !== document.body && card.tagName !== 'FORM' && !isInsideSection2(card as HTMLElement)) {
      return card as HTMLElement
    }
  }

  const priceLabels = Array.from(document.querySelectorAll('label, span, div')).filter((el) => {
    const t = (el.textContent || '').trim().toLowerCase()
    return (
      (t === 'giá sản phẩm' || t === '* giá trị bưu gửi' || t === 'giá trị bưu gửi') &&
      !isInsideSection2(el as HTMLElement)
    )
  })
  for (const lbl of priceLabels) {
    const card = lbl.closest('.ant-card, [class*="card"], div')
    if (card && card !== document.body && card.tagName !== 'FORM' && !isInsideSection2(card as HTMLElement)) {
      return card as HTMLElement
    }
  }

  return document.body
}

function findAddProductButton(sec4Card: HTMLElement): HTMLElement | null {
  const candidates = Array.from(
    sec4Card.querySelectorAll('button, a, span, div'),
  ).filter((el) => {
    if (!isElementVisible(el)) return false
    const t = (el.textContent || '').trim().toLowerCase().replace(/\s+/g, ' ')
    if (!t || t.length > 40) return false
    if (t.includes('lưu vào danh sách') || t === 'danh sách sản phẩm') return false
    return (
      t.includes('thêm sản phẩm mới') ||
      t === 'thêm sản phẩm' ||
      t === '+ thêm sản phẩm' ||
      t === 'add new product'
    )
  }) as HTMLElement[]

  if (candidates.length === 0) return null

  candidates.sort((a, b) => {
    const aBtn = a.tagName === 'BUTTON' || a.closest('button') ? 1 : 0
    const bBtn = b.tagName === 'BUTTON' || b.closest('button') ? 1 : 0
    if (aBtn !== bBtn) return bBtn - aBtn
    return a.children.length - b.children.length
  })

  return (candidates[0].closest('button, a, [role="button"]') as HTMLElement) || candidates[0]
}

function findAddProductModal(): HTMLElement | null {
  const modals = Array.from(
    document.querySelectorAll(
      '.ant-modal:not(.ant-modal-hidden), .ant-drawer-open .ant-drawer-content, [role="dialog"]',
    ),
  ).filter((el) => isElementVisible(el)) as HTMLElement[]

  for (const modal of modals) {
    const t = (modal.textContent || '').toLowerCase()
    if (t.includes('tên sản phẩm') || t.includes('thêm sản phẩm') || t.includes('giá sản phẩm')) {
      return modal
    }
  }
  return null
}

function isDimensionInput(inp: HTMLInputElement): boolean {
  const ph = (inp.getAttribute('placeholder') || '').toLowerCase()
  if (
    ph.includes('chiều dài') ||
    ph.includes('chiều rộng') ||
    ph.includes('chiều cao') ||
    ph.includes('dài') ||
    ph.includes('rộng') ||
    ph.includes('cao')
  ) {
    return true
  }

  let cur: HTMLElement | null = inp.parentElement
  let depth = 0
  while (cur && depth < 5) {
    const t = (cur.textContent || '').toLowerCase()
    if (
      t.includes('kích thước đơn hàng') ||
      t.includes('chiều dài') ||
      t.includes('chiều rộng') ||
      t.includes('chiều cao')
    ) {
      // Đảm bảo không phải đang quét quá rộng ra cả Section 4 card
      if (!t.includes('thông tin bưu gửi') && !t.includes('tổng khối lượng')) {
        return true
      }
    }
    if (cur.classList.contains('ant-form-item') || cur.classList.contains('ant-row')) {
      break
    }
    cur = cur.parentElement
    depth++
  }

  return false
}

function findProductNameSelect(container: HTMLElement): HTMLElement | null {
  const labels = Array.from(container.querySelectorAll('label, div, span, p')).filter((el) => {
    if (el.children.length > 2 || isInsideSection2(el)) return false
    const t = (el.textContent || '').trim().toLowerCase()
    return t === '* tên sản phẩm' || t === 'tên sản phẩm'
  }) as HTMLElement[]

  for (const lbl of labels) {
    let p: HTMLElement | null = lbl.closest('.ant-form-item, .form-item') || lbl.parentElement
    let depth = 0
    while (p && depth < 5) {
      const select = p.querySelector('.ant-select, [class*="select"]') as HTMLElement | null
      if (select && isElementVisible(select) && !isInsideSection2(select)) return select
      if (p === container) break
      p = p.parentElement
      depth++
    }
  }

  return null
}

function findProductNameInput(container: HTMLElement): HTMLInputElement | null {
  const labels = Array.from(container.querySelectorAll('label, div, span, p')).filter((el) => {
    if (el.children.length > 2 || isInsideSection2(el)) return false
    const t = (el.textContent || '').trim().toLowerCase()
    return t === '* tên sản phẩm' || t === 'tên sản phẩm'
  }) as HTMLElement[]

  for (const lbl of labels) {
    let p: HTMLElement | null = lbl.closest('.ant-form-item, .form-item') || lbl.parentElement
    let depth = 0
    while (p && depth < 5) {
      const inp = p.querySelector(
        'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"])',
      ) as HTMLInputElement
      if (inp && isElementVisible(inp) && !isInsideSection2(inp) && !isDimensionInput(inp)) {
        return inp
      }
      if (p === container) break
      p = p.parentElement
      depth++
    }
  }

  const inps = Array.from(
    container.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"])'),
  ).filter((inp) => isElementVisible(inp) && !isInsideSection2(inp)) as HTMLInputElement[]

  for (const inp of inps) {
    const ph = (inp.getAttribute('placeholder') || '').toLowerCase()
    if (ph.includes('sản phẩm') || ph.includes('tạo thêm') || ph.includes('chọn hoặc')) {
      return inp
    }
  }

  return null
}

async function clickProductSuggestion(prodInput: HTMLElement, typedText: string): Promise<boolean> {
  const inputRect = prodInput.getBoundingClientRect()
  const cleanTyped = normalizeVnText(typedText)
  console.log('[Bookstore AI] Đang tìm và click ô gợi ý sản phẩm cho:', typedText)

  const startTime = Date.now()
  while (Date.now() - startTime < 3500) {
    const dropOptions = Array.from(
      document.querySelectorAll(
        '.ant-select-dropdown:not(.ant-select-dropdown-hidden) [role="option"], .ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option, .ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item, [class*="suggestion"] li, [class*="dropdown"] li, [class*="product"] li',
      ),
    ).filter((el) => isElementVisible(el) && !isInsideSection2(el as HTMLElement)) as HTMLElement[]

    if (dropOptions.length > 0) {
      const matched = dropOptions.filter((el) => {
        const t = normalizeVnText(el.textContent || '')
        return t.includes(cleanTyped) || cleanTyped.includes(t) || (cleanTyped.length > 5 && t.includes(cleanTyped.slice(0, 8)))
      })
      const targetEl = matched.length > 0 ? matched[0] : dropOptions[0]
      console.log('[Bookstore AI] Đã tìm thấy option trong dropdown danh sách:', targetEl, targetEl.textContent?.trim())
      targetEl.scrollIntoView({ block: 'nearest' })
      await sleep(50)
      dispatchMouseClick(targetEl)
      try { targetEl.click() } catch { }
      await sleep(350)
      return true
    }

    const candidates = Array.from(document.querySelectorAll('*')).filter((el) => {
      if (!isElementVisible(el)) return false
      if (el === prodInput || el.contains(prodInput) || prodInput.contains(el) || isInsideSection2(el as HTMLElement)) {
        return false
      }

      const r = el.getBoundingClientRect()
      const isBelow = r.top >= inputRect.bottom - 10 && r.top <= inputRect.bottom + 250
      const isOverlapX = Math.max(r.left, inputRect.left) < Math.min(r.right, inputRect.right) + 20
      if (!isBelow || !isOverlapX) return false

      const text = (el.textContent || '').trim()
      if (!text || text.length < 2) return false

      return r.height >= 20 && r.height <= 85
    }) as HTMLElement[]

    if (candidates.length > 0) {
      const matched = candidates.filter((el) => {
        const t = normalizeVnText(el.textContent || '')
        return t.includes(cleanTyped) || cleanTyped.includes(t) || (cleanTyped.length > 5 && t.includes(cleanTyped.slice(0, 8)))
      })

      const targetEl = matched.length > 0 ? matched[matched.length - 1] : candidates[0]
      console.log('[Bookstore AI] ĐÃ TÌM THẤY VÀ CLICK Ô GỢI Ý SẢN PHẨM:', targetEl, targetEl.textContent?.trim())

      targetEl.scrollIntoView({ block: 'nearest' })
      await sleep(100)
      dispatchMouseClick(targetEl)
      try { targetEl.click() } catch { }
      const firstChild = targetEl.firstElementChild as HTMLElement | null
      if (firstChild) {
        dispatchMouseClick(firstChild)
        try { firstChild.click() } catch { }
      }
      await sleep(400)
      return true
    }

    await sleep(150)
  }

  console.warn('[Bookstore AI] Không thấy ô gợi ý sau 3.5s, dispatch Enter fallback...')
  const enterKey = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }
  prodInput.dispatchEvent(new KeyboardEvent('keydown', enterKey))
  prodInput.dispatchEvent(new KeyboardEvent('keypress', enterKey))
  prodInput.dispatchEvent(new KeyboardEvent('keyup', enterKey))
  return false
}

type Section4FieldKind = 'money' | 'weight' | 'qty'

function getInputContextText(inp: HTMLInputElement): string {
  const texts: string[] = []
  let cur: HTMLElement | null = inp.parentElement
  let depth = 0
  while (cur && depth < 5) {
    // Chỉ đọc wrapper riêng của đúng ô input này, không leo sang vùng chứa nhiều input khác
    if (cur.querySelectorAll('input').length > 1) break
    texts.push((cur.textContent || '').trim().toLowerCase())
    cur = cur.parentElement
    depth++
  }
  return texts.join(' ')
}

function isCompatibleInputKind(inp: HTMLInputElement, kind?: Section4FieldKind): boolean {
  if (!kind) return true
  const ctx = getInputContextText(inp)
  const hasMoneyUnit = ctx.includes('₫') || /\bvnd\b/.test(ctx)
  const hasWeightUnit = /\bkg\b/.test(ctx)

  if (kind === 'money') {
    if (hasMoneyUnit) return true
    return !hasWeightUnit
  }
  if (kind === 'weight') {
    if (hasWeightUnit) return true
    return !hasMoneyUnit
  }
  if (kind === 'qty') {
    return !hasMoneyUnit && !hasWeightUnit
  }
  return true
}

function getCandidateSection4Inputs(
  container: HTMLElement,
  kind?: Section4FieldKind,
): HTMLInputElement[] {
  return Array.from(
    container.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"])'),
  ).filter((el) => {
    if (!isElementVisible(el)) return false
    const inp = el as HTMLInputElement
    if (isInsideSection2(inp) || isDimensionInput(inp)) return false
    if (inp.closest('.ant-select, [class*="select"]')) return false
    const ph = (inp.getAttribute('placeholder') || '').toLowerCase()
    if (ph.includes('sản phẩm') || ph.includes('tạo thêm') || ph.includes('chọn hoặc')) return false
    return isCompatibleInputKind(inp, kind)
  }) as HTMLInputElement[]
}

function findInputByLabel(
  container: HTMLElement,
  labelText: string,
  excludeText?: string,
  kind?: Section4FieldKind,
): HTMLInputElement | null {
  const normTarget = normalizeVnText(labelText)
  const allLabels = Array.from(container.querySelectorAll('label, div, span, p')).filter((el) => {
    if (el.children.length > 2 || !isElementVisible(el)) return false
    const t = normalizeVnText(el.textContent || '')
    if (!t || t.length > 45) return false
    if (excludeText && t.includes(normalizeVnText(excludeText))) return false
    return t === normTarget || t.startsWith(normTarget) || t.includes(normTarget)
  }) as HTMLElement[]

  // Ưu tiên khớp chính xác theo thứ tự DOM sâu nhất (label trực tiếp)
  allLabels.sort((a, b) => {
    const aExact = normalizeVnText(a.textContent || '') === normTarget ? 1 : 0
    const bExact = normalizeVnText(b.textContent || '') === normTarget ? 1 : 0
    if (aExact !== bExact) return bExact - aExact
    return a.children.length - b.children.length
  })

  const candidateInputs = getCandidateSection4Inputs(container, kind)

  for (const lbl of allLabels) {
    // 1. Khớp hình học trực tiếp theo vị trí dưới label (chỉ dùng cho label gọn, không phải row rộng)
    const lblRect = lbl.getBoundingClientRect()
    if (lblRect.width > 0 && lblRect.width <= 180) {
      let bestBelow: { inp: HTMLInputElement; score: number } | null = null

      for (const inp of candidateInputs) {
        const r = inp.getBoundingClientRect()
        const dyBelow = r.top - lblRect.bottom
        const horizOverlap = r.left <= lblRect.right + 12 && r.right >= lblRect.left - 12
        if (dyBelow >= -6 && dyBelow <= 65 && horizOverlap) {
          const score = Math.abs(r.left - lblRect.left) + Math.max(0, dyBelow) * 2
          if (!bestBelow || score < bestBelow.score) {
            bestBelow = { inp, score }
          }
        }
      }
      if (bestBelow) return bestBelow.inp
    }

    // 2. Fallback qua form-item / parent gần nhất
    const formItem = lbl.closest('.ant-form-item, .form-item, [class*="form-item"]') as HTMLElement | null
    if (formItem && container.contains(formItem)) {
      const inps = Array.from(
        formItem.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"])'),
      ).filter((el) => candidateInputs.includes(el as HTMLInputElement)) as HTMLInputElement[]
      if (inps.length === 1) return inps[0]
    }

    let p: HTMLElement | null = lbl.parentElement
    let depth = 0
    while (p && p !== container && depth < 4) {
      if (p.classList.contains('ant-row') || p.classList.contains('row')) {
        break
      }

      const inps = Array.from(
        p.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"])'),
      ).filter((el) => candidateInputs.includes(el as HTMLInputElement)) as HTMLInputElement[]
      if (inps.length === 1) return inps[0]
      p = p.parentElement
      depth++
    }

    const sibling = lbl.nextElementSibling as HTMLElement | null
    if (sibling) {
      const inp = sibling.querySelector(
        'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"])',
      ) as HTMLInputElement | null
      if (inp && candidateInputs.includes(inp)) return inp
    }
  }

  return null
}

export function findSection4Inputs(container: HTMLElement) {
  let priceInp =
    findInputByLabel(container, 'giá sản phẩm', 'giá trị', 'money') ||
    findInputByLabel(container, 'đơn giá', 'giá trị', 'money')
  let weightInp = findInputByLabel(container, 'khối lượng', 'tổng', 'weight')
  let qtyInp = findInputByLabel(container, 'số lượng', 'tổng', 'qty')
  const goodsValInp = findInputByLabel(container, 'giá trị bưu gửi', undefined, 'money')
  const totalWeightInp = findInputByLabel(container, 'tổng khối lượng', undefined, 'weight')

  if (!priceInp) {
    const moneyCandidates = getCandidateSection4Inputs(container, 'money').filter((inp) => {
      if (inp === goodsValInp || inp === totalWeightInp || inp === weightInp || inp === qtyInp) return false
      const ctx = getInputContextText(inp)
      const ph = (inp.getAttribute('placeholder') || '').toLowerCase()
      return ctx.includes('₫') || ph.includes('đầu vào')
    })
    if (moneyCandidates.length > 0) {
      priceInp = moneyCandidates[0]
    }
  }

  if (!weightInp) {
    const weightCandidates = getCandidateSection4Inputs(container, 'weight').filter((inp) => {
      if (inp === goodsValInp || inp === totalWeightInp || inp === priceInp || inp === qtyInp) return false
      const ctx = getInputContextText(inp)
      return /\bkg\b/.test(ctx)
    })
    if (weightCandidates.length > 0) {
      weightInp = weightCandidates[0]
    }
  }

  // Chống trùng chéo giữa các ô
  const reservedSummary = new Set(
    [goodsValInp, totalWeightInp].filter((i): i is HTMLInputElement => Boolean(i)),
  )
  if (priceInp && reservedSummary.has(priceInp)) priceInp = null
  if (weightInp && reservedSummary.has(weightInp)) weightInp = null
  if (qtyInp && reservedSummary.has(qtyInp)) qtyInp = null
  if (priceInp && weightInp && priceInp === weightInp) {
    const ctx = getInputContextText(priceInp)
    if (/\bkg\b/.test(ctx) && !ctx.includes('₫')) {
      priceInp = null
    } else {
      weightInp = null
    }
  }
  if (qtyInp && (qtyInp === priceInp || qtyInp === weightInp)) qtyInp = null

  console.log('[Bookstore AI] Kết quả định vị Mục 4 theo nhãn + đơn vị:', {
    priceInp,
    weightInp,
    qtyInp,
    goodsValInp,
    totalWeightInp,
  })

  return { priceInp, weightInp, qtyInp, goodsValInp, totalWeightInp }
}

/** Locate the Length / Width / Height inputs in SPX Section 4 ("Kích thước đơn hàng"). */
export function findOrderDimensionInputs(container: HTMLElement): {
  lengthInp: HTMLInputElement | null
  widthInp: HTMLInputElement | null
  heightInp: HTMLInputElement | null
} {
  let scope: HTMLElement = container
  const dimLabel = Array.from(container.querySelectorAll('label, div, span, p')).find((el) => {
    if (el.children.length > 2 || !isElementVisible(el)) return false
    const t = normalizeVnText(el.textContent || '')
    return t === 'kich thuoc don hang' || t.startsWith('kich thuoc don hang')
  })
  const formItem = dimLabel?.closest('.ant-form-item, .ant-row, [class*="form-item"]') as HTMLElement | null
  if (formItem && container.contains(formItem) && formItem.querySelectorAll('input').length >= 2) {
    scope = formItem
  }

  const allDimInputs = Array.from(
    scope.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"])'),
  ).filter((el) => {
    if (!isElementVisible(el)) return false
    const inp = el as HTMLInputElement
    if (isInsideSection2(inp)) return false
    return scope !== container || isDimensionInput(inp)
  }) as HTMLInputElement[]

  allDimInputs.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)

  let lengthInp: HTMLInputElement | null = null
  let widthInp: HTMLInputElement | null = null
  let heightInp: HTMLInputElement | null = null

  for (const inp of allDimInputs) {
    const ph = normalizeVnText(inp.getAttribute('placeholder') || '')
    if (!lengthInp && (ph.includes('chieu dai') || ph === 'dai')) {
      lengthInp = inp
    } else if (!widthInp && (ph.includes('chieu rong') || ph === 'rong')) {
      widthInp = inp
    } else if (!heightInp && (ph.includes('chieu cao') || ph === 'cao')) {
      heightInp = inp
    }
  }

  if (allDimInputs.length >= 3) {
    if (!lengthInp) lengthInp = allDimInputs[0]
    if (!widthInp) widthInp = allDimInputs[1]
    if (!heightInp) heightInp = allDimInputs[2]
  } else if (allDimInputs.length === 2) {
    if (!widthInp) widthInp = allDimInputs[0]
    if (!heightInp) heightInp = allDimInputs[1]
  }

  return { lengthInp, widthInp, heightInp }
}

async function confirmAddProductModalIfOpen(modal: HTMLElement) {
  const btns = Array.from(modal.querySelectorAll('button')).filter(
    (b) => isElementVisible(b) && !b.disabled,
  ) as HTMLButtonElement[]

  const confirmBtn = btns.find((b) => {
    const t = (b.textContent || '').trim().toLowerCase()
    return (
      (b.className.includes('ant-btn-primary') ||
        t === 'xác nhận' ||
        t === 'lưu' ||
        t === 'thêm' ||
        t === 'hoàn tất' ||
        t === 'ok') &&
      !t.includes('hủy') &&
      !t.includes('đóng')
    )
  })

  if (confirmBtn) {
    console.log('[Bookstore AI] Đang bấm xác nhận modal Thêm sản phẩm mới:', confirmBtn.textContent?.trim())
    dispatchMouseClick(confirmBtn)
    safelyClick(confirmBtn)
    await sleep(450)
  }
}

async function fillProductNameInContainer(container: HTMLElement, targetTitle: string) {
  const prodSelect = findProductNameSelect(container)
  if (prodSelect) {
    prodSelect.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    prodSelect.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
    await sleep(80)

    const clearBtn = prodSelect.querySelector('.ant-select-clear') as HTMLElement | null
    if (clearBtn && isElementVisible(clearBtn)) {
      dispatchMouseClick(clearBtn)
      await sleep(150)
    }

    const selector = (prodSelect.querySelector('.ant-select-selector') || prodSelect) as HTMLElement
    dispatchMouseClick(selector)
    await sleep(150)
  }

  let prodInput = prodSelect?.querySelector('input') || findProductNameInput(container)
  if (!prodInput && prodSelect) {
    dispatchMouseClick(prodSelect)
    await sleep(150)
    prodInput = prodSelect.querySelector('input') as HTMLInputElement | null
  }

  if (prodInput && targetTitle) {
    console.log('[Bookstore AI] Nhập Tên sản phẩm ĐỘNG vào ô:', targetTitle, prodInput)
    try { prodInput.focus() } catch { }
    safelyClick(prodInput)
    await sleep(100)

    try {
      const tracker = (prodInput as any)._valueTracker
      if (tracker) tracker.setValue('')
    } catch { }

    try {
      prodInput.select()
      document.execCommand('selectAll', false, undefined)
      document.execCommand('delete', false, undefined)
    } catch { }

    simulateTyping(prodInput, targetTitle)

    const proto = window.HTMLInputElement.prototype
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
    if (setter) setter.call(prodInput, targetTitle)
    else prodInput.value = targetTitle

    prodInput.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
    try {
      prodInput.dispatchEvent(
        new InputEvent('input', { bubbles: true, composed: true, data: targetTitle, inputType: 'insertText' }),
      )
    } catch { }
    prodInput.dispatchEvent(new Event('change', { bubbles: true }))

    await sleep(350)
    await clickProductSuggestion(prodInput, targetTitle)
    await sleep(350)
  }
}

export async function fillSection4Goods(orderData: SpxOrderData) {
  try {
    let sec4Card = findSection4Card()
    console.log('[Bookstore AI] Đã định vị Section 4 Card:', sec4Card)

    const { weightKg: targetWeightKg, quantity: targetQty } = resolveWeightKgAndQty(orderData)

    let targetTitle = (orderData.productName || '').trim()
    if (!targetTitle && orderData.items && orderData.items.length > 0) {
      targetTitle = orderData.items
        .map((it) => `${it.title}${it.quantity > 1 ? ` (x${it.quantity})` : ''}`)
        .join(' + ')
    }
    if (!targetTitle) targetTitle = 'Sách theo yêu cầu'

    let finalCod = Number(orderData.codAmount || 0)
    if (finalCod > 0 && finalCod < 1000) {
      finalCod *= 1000
    }

    let unitPrice = finalCod > 0 ? finalCod : Number(orderData.productPrice || orderData.items?.[0]?.price || 0)
    if (unitPrice > 0 && unitPrice < 1000) {
      unitPrice *= 1000
    }
    if ((!finalCod || finalCod <= 0) && unitPrice > 0) {
      finalCod = unitPrice
    }
    if (unitPrice <= 0 && finalCod > 0) {
      unitPrice = finalCod
    }

    // Nếu Mục 4 chưa có dòng sản phẩm nào (đang hiện "Không có dữ liệu" + nút "+ Thêm sản phẩm mới"), bấm nút thêm trước!
    let productContainer: HTMLElement = sec4Card
    let modalContainer: HTMLElement | null = null
    const existingProdInput = findProductNameInput(sec4Card) || findProductNameSelect(sec4Card)
    const existingPriceInput = findInputByLabel(sec4Card, 'giá sản phẩm', 'giá trị', 'money')

    if (!existingProdInput && !existingPriceInput) {
      const addProductBtn = findAddProductButton(sec4Card)
      if (addProductBtn) {
        console.log('[Bookstore AI] Mục 4 chưa có sản phẩm, đang bấm nút "+ Thêm sản phẩm mới"...', addProductBtn)
        dispatchMouseClick(addProductBtn)
        safelyClick(addProductBtn)

        const waitAddStart = Date.now()
        while (Date.now() - waitAddStart < 2500) {
          await sleep(180)
          const modal = findAddProductModal()
          if (modal) {
            modalContainer = modal
            productContainer = modal
            break
          }
          sec4Card = findSection4Card()
          if (
            findProductNameInput(sec4Card) ||
            findProductNameSelect(sec4Card) ||
            findInputByLabel(sec4Card, 'giá sản phẩm', 'giá trị', 'money')
          ) {
            productContainer = sec4Card
            break
          }
        }
      }
    }

    console.log('[Bookstore AI] Bắt đầu điền Mục 4 Thông tin bưu gửi:', {
      targetTitle,
      targetQty,
      unitPrice,
      finalCod,
      targetWeightKg,
      isModal: Boolean(modalContainer),
    })

    await fillProductNameInContainer(productContainer, targetTitle)

    let prodInputs = findSection4Inputs(productContainer)
    const waitInputsStart = Date.now()
    while (
      (!prodInputs.priceInp || !prodInputs.weightInp) &&
      Date.now() - waitInputsStart < 2000
    ) {
      await sleep(200)
      if (!modalContainer) {
        productContainer = findSection4Card()
      }
      prodInputs = findSection4Inputs(productContainer)
    }

    if (prodInputs.priceInp && unitPrice > 0) {
      console.log('[Bookstore AI] Điền Giá sản phẩm (= COD):', unitPrice, prodInputs.priceInp)
      setAntDesignNumber(prodInputs.priceInp, unitPrice)
      await sleep(120)
    }

    if (prodInputs.weightInp) {
      console.log('[Bookstore AI] Điền Khối lượng sản phẩm (kg):', targetWeightKg, prodInputs.weightInp)
      setAntDesignNumber(prodInputs.weightInp, targetWeightKg)
      await sleep(120)
    }

    if (prodInputs.qtyInp) {
      console.log('[Bookstore AI] Điền Số lượng sản phẩm:', targetQty, prodInputs.qtyInp)
      setAntDesignNumber(prodInputs.qtyInp, targetQty)
      await sleep(120)
    }

    if (modalContainer) {
      await confirmAddProductModalIfOpen(modalContainer)
      await sleep(350)
    }

    // Luôn cập nhật Giá trị bưu gửi & Tổng khối lượng ở Section 4 Card chính
    const freshCard = findSection4Card()
    const summaryInputs = findSection4Inputs(freshCard)

    if (summaryInputs.goodsValInp && finalCod > 0) {
      console.log('[Bookstore AI] Điền Giá trị bưu gửi (= COD):', finalCod, summaryInputs.goodsValInp)
      setAntDesignNumber(summaryInputs.goodsValInp, finalCod)
      await sleep(120)
    }

    if (summaryInputs.totalWeightInp) {
      console.log('[Bookstore AI] Điền Tổng khối lượng (kg):', targetWeightKg, summaryInputs.totalWeightInp)
      setAntDesignNumber(summaryInputs.totalWeightInp, targetWeightKg)
      await sleep(120)
    }

    // Điền Kích thước đơn hàng (Rộng mặc định 50cm, Cao mặc định 5cm)
    const { lengthCm, widthCm, heightCm } = resolveOrderDimensions(orderData)
    const dimInputs = findOrderDimensionInputs(freshCard)
    if (dimInputs.lengthInp && lengthCm) {
      console.log('[Bookstore AI] Điền Chiều dài (cm):', lengthCm, dimInputs.lengthInp)
      setAntDesignNumber(dimInputs.lengthInp, lengthCm)
      await sleep(100)
    }
    if (dimInputs.widthInp) {
      console.log('[Bookstore AI] Điền Chiều rộng (cm):', widthCm, dimInputs.widthInp)
      setAntDesignNumber(dimInputs.widthInp, widthCm)
      await sleep(100)
    }
    if (dimInputs.heightInp) {
      console.log('[Bookstore AI] Điền Chiều cao (cm):', heightCm, dimInputs.heightInp)
      setAntDesignNumber(dimInputs.heightInp, heightCm)
      await sleep(100)
    }
  } catch (err) {
    console.error('[Bookstore AI] Lỗi khi điền Mục 4 Thông tin bưu gửi:', err)
  }
}
