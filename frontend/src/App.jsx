import Drift from './Drift'
import { driftIndex } from './driftModels'
import ProductPhoto from './ProductPhoto'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import './Editorial.css'
import './Journey.css'
import './CartFeedback.css'
import { catalogAudiences, defaultCatalogFilters, getCatalogResults, getCatalogSizes } from './catalog'
import { findDemoGallery, getProductPhotos } from './productGallery'
import { answerShoeQuestion, welcomeSuggestions } from './shoeAssistant'
import {
  createBehaviorEventId,
  enqueueBehaviorEvent,
  readPendingBehaviorEvents,
  removePendingBehaviorEvent,
} from './behaviorEventQueue'
import {
  AccountScreen,
  AeroArt,
  AdminScreen,
  AuthScreen,
  CartScreen,
  CheckoutScreen,
  ProductDetailScreen,
  SuccessScreen,
} from './ShopScreens'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'
const TOKEN_KEY = 'shoe-ecommerce-token'
const SESSION_ID_KEY = 'shoe-ecommerce-session-id'
const SESSION_ACTIVITY_KEY = 'shoe-ecommerce-last-activity-at'
const SESSION_IDLE_TIMEOUT_MS = 30 * 60 * 1000
const getCartStorageKey = (userId) => `shoe-ecommerce-cart:${userId}`
const loadUserCart = (userId) => {
  try {
    const storedCart = JSON.parse(
      window.localStorage.getItem(getCartStorageKey(userId)) || '[]',
    )
    return Array.isArray(storedCart) ? storedCart : []
  } catch {
    return []
  }
}
const cartIndex = (cart, item) => cart.findIndex((entry) =>
    Number(entry.productId) === Number(item.productId) &&
    String(entry.size) === String(item.size) &&
    String(entry.color || '') === String(item.color || ''),
  )
const mergeCartItem = (cart, item) => {
  const index = cartIndex(cart, item)
  if (index < 0) return [...cart, item]
  return cart.map((entry, entryIndex) =>
    entryIndex === index
      ? {
          ...entry,
          quantity: Math.min(Number(entry.quantity) + 1, item.stock),
          stock: item.stock,
        }
      : entry,
  )
}
const useCases = ['Chạy bộ', 'Đi làm', 'Đi dạo']
const pageSize = 8
const suggestedTab = 'Gợi ý cho bạn'
const campaignImage = (photo) => `${import.meta.env.BASE_URL}editorial/${photo}.jpg`
const categoryUses = {
  'Giày chạy bộ': ['Chạy bộ', 'Đi dạo'],
  'Giày thể thao': ['Chạy bộ', 'Đi dạo'],
  Sneaker: ['Đi làm', 'Đi dạo'],
  'Giày thời trang': ['Đi làm', 'Đi dạo'],
  'Giày đá bóng': ['Đi dạo'],
}
const imageThemes = ['sand', 'blue', 'coral', 'lilac']

const createSessionId = () =>
  window.crypto?.randomUUID?.() ||
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

const getOrCreateSessionId = () => {
  const now = Date.now()
  const storedSessionId = window.sessionStorage.getItem(SESSION_ID_KEY)
  const lastActivityAt = Number(
    window.sessionStorage.getItem(SESSION_ACTIVITY_KEY),
  )
  const sessionExpired =
    !storedSessionId ||
    lastActivityAt <= 0 ||
    now < lastActivityAt ||
    now - lastActivityAt >= SESSION_IDLE_TIMEOUT_MS

  const sessionId = sessionExpired ? createSessionId() : storedSessionId
  window.sessionStorage.setItem(SESSION_ID_KEY, sessionId)
  window.sessionStorage.setItem(SESSION_ACTIVITY_KEY, String(now))
  return sessionId
}

const getDeviceType = () => {
  if (window.innerWidth < 768) return 'mobile'
  if (window.innerWidth < 1024) return 'tablet'
  return 'desktop'
}

const sendBehaviorEvent = async (payload, token) => {
  const body = JSON.stringify(payload)
  const send = async (bearerToken) => {
    const response = await fetch(`${API_BASE_URL}/api/behaviors`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {}),
      },
      body,
    })
    const result = await response.json().catch(() => ({}))
    if (!response.ok || !result.success) {
      const error = new Error(result.message || 'Không thể ghi nhận hành vi.')
      error.status = response.status
      throw error
    }
  }

  try {
    await send(token)
  } catch (error) {
    if (!token || error.status !== 401) throw error
    await send()
  }
}

const postBehavior = async (sessionId, event, token) => {
  const payload = { ...event, sessionId, device: getDeviceType() }
  payload.clientEventId = event.clientEventId || createBehaviorEventId()
  if (payload.product !== undefined) {
    const productId = Number(payload.product)
    if (!Number.isSafeInteger(productId) || productId <= 0) {
      throw new Error('Mã sản phẩm không hợp lệ để ghi nhận hành vi.')
    }
    payload.product = productId
  }

  let queued = false
  try {
    enqueueBehaviorEvent(window.sessionStorage, payload)
    queued = true
  } catch (error) {
    console.error('Không thể lưu hàng đợi hành vi, sẽ thử gửi trực tiếp:', error)
  }
  try {
    await sendBehaviorEvent(payload, token)
    if (queued) {
      removePendingBehaviorEvent(window.sessionStorage, payload.clientEventId)
    }
  } catch (error) {
    if (
      queued &&
      error.status >= 400 &&
      error.status < 500 &&
      error.status !== 429
    ) {
      removePendingBehaviorEvent(window.sessionStorage, payload.clientEventId)
    }
    throw error
  }
}

const flushPendingBehaviorEvents = async (token) => {
  const storage = window.sessionStorage
  let delivered = 0
  for (const event of readPendingBehaviorEvents(storage)) {
    try {
      await sendBehaviorEvent(event, token)
      removePendingBehaviorEvent(storage, event.clientEventId)
      delivered += 1
    } catch (error) {
      if (error.status >= 400 && error.status < 500 && error.status !== 429) {
        removePendingBehaviorEvent(storage, event.clientEventId)
        console.error('Sự kiện hành vi bị máy chủ từ chối:', error.message)
        continue
      }
      console.error('Sẽ thử gửi lại sự kiện hành vi khi có kết nối:', error.message)
      return delivered
    }
  }
  return delivered
}

const mapProduct = (product, index) => {
  const salePrice =
    product.salePrice === null || product.salePrice === undefined
      ? null
      : Number(product.salePrice)

  const variants = Array.isArray(product.variants) ? product.variants : []
  const demoGallery = findDemoGallery(product)
  const firstVariant = variants.find((variant) => variant.size != null && Number(variant.stock) > 0) || variants[0]

  return {
    id: product.ProductId ?? product._id,
    name: product.name,
    brand: product.brand || '',
    category: product.category,
    audience: product.audience || 'unspecified',
    description: product.description || '',
    price: salePrice ?? Number(product.price),
    basePrice: Number(product.price),
    salePrice,
    oldPrice: salePrice === null ? null : Number(product.price),
    badge: salePrice === null ? null : 'ƯU ĐÃI',
    rating: Number(product.ratingAverage) || 0,
    reviews: Number(product.ratingCount) || 0,
    image: getProductPhotos({ ...product, demoGallery }, firstVariant?.color)[0]?.src || '',
    images: product.images || [],
    demoGallery,
    variants,
    color: imageThemes[index % imageThemes.length],
    uses: categoryUses[product.category] || ['Đi dạo'],
  }
}

const fetchProductPage = async (page) => {
  const response = await fetch(`${API_BASE_URL}/api/products?limit=100&page=${page}`)
  const result = await response.json()
  if (!response.ok || !result.success || !Array.isArray(result.products)) {
    throw new Error(result.message || 'Không thể tải danh sách sản phẩm.')
  }
  return result
}

const fetchProductsFromApi = async () => {
  const firstPage = await fetchProductPage(1)
  const products = [...firstPage.products]
  for (let page = 2; page <= firstPage.totalPages; page += 1) {
    const result = await fetchProductPage(page)
    products.push(...result.products)
  }
  return products.map(mapProduct)
}

const formatPrice = (price) =>
  new Intl.NumberFormat('vi-VN').format(price) + '₫'

const requestApi = async (path, { token, ...options } = {}) => {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok || result.success === false) {
    const error = new Error(
      result.message || `Yêu cầu thất bại (${response.status}).`,
    )
    error.status = response.status
    throw error
  }
  return result
}

const fetchRecommendationsFromApi = async (sessionId, token) => {
  const query = new URLSearchParams({ sessionId, limit: '4' })
  let result
  try {
    result = await requestApi(`/api/products/recommendations?${query}`, { token })
  } catch (error) {
    if (!token || error.status !== 401) throw error
    result = await requestApi(`/api/products/recommendations?${query}`)
  }
  if (!Array.isArray(result.products)) {
    throw new Error('Máy chủ chưa trả về danh sách gợi ý hợp lệ.')
  }
  return {
    algorithm: result.algorithm,
    personalized: result.personalized === true,
    preferenceProfile: result.preferenceProfile || null,
    products: result.products.map(mapProduct),
  }
}

function Icon({ name, size = 20 }) {
  const paths = {
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    bag: (
      <>
        <path d="M5 8h14l1 13H4L5 8Z" />
        <path d="M9 9V6a3 3 0 0 1 6 0v3" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5 21a7 7 0 0 1 14 0" />
      </>
    ),
    heart: (
      <path d="M20.8 8.7c0 5.2-8.8 10-8.8 10s-8.8-4.8-8.8-10a4.7 4.7 0 0 1 8.8-2.1 4.7 4.7 0 0 1 8.8 2.1Z" />
    ),
    arrow: (
      <>
        <path d="M5 12h14" />
        <path d="m13 6 6 6-6 6" />
      </>
    ),
    sparkle: (
      <>
        <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
        <path d="m19 16 .9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16Z" />
      </>
    ),
    chat: (
      <>
        <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2 1-4.5a7.5 7.5 0 1 1 16-5Z" />
        <path d="M8 11h.01M12 11h.01M16 11h.01" />
      </>
    ),
    close: (
      <>
        <path d="m6 6 12 12M18 6 6 18" />
      </>
    ),
    send: (
      <>
        <path d="m22 2-7 20-4-9-9-4 20-7Z" />
        <path d="M22 2 11 13" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
  }

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  )
}

function ProductCard({ product, isFavorite, onToggleFavorite, onOpen }) {
  const [failedImage, setFailedImage] = useState('')
  const colors = [...new Set(product.variants.filter((variant) => variant.stock > 0 && variant.color).map((variant) => variant.color))]
  const model = driftIndex(product.image)
  const alternate = getProductPhotos(product, colors[0])[1]?.src

  return (
    <article className={model >= 0 ? 'product-card aero-tile' : 'product-card'} data-theme={model >= 0 ? model : undefined}>
      <div className={`product-image ${product.color}`}>
        <button type="button" className="product-photo-button" onClick={() => onOpen(product)}
          aria-label={`Mở chi tiết ${product.name}`}>
          {product.image && product.image !== failedImage
            ? <ProductPhoto src={product.image} alt="" loading="lazy" onError={() => setFailedImage(product.image)} />
            : <span className="product-photo-placeholder">Chưa có ảnh</span>}
          {alternate && alternate !== product.image && (
            <img className="product-alternate" src={alternate} alt="" loading="lazy"
              key={alternate} onLoad={(event) => { event.currentTarget.dataset.loaded = 'true' }} />
          )}
        </button>
        {model >= 0 && !product.badge && <span className="model-number" aria-hidden="true">{String(model + 1).padStart(2, '0')}</span>}
        {product.badge && <span className="product-badge">{product.badge}</span>}
        <button
          type="button"
          className={`favorite-button ${isFavorite ? 'is-favorite' : ''}`}
          onClick={() => onToggleFavorite(product)}
          aria-label={isFavorite ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'}
          aria-pressed={isFavorite}
        >
          <Icon name="heart" size={19} />
        </button>
      </div>
      <div className="product-info">
        <div className="product-category">{colors.length === 0 ? 'Hết hàng' : colors.length === 1 ? colors[0] : `${product.category} · ${colors.length} màu`}</div>
        <h3><button type="button" className="product-title-button" title={product.name} onClick={() => onOpen(product)}>{product.name}</button></h3>
        {product.reviews > 0 && <div className="product-rating"><span>★ {product.rating.toFixed(1)}</span><span>({product.reviews} đánh giá)</span></div>}
        <div className="product-buy-row">
          <div className="product-prices">
            <strong>{formatPrice(product.price)}</strong>
            {product.oldPrice !== null && <del>{formatPrice(product.oldPrice)}</del>}
          </div>
          <button
            type="button"
            className="add-button"
            onClick={() => onOpen(product)}
            aria-label={`Xem ${product.name}`}
          >
            →
          </button>
        </div>
      </div>
    </article>
  )
}

const initialChat = {
  criteria: {},
  messages: [{
    from: 'assistant',
    text: 'Chào bạn! Mình có thể tìm giày còn hàng theo nhu cầu, size, màu và ngân sách của bạn.',
    suggestions: welcomeSuggestions,
  }],
}

function ChatPanel({ messages, products, onSend, onClose, onReset, onOpenProduct, onOpenOrders }) {
  const [draft, setDraft] = useState('')
  const conversation = useRef(null)
  const input = useRef(null)

  useLayoutEffect(() => {
    if (conversation.current) conversation.current.scrollTop = conversation.current.scrollHeight
  }, [messages])

  const sendMessage = (message = draft) => {
    const text = message.trim()
    if (!text) return
    onSend(text)
    setDraft('')
  }

  return (
    <section className="chat-panel" id="shoe-chat" aria-label="Trợ lý chọn giày" onKeyDown={(event) => {
      if (event.key === 'Escape') onClose()
    }}>
      <header className="chat-header">
        <div className="chat-avatar">
          <Icon name="sparkle" size={19} />
        </div>
        <div>
          <strong>Trợ lý chọn giày</strong>
          <span>Tìm giày từ danh mục BƯỚC</span>
        </div>
        <button type="button" className="chat-reset" aria-label="Bắt đầu cuộc trò chuyện mới"
          onClick={() => { onReset(); setDraft(''); input.current?.focus() }}>↻</button>
        <button type="button" className="chat-close" onClick={onClose} aria-label="Đóng chat">
          <Icon name="close" size={19} />
        </button>
      </header>
      <div className="chat-messages" role="log" aria-label="Cuộc trò chuyện" ref={conversation}>
        {messages.map((message, index) => (
          <div className={`chat-turn ${message.from}`} key={`${message.from}-${index}`}>
            <p className={`chat-message ${message.from}`}>{message.text}</p>
            {message.note && <p className="chat-note">{message.note}</p>}
            {message.cards?.map(({ id, details }) => {
              const product = products.find((item) => item.id === id)
              if (!product) return null
              return (
                <button type="button" className="chat-product" key={id} onClick={() => onOpenProduct(product)}>
                  {product.image && <ProductPhoto src={product.image} alt="" loading="lazy" />}
                  <span><strong>{product.name}</strong><b>{formatPrice(product.price)}</b>
                    {details && <small>{details}</small>}</span>
                  <Icon name="arrow" size={16} />
                </button>
              )
            })}
            {message.action === 'account' && (
              <button type="button" className="chat-order-link" onClick={onOpenOrders}>
                Xem đơn hàng của tôi <Icon name="arrow" size={15} />
              </button>
            )}
            {index === messages.length - 1 && message.suggestions?.length > 0 && (
              <div className="chat-suggestions">
                {message.suggestions.map((prompt) => (
                  <button type="button" key={prompt} onClick={() => sendMessage(prompt)}>{prompt}</button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <form
        className="chat-input-row"
        onSubmit={(event) => {
          event.preventDefault()
          sendMessage()
        }}
      >
        <input
          ref={input}
          aria-label="Nhập câu hỏi"
          placeholder="Ví dụ: giày màu đen size 42"
          maxLength={300}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button type="submit" aria-label="Gửi tin nhắn" disabled={!draft.trim()}>
          <Icon name="send" size={17} />
        </button>
      </form>
    </section>
  )
}

const HERO_SLIDES = [
  { photo: 'runner', model: 'cloud-runner-02', title: ['Cloud', 'Runner 02'], label: 'Chạy bộ', description: 'Nhẹ từng bước. Nhanh từng nhịp.' },
  { photo: 'court', model: 'everyday-court', title: ['Everyday', 'Court'], label: 'Đi làm', description: 'Nét tối giản cho ngày bận rộn.' },
  { photo: 'lane', model: 'comfort-lane', title: ['Comfort', 'Lane'], label: 'Đi dạo', description: 'Một chút cổ điển giữa lòng phố.' },
  { photo: 'daily', model: 'daily-form', title: ['Daily', 'Form'], label: 'Đi dạo', description: 'Sắc hồng phấn cho ngày thảnh thơi.' },
]

function HeroCarousel({ products, onOpenProduct, onCatalog }) {
  const [activeSlide, setActiveSlide] = useState(0)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [paused, setPaused] = useState(false)
  const slide = HERO_SLIDES[activeSlide]
  const featuredProduct = products.find((product) => product.demoGallery?.slug === slide.model)

  useEffect(() => {
    if (paused || hovered || focused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined
    }

    const timerId = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % HERO_SLIDES.length)
    }, 15_000)
    return () => window.clearInterval(timerId)
  }, [activeSlide, focused, hovered, paused])

  const moveSlide = (direction) => {
    setActiveSlide((current) => (
      (current + direction + HERO_SLIDES.length) % HERO_SLIDES.length
    ))
  }

  return (
    <section
      className="hero"
      aria-label="Giới thiệu cửa hàng"
      aria-roledescription="carousel"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={(event) => setFocused(event.target.matches(':focus-visible'))}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false)
      }}
    >
      <img className="hero-visual" key={slide.photo} fetchPriority="high" src={campaignImage(slide.photo)}
        alt={`Ảnh minh họa ${slide.title.join(' ')}`} />
      <div className="hero-copy" key={slide.model}>
        <div className="hero-label">BƯỚC &nbsp;/&nbsp; {slide.label}</div>
        <h1>{slide.title[0]}<br />{slide.title[1]}</h1>
        <p>{slide.description}</p>
        <div className="hero-actions">
          {featuredProduct && (
            <button type="button" className="hero-product-link" onClick={() => onOpenProduct(featuredProduct)}>
              Xem sản phẩm <Icon name="arrow" size={18} />
            </button>
          )}
          <a href="#products" onClick={onCatalog}>Bộ sưu tập</a>
        </div>
      </div>
      <div className="hero-carousel-controls" aria-label="Điều khiển banner">
        <button type="button" aria-label="Banner trước" onClick={() => moveSlide(-1)}><Icon name="arrow" /></button>
        <span>0{activeSlide + 1}</span>
        <div className="hero-carousel-dots">
          {HERO_SLIDES.map((item, index) => (
            <button type="button" key={item.model}
              aria-label={`Xem ${item.title.join(' ')}`}
              aria-pressed={index === activeSlide}
              onClick={() => setActiveSlide(index)} />
          ))}
        </div>
        <span>0{HERO_SLIDES.length}</span>
        <button type="button" aria-label="Banner tiếp theo" onClick={() => moveSlide(1)}><Icon name="arrow" /></button>
      </div>
      <button type="button" className="campaign-pause" aria-label={paused ? 'Tiếp tục trình chiếu' : 'Dừng trình chiếu'}
        onClick={() => setPaused(!paused)}>{paused ? '▶' : 'Ⅱ'}</button>
    </section>
  )
}

function CartFeedback({ item, count, screen, onClose, onView }) {
  const [paused, setPaused] = useState(false)
  const preview = useRef(null)
  useEffect(() => {
    if (paused) return
    const timeout = window.setTimeout(onClose, 5200)
    return () => window.clearTimeout(timeout)
  }, [paused, onClose])

  useLayoutEffect(() => {
    if (screen !== 'product' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const start = document.querySelector('.detail-copy .shop-primary')?.getBoundingClientRect()
    const target = document.querySelector('.cart-button')
    if (!start || !target || !preview.current) return
    const end = target.getBoundingClientRect()
    const x = start.left + start.width / 2 - 36
    const y = Math.min(start.top, window.innerHeight - 36) - 36
    const dx = end.left + end.width / 2 - 36
    const dy = end.top + end.height / 2 - 36
    const flight = preview.current.animate([
      { transform: `translate(${x}px,${y}px) scale(.45)`, opacity: 0 },
      { transform: `translate(${x}px,${y - 65}px) scale(1.1) rotate(-10deg)`, opacity: 1, offset: .28 },
      { transform: `translate(${dx}px,${dy}px) scale(.25)`, opacity: 1 },
    ], { duration: 660, easing: 'ease-in-out' })
    const pulse = target.animate({ scale: [1, 1.32, .93, 1] }, { delay: 590, duration: 400 })
    return () => { flight.cancel(); pulse.cancel() }
  }, [screen])

  return <>
    {screen === 'product' && <div className="cart-flight" ref={preview} aria-hidden="true">
      <ProductPhoto src={item.image} alt="" />
    </div>}
    <aside className="cart-feedback" aria-label="Cập nhật giỏ hàng"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
      onKeyDown={event => { if (event.key === 'Escape') onClose() }}>
      <div className="cart-feedback-photo"><ProductPhoto src={item.image} alt="" /></div>
      <div role="status" aria-atomic="true">
        <span className="cart-confirmed">Đã thêm vào giỏ</span>
        <strong>{item.name}</strong>
        <small>{[item.color, 'Size ' + item.size, formatPrice(item.price)].filter(Boolean).join(' · ')}</small>
      </div>
      <button className="cart-dismiss" aria-label="Đóng thông báo" onClick={onClose}>×</button>
      {screen !== 'cart' && <button className="cart-view" onClick={onView}>
        Xem giỏ hàng ({count}) <span aria-hidden="true">→</span>
      </button>}
    </aside>
  </>
}

function App() {
  const [products, setProducts] = useState([])
  const [productsLoading, setProductsLoading] = useState(true)
  const [productsError, setProductsError] = useState('')
  const [recommendationData, setRecommendationData] = useState({
    algorithm: 'catalog_quality_fallback',
    personalized: false,
    preferenceProfile: null,
    products: [],
  })
  const [recommendationsLoaded, setRecommendationsLoaded] = useState(false)
  const [recommendationsError, setRecommendationsError] = useState('')
  const recommendationsLoading = !recommendationsLoaded && !recommendationsError
  const [heroVisible, setHeroVisible] = useState(true)
  const shopStart = useRef(null)
  const [shopTheme, setShopTheme] = useState(5)
  const [limit, setLimit] = useState(pageSize)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const lastPosition = useRef(null)
  const restorePosition = useRef(false)

  const aero = useMemo(() => products.filter((item) => driftIndex(item.image) >= 0)
    .sort((a, b) => driftIndex(a.image) - driftIndex(b.image)), [products])
  const [screen, setScreen] = useState('home')
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [cart, setCart] = useState([])
  const [token, setToken] = useState(() => window.localStorage.getItem(TOKEN_KEY) || '')
  const activeSessionToken = useRef(token)
  const [user, setUser] = useState(null)
  const [authChecked, setAuthChecked] = useState(() => !window.localStorage.getItem(TOKEN_KEY))
  const [authMode, setAuthMode] = useState('login')
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState('')
  const [orders, setOrders] = useState([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [ordersError, setOrdersError] = useState('')
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')
  const [checkoutInitialValues, setCheckoutInitialValues] = useState(null)
  const [savedAddress, setSavedAddress] = useState(null)
  const [addressLoading, setAddressLoading] = useState(false)
  const [addressError, setAddressError] = useState('')
  const [successOrder, setSuccessOrder] = useState(null)
  const [adminError, setAdminError] = useState('')
  const [adminOrders, setAdminOrders] = useState([])
  const [adminBehaviorData, setAdminBehaviorData] = useState(null)
  const [adminBehaviorLoading, setAdminBehaviorLoading] = useState(false)
  const pendingDestination = useRef('')
  const checkoutDraftUserId = useRef(null)
  const pendingCartItem = useRef(null)
  const catalogSection = useRef(null)
  const pendingCatalogScroll = useRef(false)
  const scrollToCatalog = () => {
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'instant'
      : 'smooth'
    catalogSection.current?.scrollIntoView({ behavior, block: 'start' })
  }
  const [activeUse, setActiveUse] = useState('Tất cả')
  const [search, setSearch] = useState('')
  const [catalogFilters, setCatalogFilters] = useState(defaultCatalogFilters)
  const [favorites, setFavorites] = useState([])
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0)
  const [chatOpen, setChatOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const feedbackId = useRef(0)
  const closeFeedback = useCallback(() => setNotice(''), [])
  const confirmAddition = (item, screen) => setNotice({ id: ++feedbackId.current, item, screen })
  const [chat, setChat] = useState(initialChat)
  const lastPageViewScreen = useRef('')
  const recommendationRequestId = useRef(0)

  const openHome = useCallback(() => {
    pendingCatalogScroll.current = false
    setChatOpen(false)
    setScreen('home')
    setHeroVisible(true)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  useEffect(() => {
    const syncHome = () => {
      const hash = window.location.hash
      if (!hash || hash === '#home') openHome()
      if (hash === '#shop') {
        setScreen('home')
        shopStart.current?.scrollIntoView()
      }
    }
    window.addEventListener('hashchange', syncHome)
    return () => window.removeEventListener('hashchange', syncHome)
  }, [openHome])

  const loadRecommendations = useCallback(async (sessionId) => {
    const requestId = recommendationRequestId.current + 1
    recommendationRequestId.current = requestId
    try {
      const data = await fetchRecommendationsFromApi(sessionId, token)
      if (requestId === recommendationRequestId.current) {
        setRecommendationData(data)
        setRecommendationsError('')
        setRecommendationsLoaded(true)
      }
      return data
    } catch (error) {
      if (requestId === recommendationRequestId.current) {
        const message = error instanceof Error
          ? error.message
          : 'Không thể tải gợi ý sản phẩm.'
        setRecommendationsError(message)
        setRecommendationsLoaded(true)
      }
      throw error
    }
  }, [token])

  const clearSession = useCallback(() => {
    if (window.localStorage.getItem(TOKEN_KEY) === activeSessionToken.current) {
      window.localStorage.removeItem(TOKEN_KEY)
    }
    activeSessionToken.current = ''
    setToken('')
    setUser(null)
    setAuthChecked(true)
    setCart([])
    setOrders([])
    setOrdersLoading(false)
    setOrdersError('')
    setSavedAddress(null)
    setAddressLoading(false)
    setAddressError('')
    setAdminOrders([])
    setAdminBehaviorData(null)
    setAdminBehaviorLoading(false)
    setAdminError('')
    setSuccessOrder(null)
    setCheckoutLoading(false)
  }, [])

  const requestProtectedApi = async (path, destination, {
    token: requestToken = activeSessionToken.current, onExpire, ...options
  } = {}) => {
    try {
      const result = await requestApi(path, { ...options, token: requestToken })
      return requestToken === activeSessionToken.current ? result : null
    } catch (error) {
      if (requestToken !== activeSessionToken.current) return null
      if (error.status === 401) {
        if (requestToken) {
          onExpire?.()
          clearSession()
          pendingDestination.current = destination
          setAuthMode('login')
          setAuthError('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để tiếp tục.')
          setScreen('auth')
        }
        return null
      }
      throw error
    }
  }

  useLayoutEffect(() => {
    if (screen === 'home' && restorePosition.current && lastPosition.current) {
      restorePosition.current = false
      const { top } = lastPosition.current
      window.scrollTo({ top, behavior: 'instant' })
    } else if (screen === 'home' && pendingCatalogScroll.current) {
      pendingCatalogScroll.current = false
      scrollToCatalog()
    } else if (screen === 'home' && window.location.hash === '#shop') {
      shopStart.current?.scrollIntoView({ behavior: 'instant' })
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
  }, [screen])

  useLayoutEffect(() => {
    if (aero.length && window.location.hash === '#shop') {
      shopStart.current?.scrollIntoView({ behavior: 'instant' })
    }
  }, [aero.length])

  if (notice?.item && notice.screen !== screen) setNotice('')

  useEffect(() => {
    if (!notice || typeof notice !== 'string') return
    const timer = window.setTimeout(() => setNotice(''), 4200)
    return () => window.clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    window.localStorage.removeItem('shoe-ecommerce-cart')
  }, [])

  useEffect(() => {
    if (!authChecked || !user) return
    window.localStorage.setItem(
      getCartStorageKey(user.userId),
      JSON.stringify(cart),
    )
  }, [authChecked, cart, user])

  useEffect(() => {
    let active = true
    if (!token) return undefined
    requestApi('/api/auth/me', { token })
      .then((result) => {
        if (active && activeSessionToken.current === token) {
          setCart(loadUserCart(result.user.userId))
          setUser(result.user)
        }
      })
      .catch((error) => {
        if (active && error.status === 401 && activeSessionToken.current === token) {
          clearSession()
        }
      })
      .finally(() => { if (active) setAuthChecked(true) })
    return () => { active = false }
  }, [clearSession, token])

  const trackBehavior = useCallback(
    (event) => {
      const previousSessionId =
        window.sessionStorage.getItem(SESSION_ID_KEY)
      const sessionId = getOrCreateSessionId()
      const recordEvents = async () => {
        if (
          previousSessionId &&
          previousSessionId !== sessionId &&
          event.eventType !== 'page_view'
        ) {
          await postBehavior(sessionId, {
            eventType: 'page_view',
            source: 'homepage',
            metadata: {
              path: window.location.pathname,
              sessionRestart: 'idle_timeout',
            },
          }, token)
        }
        await postBehavior(sessionId, event, token)
        if ([
          'view_product',
          'add_to_cart',
          'remove_from_cart',
          'add_to_favorite',
          'remove_from_favorite',
          'checkout',
        ].includes(event.eventType)) {
          void loadRecommendations(sessionId).catch((error) => {
            console.error('Không thể làm mới gợi ý sản phẩm:', error)
          })
        }
      }

      void recordEvents().catch((error) => {
        console.error('Không thể ghi nhận hành vi:', error)
      })
    },
    [loadRecommendations, token],
  )

  useEffect(() => {
    const flush = () => {
      if (!window.navigator.onLine) return
      void flushPendingBehaviorEvents(token)
        .then((delivered) => {
          if (delivered > 0) {
            return loadRecommendations(getOrCreateSessionId())
          }
          return undefined
        })
        .catch((error) => {
          console.error('Không thể đọc hàng đợi hành vi:', error)
        })
    }
    const flushWhenVisible = () => {
      if (document.visibilityState === 'visible') flush()
    }
    const intervalId = window.setInterval(flush, 30_000)
    window.addEventListener('online', flush)
    document.addEventListener('visibilitychange', flushWhenVisible)
    flush()

    return () => {
      window.clearInterval(intervalId)
      window.removeEventListener('online', flush)
      document.removeEventListener('visibilitychange', flushWhenVisible)
    }
  }, [loadRecommendations, token])

  useEffect(() => {
    const customerScreens = ['home', 'product', 'cart', 'checkout', 'success']
    if (
      !customerScreens.includes(screen) ||
      lastPageViewScreen.current === screen
    ) return
    lastPageViewScreen.current = screen
    trackBehavior({
      eventType: 'page_view',
      source: screen === 'home' ? 'homepage' : 'direct',
      metadata: { path: window.location.pathname, screen },
    })
  }, [screen, trackBehavior])

  const lastActivityWriteAt = useRef(0)
  useEffect(() => {
    const updateSessionActivity = () => {
      const now = Date.now()
      if (now - lastActivityWriteAt.current < 10_000) return

      lastActivityWriteAt.current = now
      const previousSessionId =
        window.sessionStorage.getItem(SESSION_ID_KEY)
      const sessionId = getOrCreateSessionId()
      if (previousSessionId && previousSessionId !== sessionId) {
        trackBehavior({
          eventType: 'page_view',
          source: 'homepage',
          metadata: {
            path: window.location.pathname,
            sessionRestart: 'idle_timeout',
          },
        })
      }
    }
    const passiveOptions = { passive: true }
    const activityEvents = ['pointerdown', 'keydown', 'scroll', 'touchstart']

    activityEvents.forEach((eventName) =>
      window.addEventListener(eventName, updateSessionActivity, passiveOptions),
    )
    return () => {
      activityEvents.forEach((eventName) =>
        window.removeEventListener(
          eventName,
          updateSessionActivity,
          passiveOptions,
        ),
      )
    }
  }, [trackBehavior])

  useEffect(() => {
    let active = true
    fetchProductsFromApi()
      .then((loadedProducts) => {
        if (active) {
          setProducts(loadedProducts)
          void loadRecommendations(getOrCreateSessionId()).catch((error) => {
            console.error('Không thể tải gợi ý sản phẩm:', error)
          })
        }
      })
      .catch((error) => {
        if (active) {
          const message = error instanceof Error
            ? error.message
            : 'Không thể kết nối máy chủ.'
          setProductsError(message)
          setRecommendationsError(`Không thể tải gợi ý: ${message}`)
          setRecommendationsLoaded(true)
        }
      })
      .finally(() => {
        if (active) setProductsLoading(false)
      })

    return () => {
      active = false
      recommendationRequestId.current += 1
    }
  }, [loadRecommendations])

  const loadProducts = async () => {
    setProductsLoading(true)
    setProductsError('')
    try {
      setProducts(await fetchProductsFromApi())
      void loadRecommendations(getOrCreateSessionId()).catch((error) => {
        console.error('Không thể tải gợi ý sản phẩm:', error)
      })
    } catch (error) {
      setProductsError(
        error instanceof Error ? error.message : 'Không thể kết nối máy chủ.',
      )
    } finally {
      setProductsLoading(false)
    }
  }

  const openProtectedScreen = (destination) => {
    if (!authChecked) {
      setNotice('Đang xác thực tài khoản…')
      return
    }
    if (!user) {
      pendingDestination.current = destination
      setAuthMode('login')
      setAuthError('')
      setScreen('auth')
      return
    }
    if (destination === 'admin' && user.role !== 'admin') {
      setNotice('Tài khoản hiện tại không có quyền quản trị.')
      return
    }
    setScreen(destination)
    if (destination === 'cart') return
    if (destination === 'checkout') {
      void loadDefaultAddress()
      return
    }
    if (destination === 'account') void loadOrders()
    if (destination === 'admin') void loadAdminData()
  }

  const loadOrders = async (requestToken = activeSessionToken.current) => {
    setOrdersLoading(true)
    setOrdersError('')
    try {
      const result = await requestProtectedApi('/api/orders', 'account', { token: requestToken })
      if (!result || requestToken !== activeSessionToken.current) return
      setOrders(Array.isArray(result.orders) ? result.orders : [])
    } catch (error) {
      if (requestToken === activeSessionToken.current) {
        setOrdersError(error.message || 'Không thể tải lịch sử đơn hàng.')
      }
    } finally {
      if (requestToken === activeSessionToken.current) setOrdersLoading(false)
    }
  }

  const loadDefaultAddress = async (requestToken = activeSessionToken.current) => {
    setAddressLoading(true)
    setAddressError('')
    try {
      const result = await requestProtectedApi('/api/addresses/default', 'checkout', {
        token: requestToken,
      })
      if (!result || requestToken !== activeSessionToken.current) return
      setSavedAddress(result.address || null)
    } catch (error) {
      if (requestToken === activeSessionToken.current) {
        setSavedAddress(null)
        setAddressError(error.message || 'Không thể tải địa chỉ đã lưu.')
      }
    } finally {
      if (requestToken === activeSessionToken.current) setAddressLoading(false)
    }
  }

  const cancelOrder = async (order) => {
    const result = await requestProtectedApi(`/api/orders/${order.orderId}/cancel`, 'account', {
      method: 'PATCH',
    })
    if (!result) return
    await loadOrders()
    void loadProducts()
  }

  const loadAdminData = async (days = 30, requestToken = activeSessionToken.current) => {
    setAdminError('')
    setAdminBehaviorLoading(true)
    try {
      const [productRows, orderResult, behaviorResult] = await Promise.all([
        fetchProductsFromApi(),
        requestProtectedApi('/api/orders/admin', 'admin', { token: requestToken }),
        requestProtectedApi(`/api/behaviors?days=${days}&page=1&limit=25`, 'admin', { token: requestToken }),
      ])
      if (!orderResult || !behaviorResult || requestToken !== activeSessionToken.current) return
      setProducts(productRows)
      setAdminOrders(Array.isArray(orderResult.orders) ? orderResult.orders : [])
      setAdminBehaviorData(behaviorResult)
    } catch (error) {
      if (requestToken === activeSessionToken.current) {
        setAdminError(error.message || 'Không thể tải dữ liệu quản trị.')
      }
    } finally {
      if (requestToken === activeSessionToken.current) setAdminBehaviorLoading(false)
    }
  }

  const loadAdminBehaviorData = async (days = 30, requestToken = activeSessionToken.current) => {
    setAdminError('')
    setAdminBehaviorLoading(true)
    try {
      const behaviorResult = await requestProtectedApi(
        `/api/behaviors?days=${days}&page=1&limit=25`,
        'admin',
        { token: requestToken },
      )
      if (!behaviorResult || requestToken !== activeSessionToken.current) return
      setAdminBehaviorData(behaviorResult)
    } catch (error) {
      if (requestToken === activeSessionToken.current) {
        setAdminError(error.message || 'Không thể cập nhật phân tích hành vi.')
      }
    } finally {
      if (requestToken === activeSessionToken.current) setAdminBehaviorLoading(false)
    }
  }

  const handleAuthSubmit = async (formData) => {
    setAuthLoading(true)
    setAuthError('')
    const registering = authMode === 'register'
    const payload = {
      email: String(formData.get('email') || '').trim(),
      password: String(formData.get('password') || ''),
    }
    if (registering) {
      payload.fullName = String(formData.get('fullName') || '').trim()
      const phone = String(formData.get('phone') || '').trim()
      if (phone) payload.phone = phone
    }
    try {
      const result = await requestApi(registering ? '/api/auth/register' : '/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      if (!result.token || !result.user) throw new Error('Phản hồi xác thực không hợp lệ.')
      activeSessionToken.current = result.token
      window.localStorage.setItem(TOKEN_KEY, result.token)
      const restoredCart = loadUserCart(result.user.userId)
      const pendingItem = pendingCartItem.current
      pendingCartItem.current = null
      const atLimit = pendingItem && restoredCart[cartIndex(restoredCart, pendingItem)]?.quantity >= pendingItem.stock
      setCart(pendingItem && !atLimit ? mergeCartItem(restoredCart, pendingItem) : restoredCart)
      setToken(result.token)
      setUser(result.user)
      setAuthChecked(true)
      setNotice('')
      const requestedScreen = pendingDestination.current || 'account'
      const destination = requestedScreen === 'admin' && result.user.role !== 'admin' ? 'account' : requestedScreen
      pendingDestination.current = ''
      setScreen(destination)
      if (atLimit) setNotice('Số lượng trong giỏ đã đạt tồn kho hiện tại.')
      else if (pendingItem) confirmAddition(pendingItem, destination)
      if (destination === 'checkout') setCheckoutError('')
      const sameDraftOwner = checkoutDraftUserId.current === result.user.userId
      if (!sameDraftOwner) setCheckoutInitialValues(null)
      checkoutDraftUserId.current = null
      if (destination === 'checkout' && (!sameDraftOwner || !checkoutInitialValues)) {
        void loadDefaultAddress(result.token)
      }
      if (destination === 'account') void loadOrders(result.token)
      if (destination === 'admin') void loadAdminData(30, result.token)
    } catch (error) {
      setAuthError(error.message || 'Không thể xác thực tài khoản.')
    } finally {
      setAuthLoading(false)
    }
  }

  const logout = () => {
    clearSession()
    setCheckoutInitialValues(null)
    checkoutDraftUserId.current = null
    pendingDestination.current = ''
    pendingCartItem.current = null
    setScreen('home')
  }

  const addToCart = (product, variant) => {
    const stock = Number(variant?.stock)
    if (!variant || variant.size == null || !Number.isFinite(stock) || stock <= 0) {
      setNotice('Không thể thêm: biến thể đã chọn không còn hàng.')
      return
    }
    const image = getProductPhotos(product, variant.color)[0]?.src || product.image
    const item = {
      productId: product.id,
      name: product.name,
      image,
      colorTheme: product.color,
      price: product.price,
      quantity: 1,
      size: variant.size,
      color: variant.color || '',
      stock,
    }
    if (!user) {
      pendingCartItem.current = item
      pendingDestination.current = 'cart'
      setAuthMode('login')
      setAuthError('')
      setScreen('auth')
      setNotice('Đăng nhập để thêm sản phẩm vào giỏ hàng của bạn.')
      return
    }
    if (cart[cartIndex(cart, item)]?.quantity >= stock) {
      setNotice('Số lượng trong giỏ đã đạt tồn kho hiện tại.')
      return
    }
    setCart(current => mergeCartItem(current, item))
    confirmAddition(item, screen)
    trackBehavior({
      eventType: 'add_to_cart',
      product: product.id,
      quantity: 1,
      source: currentSource,
    })
    return true
  }

  const changeCartQuantity = (item, quantity) => {
    if (quantity <= 0) {
      setCart((current) => current.filter((entry) => !(entry.productId === item.productId && entry.size === item.size && entry.color === item.color)))
      trackBehavior({
        eventType: 'remove_from_cart',
        product: item.productId,
        quantity: item.quantity,
        source: 'direct',
      })
      return
    }
    const product = products.find((entry) => Number(entry.id) === Number(item.productId))
    const variant = product?.variants?.find((entry) => String(entry.size) === String(item.size) && String(entry.color || '') === String(item.color || ''))
    const stock = Number(variant?.stock ?? item.stock)
    if (!variant || !Number.isFinite(stock) || quantity > stock) {
      setNotice('Số lượng vượt quá tồn kho hoặc biến thể không còn khả dụng.')
      return
    }
    setCart((current) => current.map((entry) =>
      entry.productId === item.productId && entry.size === item.size && entry.color === item.color
        ? { ...entry, quantity, stock }
        : entry,
    ))
    const quantityChange = quantity - item.quantity
    if (quantityChange !== 0) {
      trackBehavior({
        eventType: quantityChange > 0 ? 'add_to_cart' : 'remove_from_cart',
        product: item.productId,
        quantity: Math.abs(quantityChange),
        source: 'direct',
      })
    }
  }

  const startCheckout = () => {
    trackBehavior({
      eventType: 'checkout',
      source: 'direct',
      metadata: { stage: 'checkout_started' },
    })
    openProtectedScreen('checkout')
  }

  const submitOrder = async (formData) => {
    if (!user || !token) {
      pendingDestination.current = 'checkout'
      setScreen('auth')
      return
    }
    const items = cart.map((item) => ({
      productId: Number(item.productId),
      quantity: Number(item.quantity),
      size: item.size,
      color: item.color || '',
    }))
    if (!items.length || items.some((item) => !Number.isSafeInteger(item.productId) || item.productId <= 0 || !item.size)) {
      setCheckoutError('Giỏ hàng cần có sản phẩm và biến thể size hợp lệ.')
      return
    }
    const unavailableItem = cart.find((item) => {
      const product = products.find((entry) => Number(entry.id) === Number(item.productId))
      const variant = product?.variants?.find((entry) =>
        String(entry.size) === String(item.size) &&
        String(entry.color || '') === String(item.color || ''),
      )
      const stock = Number(variant?.stock)
      return !variant || !Number.isFinite(stock) || stock < Number(item.quantity)
    })
    if (unavailableItem) {
      setCheckoutError(`${unavailableItem.name}: biến thể đã chọn không còn đủ hàng. Vui lòng quay lại giỏ hàng và cập nhật lựa chọn.`)
      return
    }
    setCheckoutLoading(true)
    setCheckoutError('')
    const requestToken = activeSessionToken.current
    try {
      const result = await requestProtectedApi('/api/orders', 'checkout', {
        token: requestToken,
        onExpire: () => {
          checkoutDraftUserId.current = user.userId
          setCheckoutInitialValues(Object.fromEntries(formData.entries()))
        },
        method: 'POST',
        body: JSON.stringify({
          sessionId: getOrCreateSessionId(),
          recipientName: String(formData.get('recipientName') || '').trim(),
          phone: String(formData.get('phone') || '').trim(),
          province: String(formData.get('province') || '').trim(),
          district: String(formData.get('district') || '').trim(),
          ward: String(formData.get('ward') || '').trim(),
          addressDetail: String(formData.get('addressDetail') || '').trim(),
          note: String(formData.get('note') || '').trim(),
          items,
        }),
      })
      if (!result) return
      if (!result.order) throw new Error('Máy chủ chưa trả về thông tin đơn hàng.')
      setCheckoutInitialValues(null)
      try {
        const refreshedProducts = await fetchProductsFromApi()
        if (requestToken !== activeSessionToken.current) return
        setProducts(refreshedProducts)
        setSelectedProduct((current) =>
          current
            ? refreshedProducts.find(
                (product) => Number(product.id) === Number(current.id),
              ) || current
            : current,
        )
        setProductsError('')
      } catch (refreshError) {
        if (requestToken !== activeSessionToken.current) return
        const message =
          refreshError instanceof Error
            ? refreshError.message
            : 'Không thể cập nhật tồn kho.'
        setProductsError(message)
        setNotice(
          'Đơn đã đặt thành công, nhưng chưa làm mới được tồn kho hiển thị. Hãy tải lại trang.',
        )
      }
      setSuccessOrder(result.order)
      setCart([])
      setScreen('success')
    } catch (error) {
      if (requestToken === activeSessionToken.current) {
        setCheckoutError(error.message || 'Không thể tạo đơn hàng.')
      }
    } finally {
      if (requestToken === activeSessionToken.current) setCheckoutLoading(false)
    }
  }

  const saveProduct = async (product, id) => {
    const result = await requestProtectedApi(id ? `/api/products/${id}` : '/api/products', 'admin', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(product),
    })
    if (result) setProducts(await fetchProductsFromApi())
  }

  const deleteProduct = async (id) => {
    const result = await requestProtectedApi(`/api/products/${id}`, 'admin', { method: 'DELETE' })
    if (result) setProducts(await fetchProductsFromApi())
  }

  const catalogCategories = useMemo(
    () => [...new Set(products.map((product) => product.category))].sort((a, b) => a.localeCompare(b, 'vi')),
    [products],
  )
  const catalogSizes = useMemo(() => getCatalogSizes(products), [products])
  const suggested = activeUse === suggestedTab
  const catalogPool = suggested ? recommendationData.products : activeUse === 'Aero' ? aero : products
  const { results: visibleProducts, invalidPrice } = useMemo(
    () => getCatalogResults(catalogPool, catalogFilters, search, useCases.includes(activeUse) ? activeUse : 'Tất cả'),
    [catalogPool, catalogFilters, search, activeUse],
  )
  const hasCatalogFilters = activeUse !== 'Tất cả' || search.trim() ||
    Object.keys(defaultCatalogFilters).some((field) => catalogFilters[field] !== defaultCatalogFilters[field])

  const resetCatalogFilters = (filters = defaultCatalogFilters) => {
    setLimit(pageSize)
    setCatalogFilters(filters)
    setSearch('')
    setActiveUse('Tất cả')
  }

  const openCatalog = (event, filters) => {
    event.preventDefault()
    resetCatalogFilters({ ...defaultCatalogFilters, ...filters })
    if (screen !== 'home') {
      pendingCatalogScroll.current = true
      setScreen('home')
    } else {
      scrollToCatalog()
    }
  }

  const showCatalog = () => {
    if (screen === 'home') {
      scrollToCatalog()
    } else {
      pendingCatalogScroll.current = true
      setScreen('home')
    }
  }

  const updateCatalogFilter = (event) => {
    const { name, value } = event.target
    setLimit(pageSize)
    setCatalogFilters((current) => ({ ...current, [name]: value }))
  }

  useEffect(() => {
    const searchKeyword = search.trim()
    if (!searchKeyword) return undefined

    const timeoutId = window.setTimeout(() => {
      trackBehavior({
        eventType: 'search',
        searchKeyword,
        source: 'search',
      })
    }, 500)

    return () => window.clearTimeout(timeoutId)
  }, [search, trackBehavior])

  const currentSource = suggested ? 'recommendation' : search.trim()
    ? 'search'
    : hasCatalogFilters
      ? 'category'
      : 'homepage'

  const openProduct = (product, source = currentSource) => {
    if (screen === 'home') {
      lastPosition.current = { top: window.scrollY }
    }
    const model = driftIndex(product.image)
    if (model >= 0) setShopTheme(model)
    setSelectedProduct(product)
    setScreen('product')
    trackBehavior({
      eventType: 'view_product',
      product: product.id,
      source,
    })
  }

  const toggleFavorite = (product, source = currentSource) => {
    const wasFavorite = favorites.includes(product.id)
    setFavorites((current) =>
      current.includes(product.id)
        ? current.filter((id) => id !== product.id)
        : [...current, product.id],
    )
    trackBehavior({
      eventType: wasFavorite ? 'remove_from_favorite' : 'add_to_favorite',
      product: product.id,
      source,
    })
  }

  const sendChatMessage = (text) => {
    const question = screen === 'product' && selectedProduct && /(?:đôi|mẫu) (?:này|đó)/iu.test(text)
      ? `${selectedProduct.name} ${text}` : text
    setChat((current) => {
      const { criteria, response } = answerShoeQuestion(question, products, current.criteria)
      return { criteria, messages: [...current.messages, { from: 'user', text }, { from: 'assistant', ...response }] }
    })
  }

  if (screen === 'home' && productsLoading && !products.length) {
    return <div className="drift" role="status" style={{display:'grid', placeItems:'center'}}>Đang tải bộ sưu tập BƯỚC…</div>
  }
  const themeProduct = aero.find(item => driftIndex(item.image) === shopTheme)
  const artwork = <AeroArt product={themeProduct ?? aero[0]} products={aero} onTheme={setShopTheme} />
  const hasShowcase = screen === 'home' && aero.length > 0
  const goShopping = () => {
    if (window.location.hash !== '#shop') window.location.hash = 'shop'
    else shopStart.current?.scrollIntoView()
  }

  const preferenceProfile = recommendationData.preferenceProfile
  const preferenceHighlights = [
    ...(preferenceProfile?.categories || []),
    ...(preferenceProfile?.brands || []),
    ...(preferenceProfile?.audiences || []).map((audience) => ({
      men: 'Nam',
      women: 'Nữ',
      unisex: 'Unisex',
    })[audience] || audience),
  ]

  return (
    <div data-theme={shopTheme} data-screen={screen} className={`storefront ${screen === 'home' ? 'storefront-home' : 'journey'}`}>
      {hasShowcase && (
        <Drift initialId={themeProduct?.id} products={aero} favorites={favorites} user={user} cart={cart}
          onTheme={setShopTheme} onVisible={setHeroVisible} onShop={goShopping}
          onAccount={() => openProtectedScreen('account')}
          onCart={() => openProtectedScreen('cart')}
          onDetails={product => openProduct(product, 'homepage')}
          onFavorite={(product) => toggleFavorite(product, 'homepage')}
          onAdd={addToCart} />
      )}
      {screen === 'home' && !hasShowcase && <div className="announcement">
        <span>GIAO HÀNG TOÀN QUỐC</span>
        <span className="announcement-divider">✳</span>
        <span>ĐỔI SIZE MIỄN PHÍ TRONG 30 NGÀY</span>
      </div>}

      <div ref={shopStart} id="shop" />
      <header className="site-header">
        <div className="site-header-inner">
          <a className="brand" href="#home" onClick={openHome} aria-label="Bước - trang chủ">
            <img className="brand-mark" src={`${import.meta.env.BASE_URL}buoc.svg`} alt="" />
            <span>BƯỚC<span className="brand-period">.</span></span>
          </a>
          <nav className="main-nav" aria-label="Danh mục chính">
            <a href="#products" onClick={(event) => openCatalog(event, { audience: 'men' })}>Giày nam</a>
            <a href="#products" onClick={(event) => openCatalog(event, { audience: 'women' })}>Giày nữ</a>
            <a href="#products" onClick={(event) => openCatalog(event, { category: 'Giày chạy bộ' })}>Chạy bộ</a>
            <a href="#products" onClick={openCatalog}>Bộ sưu tập</a>
          </nav>
          <form className="search-box" role="search" onSubmit={(event) => {
            event.preventDefault()
            showCatalog()
          }}>
            <input
              type="search"
              aria-label="Tìm giày"
              placeholder="Tìm đôi giày của bạn..."
              value={search}
              onChange={(event) => {
                setLimit(pageSize)
                if (suggested) setActiveUse('Tất cả')
                setSearch(event.target.value)
              }}
            />
            <button type="submit" aria-label="Đến danh mục tìm kiếm"><Icon name="search" size={18} /></button>
          </form>
          <div className="header-actions">
            <button type="button" className="icon-button account-button" aria-label="Tài khoản" title={user ? `Tài khoản ${user.fullName || user.email}` : 'Đăng nhập / tài khoản'} onClick={() => openProtectedScreen('account')}>
              <Icon name="user" />
            </button>
            {user?.role === 'admin' && <button type="button" className="header-admin-button" onClick={() => openProtectedScreen('admin')}>Quản trị</button>}
            <button type="button" className="icon-button cart-button" aria-label={`Giỏ hàng, ${user ? cartCount : 0} sản phẩm`} title={user ? 'Giỏ hàng' : 'Đăng nhập để xem giỏ hàng'} onClick={() => openProtectedScreen('cart')}>
              <Icon name="bag" />
              <span className="cart-count">{cartCount}</span>
            </button>
          </div>
        </div>
      </header>

      {screen === 'home' ? (
      <>
      <main id={hasShowcase ? undefined : 'home'}>
        {!hasShowcase && <HeroCarousel products={products} onOpenProduct={openProduct} onCatalog={openCatalog} />}
        <section className="products-section" id="products" ref={catalogSection}>
          <div className="products-heading">
            <div>
              <span className="products-kicker">BƯỚC / BỘ SƯU TẬP</span>
              <h2>Khám phá giày</h2>
            </div>
            <button className="filter-toggle" type="button" aria-controls="shop-filters" aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen(open => !open)}>
              <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M2 7h5m5 0h10M2 17h10m5 0h5"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/>
              </svg>Bộ lọc
            </button>
          </div>
          <div className="shop-options">
            <div className="shop-tabs" role="group" aria-label="Chọn nhóm giày">
              {['Tất cả', ...(hasShowcase ? ['Aero'] : []), ...useCases, suggestedTab].map(label =>
                <button type="button" key={label} aria-pressed={activeUse === label} onClick={() => {
                  setLimit(pageSize)
                  setActiveUse(label)
                }}>
                  {label === suggestedTab && <Icon name="sparkle" size={16} />}{label}
                </button>
              )}
            </div>
            {hasCatalogFilters && (
              <button type="button" className="text-link text-button" onClick={() => resetCatalogFilters()}>
                Xóa bộ lọc
              </button>
            )}
          </div>
          <fieldset id="shop-filters" hidden={!filtersOpen} className="catalog-filters" disabled={productsLoading || Boolean(productsError)}>
            <legend>Lọc và sắp xếp</legend>
            <label>Đối tượng
              <select name="audience" value={catalogFilters.audience} onChange={updateCatalogFilter}>
                <option value="">Tất cả</option>
                {catalogAudiences.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label>Loại giày
              <select name="category" value={catalogFilters.category} onChange={updateCatalogFilter}>
                <option value="">Tất cả</option>
                {catalogFilters.category && !catalogCategories.includes(catalogFilters.category) &&
                  <option value={catalogFilters.category}>{catalogFilters.category}</option>}
                {catalogCategories.map((category) => <option key={category}>{category}</option>)}
              </select>
            </label>
            <label>Size còn hàng
              <select name="size" value={catalogFilters.size} onChange={updateCatalogFilter}>
                <option value="">Tất cả</option>
                {catalogFilters.size && !catalogSizes.includes(catalogFilters.size) &&
                  <option value={catalogFilters.size}>{catalogFilters.size} · Hết hàng</option>}
                {catalogSizes.map((size) => <option key={size}>{size}</option>)}
              </select>
            </label>
            <label>Giá từ (₫)
              <input name="minPrice" type="number" min="0" step="any" inputMode="numeric" placeholder="Bất kỳ"
                value={catalogFilters.minPrice} onChange={updateCatalogFilter} aria-invalid={invalidPrice}
                aria-describedby={invalidPrice ? 'catalog-price-error' : undefined} />
            </label>
            <label>Giá đến (₫)
              <input name="maxPrice" type="number" min="0" step="any" inputMode="numeric" placeholder="Bất kỳ"
                value={catalogFilters.maxPrice} onChange={updateCatalogFilter} aria-invalid={invalidPrice}
                aria-describedby={invalidPrice ? 'catalog-price-error' : undefined} />
            </label>
            <label>Sắp xếp
              <select name="sort" value={catalogFilters.sort} onChange={updateCatalogFilter}>
                <option value="newest">Mới nhất</option>
                <option value="price-asc">Giá thấp đến cao</option>
                <option value="price-desc">Giá cao đến thấp</option>
              </select>
            </label>
          </fieldset>
          {suggested && (
            <details className="suggestion-info">
              <summary>Vì sao có những gợi ý này?</summary>
              <div className="recommendation-intro">
                <p>
                  {recommendationData.personalized
                    ? 'Gợi ý dựa trên tương tác gần đây của bạn và các sản phẩm tương tự.'
                    : 'Khám phá các mẫu giày theo đánh giá và đặc điểm sản phẩm.'}
                </p>
                {preferenceProfile?.positiveInteractionCount > 0 && preferenceHighlights.length > 0 && (
                  <p>
                    {preferenceProfile.positiveInteractionCount < 3
                      ? 'Suy đoán ban đầu về sở thích: '
                      : 'Sở thích gần đây: '}
                    {preferenceHighlights.join(' · ')}
                    {preferenceProfile.averagePrice
                      ? ` · Mức giá tham khảo ${formatPrice(preferenceProfile.averagePrice)}`
                      : ''}
                  </p>
                )}
                {preferenceProfile?.negativeInteractionCount > 0 && (
                  <p>Đã giảm ưu tiên các sản phẩm tương tự những món bạn bỏ khỏi giỏ hoặc yêu thích.</p>
                )}
              </div>
            </details>
          )}
          {invalidPrice ? (
            <p className="catalog-price-error" id="catalog-price-error" role="alert">
              Nhập giá không âm và giá tối đa lớn hơn hoặc bằng giá tối thiểu.
            </p>
          ) : !productsLoading && !productsError && !(suggested && (recommendationsLoading || recommendationsError)) && (
            <p className="catalog-result-count" role="status">{visibleProducts.length} sản phẩm</p>
          )}
          {productsLoading ? (
            <div className="empty-search" role="status">
              <strong>Đang tải sản phẩm...</strong>
            </div>
          ) : productsError ? (
            <div className="empty-search" role="alert">
              <strong>Không tải được sản phẩm từ máy chủ</strong>
              <p>{productsError}. Hãy kiểm tra backend và SQL Server đang chạy.</p>
              <button
                type="button"
                onClick={() => {
                  setProductsError('')
                  void loadProducts()
                }}
              >
                Thử tải lại
              </button>
            </div>
          ) : suggested && recommendationsLoading ? (
            <p className="recommendation-status" role="status">Đang tìm đôi giày phù hợp…</p>
          ) : suggested && recommendationsError ? (
            <div className="recommendation-error" role="alert">
              <span>{recommendationsError}</span>
              <button
                type="button"
                onClick={() => {
                  setRecommendationsError('')
                  setRecommendationsLoaded(false)
                  void loadRecommendations(getOrCreateSessionId())
                    .catch((error) => {
                      console.error('Không thể tải lại gợi ý sản phẩm:', error)
                    })
                }}
              >
                Thử lại
              </button>
            </div>
          ) : invalidPrice ? null : visibleProducts.length ? (
            <>
            <div className="product-grid">
              {visibleProducts.slice(0, limit).map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isFavorite={favorites.includes(product.id)}
                  onToggleFavorite={toggleFavorite}
                  onOpen={openProduct}
                />
              ))}
            </div>
            {visibleProducts.length > limit && (
              <button type="button" className="more-shoes" onClick={() => setLimit(n => n + pageSize)}>
                Xem thêm {Math.min(pageSize, visibleProducts.length - limit)} đôi <span aria-hidden="true">↓</span>
              </button>
            )}
            </>
          ) : (
            <div className="empty-search">
              <span>⌕</span>
              <strong>{products.length ? 'Chưa tìm thấy đôi giày phù hợp' : 'Cửa hàng chưa có sản phẩm'}</strong>
              {products.length > 0 && <p>Thử đổi size, khoảng giá hoặc từ khóa.</p>}
            </div>
          )}
        </section>

        <section className="benefit-strip" aria-label="Quyền lợi">
          <div><span className="benefit-icon">↗</span><span><strong>Giao hàng nhanh</strong><small>Nhận hàng trong 2–4 ngày</small></span></div>
          <div><span className="benefit-icon">↺</span><span><strong>Đổi size dễ dàng</strong><small>Miễn phí trong 30 ngày</small></span></div>
          <div><span className="benefit-icon">✓</span><span><strong>Cam kết chính hãng</strong><small>An tâm trên từng bước chân</small></span></div>
          <div><span className="benefit-icon">♡</span><span><strong>Tư vấn tận tâm</strong><small>Luôn có người đồng hành</small></span></div>
        </section>

      </main>
      </>
      ) : screen === 'product' ? (
        <ProductDetailScreen key={selectedProduct?.id} product={selectedProduct} onBack={() => {
          restorePosition.current = true
          setScreen('home')
        }} onAdd={addToCart} />
      ) : screen === 'cart' ? (
        user ? <CartScreen cart={cart} onBack={() => setScreen('home')} onCheckout={startCheckout} onQuantity={changeCartQuantity}
          onRemove={(item) => changeCartQuantity(item, 0)} />
          : <AuthScreen artwork={artwork} mode={authMode} onMode={(mode) => { setAuthMode(mode); setAuthError('') }} onBack={() => setScreen('home')}
            onSubmit={handleAuthSubmit} loading={authLoading} error={authError} />
      ) : screen === 'auth' ? (
        <AuthScreen artwork={artwork} mode={authMode} onMode={(mode) => { setAuthMode(mode); setAuthError('') }} onBack={() => setScreen('home')}
          onSubmit={handleAuthSubmit} loading={authLoading} error={authError} />
      ) : screen === 'checkout' ? (
        !authChecked ? <main className="shop-page"><p role="status">Đang xác thực tài khoản…</p></main>
          : user ? <CheckoutScreen cart={cart} user={user} initialValues={checkoutInitialValues || savedAddress} addressLoading={addressLoading} addressError={addressError} onBack={() => setScreen('cart')} onSubmit={submitOrder} loading={checkoutLoading} error={checkoutError} />
            : <AuthScreen artwork={artwork} mode={authMode} onMode={(mode) => { setAuthMode(mode); setAuthError('') }} onBack={() => setScreen('cart')}
              onSubmit={handleAuthSubmit} loading={authLoading} error={authError} />
      ) : screen === 'success' ? (
        <SuccessScreen artwork={artwork} order={successOrder} onHome={() => setScreen('home')} onOrders={() => openProtectedScreen('account')} />
      ) : screen === 'account' ? (
        user ? <AccountScreen artwork={artwork} user={user} orders={orders} loading={ordersLoading} error={ordersError} onBack={() => setScreen('home')} onReload={() => loadOrders()} onLogout={logout} onAdmin={() => openProtectedScreen('admin')} onCancelOrder={cancelOrder} />
          : <AuthScreen artwork={artwork} mode={authMode} onMode={(mode) => setAuthMode(mode)} onBack={() => setScreen('home')} onSubmit={handleAuthSubmit} loading={authLoading} error={authError} />
      ) : screen === 'admin' ? (
        user?.role === 'admin' ? <AdminScreen artwork={artwork} user={user} products={products} orders={adminOrders} behaviorData={adminBehaviorData} behaviorLoading={adminBehaviorLoading} error={adminError} onBack={() => setScreen('home')}
          onReload={loadAdminData} onRefreshBehavior={loadAdminBehaviorData} onSaveProduct={saveProduct} onDeleteProduct={deleteProduct} />
          : <AuthScreen artwork={artwork} mode={authMode} onMode={(mode) => setAuthMode(mode)} onBack={() => setScreen('home')} onSubmit={handleAuthSubmit} loading={authLoading} error={authError} />
      ) : null}

      {((screen === 'home' && (!hasShowcase || !heroVisible || chatOpen)) || screen === 'product') && (
        <>
          <button
            type="button"
            className={`chat-launcher ${chatOpen ? 'is-open' : ''}`}
            onClick={() => setChatOpen((open) => !open)}
            aria-label={chatOpen ? 'Đóng trợ lý chọn giày' : 'Mở trợ lý chọn giày'}
            aria-expanded={chatOpen}
            aria-controls={chatOpen ? 'shoe-chat' : undefined}
          >
            <Icon name={chatOpen ? 'close' : 'chat'} size={22} />
            {!chatOpen && <span>Trợ lý chọn giày</span>}
          </button>
          {chatOpen && (
            <ChatPanel
              messages={chat.messages}
              products={products}
              onSend={sendChatMessage}
              onReset={() => setChat(initialChat)}
              onClose={() => setChatOpen(false)}
              onOpenProduct={(product) => { setChatOpen(false); openProduct(product, 'recommendation') }}
              onOpenOrders={() => { setChatOpen(false); openProtectedScreen('account') }}
            />
          )}
        </>
      )}
      <footer className="site-footer">
        <a className="brand footer-brand" href="#home" onClick={openHome}>
          <img className="brand-mark" src={`${import.meta.env.BASE_URL}buoc.svg`} alt="" /><span>BƯỚC<span className="brand-period">.</span></span>
        </a>
        <span>© 2026 BƯỚC footwear</span>
      </footer>
      {typeof notice === 'string' && notice && <div className="toast" role="status">{notice}</div>}
      {notice?.item && notice.screen === screen && (
        <CartFeedback key={notice.id} item={notice.item} count={cartCount} screen={screen}
          onClose={closeFeedback} onView={() => { closeFeedback(); openProtectedScreen('cart') }} />
      )}
    </div>
  )
}

export default App
