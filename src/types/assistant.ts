export interface ChatMessage {
  sender: 'customer' | 'seller' | 'system'
  text: string
}

export interface SpxRecommendation {
  mode: 'OLD_3_LEVEL' | 'NEW_2_LEVEL'
  modeText: string
  levels: string[]
  reason: string
}

export interface AddressVerificationResult {
  address: string
  isValid: boolean
  isExisting: boolean
  province: string
  district: string
  ward: string
  suggestedWard?: string
  detailAddress: string
  addressType: 'OLD_3_LEVEL' | 'NEW_2_LEVEL'
  streetInfo?: string
  administrativeHistory?: string
  spxRecommendation: SpxRecommendation
  overviewAi: string
  bulletPoints: string[]
}

export interface AnalyzedData {
  intent: string
  intentConfidence: number
  summary: string
  customer: {
    customerName?: string
    phone?: string
    province?: string
    district?: string
    ward?: string
    detailAddress?: string
    rawAddress?: string
    addressType?: 'OLD_3_LEVEL' | 'NEW_2_LEVEL'
    spxFormat?: unknown
    verification?: AddressVerificationResult
  }
  items: Array<{
    bookId: string | null
    bookTitle: string
    quantity: number
    price?: number
    action?: string
    originalText?: string
  }>
  missingFields: string[]
  isReadyToCreateOrder: boolean
  suggestedReply: string
  shippingFee?: number
  totalCod?: number
}

export interface OrderDraft {
  customerName: string
  phone: string
  address: string
  province: string
  district: string
  ward: string
  detailAddress: string
  codAmount: number
  weightGram: number
  widthCm: number
  heightCm: number
  lengthCm?: number
  notes: string
  addressType: 'OLD_3_LEVEL' | 'NEW_2_LEVEL'
}

export interface SpxAddressAlert {
  time: number
  inputText: string
  displayedCascader: string
  reason: string
}

export interface TrackingCheckpoint {
  time: string
  desc: string
  location?: string
}

export interface TrackingResult {
  success?: boolean
  trackingCode: string
  carrierUrl: string
  status: string
  statusText: string
  source?: string
  message?: string
  isDelivered?: boolean
  isReturned?: boolean
  isCancelled?: boolean
  isFailed?: boolean
  order?: {
    id?: number
    orderCode?: string
    customerName?: string
    customerPhone?: string
    customerAddress?: string
    total?: number
    status?: string
  } | null
  checkpoints: TrackingCheckpoint[]
}

export interface DuplicateOrderMatch {
  id: number
  orderCode: string
  customerName: string
  customerPhone: string
  customerAddress: string
  total: number
  status: string
  payment: string
  shippingMethod: string
  trackingCode?: string
  items: Array<{
    bookId: number | string
    title: string
    quantity: number
    price: number
  }>
  createdAt?: string
  matchType: 'EXACT' | 'PHONE_ONLY'
  reason: string
}

export interface DuplicateCheckResult {
  hasDuplicate: boolean
  matchLevel: 'EXACT' | 'PHONE_ONLY' | 'NONE'
  matchedOrders: DuplicateOrderMatch[]
}

export interface ChatOrderHints {
  orderCodes: string[]
  trackingCodes: string[]
}

export interface LocalRecentOrderEntry {
  orderCode: string
  trackingCode?: string | null
  total: number
  itemsSummary: string
  createdAt: number
}
