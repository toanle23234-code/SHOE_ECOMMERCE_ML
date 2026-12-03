import { useEffect, useMemo, useState } from 'react'
import './App.css'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'
const useCases = ['Tất cả', 'Chạy bộ', 'Đi làm', 'Đi dạo']
const categoryUses = {
  'Giày chạy bộ': ['Chạy bộ', 'Đi dạo'],
  'Giày thể thao': ['Chạy bộ', 'Đi dạo'],
  Sneaker: ['Đi làm', 'Đi dạo'],
  'Giày thời trang': ['Đi làm', 'Đi dạo'],
  'Giày đá bóng': ['Đi dạo'],
}
const imageThemes = ['sand', 'blue', 'coral', 'lilac']

const mapProduct = (product, index) => {
  const salePrice =
    product.salePrice === null || product.salePrice === undefined
      ? null
      : Number(product.salePrice)

  return {
    id: product.ProductId ?? product._id,
    name: product.name,
    category: product.category,
    description: product.description || '',
    price: salePrice ?? Number(product.price),
    oldPrice: salePrice === null ? null : Number(product.price),
    badge: salePrice === null ? null : 'ƯU ĐÃI',
    rating: Number(product.ratingAverage) || 0,
    reviews: Number(product.ratingCount) || 0,
    image: product.images?.[0] || '',
    color: imageThemes[index % imageThemes.length],
    uses: categoryUses[product.category] || ['Đi dạo'],
  }
}

const fetchProductsFromApi = async () => {
  const response = await fetch(`${API_BASE_URL}/api/products?limit=100`)
  const result = await response.json()
  if (!response.ok || !result.success || !Array.isArray(result.products)) {
    throw new Error(result.message || 'Không thể tải danh sách sản phẩm.')
  }
  return result.products.map(mapProduct)
}

const formatPrice = (price) =>
  new Intl.NumberFormat('vi-VN').format(price) + '₫'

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

function ProductCard({ product, isFavorite, onToggleFavorite, onAddToCart }) {
  return (
    <article className="product-card">
      <div className={`product-image ${product.color}`}>
        {product.image && (
          <img src={product.image} alt={`Giày ${product.name}`} loading="lazy" />
        )}
        {product.badge && <span className="product-badge">{product.badge}</span>}
        <button
          type="button"
          className={`favorite-button ${isFavorite ? 'is-favorite' : ''}`}
          onClick={() => onToggleFavorite(product.id)}
          aria-label={isFavorite ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'}
        >
          <Icon name="heart" size={19} />
        </button>
        <span className="match-chip">
          <Icon name="sparkle" size={13} />
          {product.category}
        </span>
      </div>
      <div className="product-info">
        <div className="product-category">{product.category}</div>
        <h3>{product.name}</h3>
        <p>{product.description}</p>
        {product.reviews > 0 ? (
          <div className="product-rating">
            <span aria-label={`${product.rating} trên 5 sao`}>★ {product.rating.toFixed(1)}</span>
            <span>({product.reviews} đánh giá)</span>
          </div>
        ) : (
          <div className="product-rating no-reviews">Chưa có đánh giá</div>
        )}
        <div className="product-buy-row">
          <div className="product-prices">
            <strong>{formatPrice(product.price)}</strong>
            {product.oldPrice && <del>{formatPrice(product.oldPrice)}</del>}
          </div>
          <button
            type="button"
            className="add-button"
            onClick={() => onAddToCart(product)}
            aria-label={`Thêm ${product.name} vào giỏ`}
          >
            +
          </button>
        </div>
      </div>
    </article>
  )
}

function ChatPanel({ messages, onSend, onClose }) {
  const [draft, setDraft] = useState('')

  const sendMessage = (message = draft) => {
    const text = message.trim()
    if (!text) return
    onSend(text)
    setDraft('')
  }

  return (
    <section className="chat-panel" aria-label="Trợ lý chọn giày">
      <header className="chat-header">
        <div className="chat-avatar">
          <Icon name="sparkle" size={19} />
        </div>
        <div>
          <strong>Trợ lý chọn giày</strong>
          <span><i /> Đang sẵn sàng · Bản demo</span>
        </div>
        <button type="button" className="chat-close" onClick={onClose} aria-label="Đóng chat">
          <Icon name="close" size={19} />
        </button>
      </header>
      <div className="chat-messages" aria-live="polite">
        {messages.map((message, index) => (
          <div className={`chat-message ${message.from}`} key={`${message.from}-${index}`}>
            {message.text}
          </div>
        ))}
        {messages.length === 1 && (
          <div className="chat-suggestions">
            {['Tư vấn giày chạy bộ', 'Giày đi làm êm chân'].map((prompt) => (
              <button type="button" key={prompt} onClick={() => sendMessage(prompt)}>
                {prompt}
              </button>
            ))}
          </div>
        )}
      </div>
      <form
        className="chat-input-row"
        onSubmit={(event) => {
          event.preventDefault()
          sendMessage()
        }}
      >
        <input
          aria-label="Nhập câu hỏi"
          placeholder="Bạn đang tìm đôi giày nào?"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button type="submit" aria-label="Gửi tin nhắn" disabled={!draft.trim()}>
          <Icon name="send" size={17} />
        </button>
      </form>
      <p className="chat-disclaimer">Giao diện minh họa — chưa kết nối mô hình AI.</p>
    </section>
  )
}

function App() {
  const [products, setProducts] = useState([])
  const [productsLoading, setProductsLoading] = useState(true)
  const [productsError, setProductsError] = useState('')
  const [activeUse, setActiveUse] = useState('Tất cả')
  const [search, setSearch] = useState('')
  const [favorites, setFavorites] = useState([])
  const [cartCount, setCartCount] = useState(0)
  const [chatOpen, setChatOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const [messages, setMessages] = useState([
    {
      from: 'assistant',
      text: 'Chào bạn! Mình có thể giúp chọn giày theo mục đích sử dụng, phong cách hoặc ngân sách.',
    },
  ])

  useEffect(() => {
    let active = true
    fetchProductsFromApi()
      .then((loadedProducts) => {
        if (active) setProducts(loadedProducts)
      })
      .catch((error) => {
        if (active) {
          setProductsError(
            error instanceof Error ? error.message : 'Không thể kết nối máy chủ.',
          )
        }
      })
      .finally(() => {
        if (active) setProductsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const loadProducts = async () => {
    setProductsLoading(true)
    setProductsError('')
    try {
      setProducts(await fetchProductsFromApi())
    } catch (error) {
      setProductsError(
        error instanceof Error ? error.message : 'Không thể kết nối máy chủ.',
      )
    } finally {
      setProductsLoading(false)
    }
  }

  const visibleProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('vi')
    return products.filter((product) => {
      const matchesUse =
        activeUse === 'Tất cả' || product.uses.includes(activeUse)
      const matchesSearch =
        !query ||
        `${product.name} ${product.category} ${product.description}`
          .toLocaleLowerCase('vi')
          .includes(query)
      return matchesUse && matchesSearch
    })
  }, [activeUse, products, search])

  const toggleFavorite = (productId) => {
    setFavorites((current) =>
      current.includes(productId)
        ? current.filter((id) => id !== productId)
        : [...current, productId],
    )
  }

  const addToCart = (product) => {
    setCartCount((count) => count + 1)
    setNotice(`${product.name} đã được thêm vào giỏ`)
    window.setTimeout(() => setNotice(''), 2600)
  }

  const sendChatMessage = (text) => {
    const normalized = text.toLocaleLowerCase('vi')
    let reply =
      'Bạn có thể cho mình biết mục đích sử dụng hoặc ngân sách để mình gợi ý sát hơn nhé!'

    if (normalized.includes('chạy')) {
      reply = 'Nếu bạn thường chạy bộ, Cloud Runner 02 là lựa chọn nhẹ và êm. Trong bản demo này, đôi giày đạt 98% phù hợp.'
    } else if (normalized.includes('làm')) {
      reply = 'Để đi làm cả ngày, bạn có thể xem Daily Form hoặc Everyday Court — thiết kế gọn và dễ phối đồ.'
    } else if (normalized.includes('giá') || normalized.includes('ngân sách')) {
      reply = 'Các mẫu đang hiển thị có giá từ 1.450.000₫. Bạn có thể dùng ô tìm kiếm để lọc tên hoặc dòng giày.'
    } else if (normalized.includes('chào')) {
      reply = 'Chào bạn! Bạn muốn tìm giày chạy bộ, đi làm hay đi dạo?'
    }

    setMessages((current) => [
      ...current,
      { from: 'user', text },
      { from: 'assistant', text: reply },
    ])
  }

  return (
    <div className="storefront">
      <div className="announcement">
        <span>GIAO HÀNG TOÀN QUỐC</span>
        <span className="announcement-divider">✳</span>
        <span>ĐỔI SIZE MIỄN PHÍ TRONG 30 NGÀY</span>
      </div>

      <header className="site-header">
        <a className="brand" href="#home" aria-label="Bước - trang chủ">
          <span className="brand-mark">B</span>
          <span>BƯỚC<span className="brand-period">.</span></span>
        </a>
        <nav className="main-nav" aria-label="Danh mục chính">
          <a href="#products">Giày nam</a>
          <a href="#products">Giày nữ</a>
          <a href="#recommendations">Chạy bộ</a>
          <a href="#products">Bộ sưu tập</a>
        </nav>
        <label className="search-box">
          <Icon name="search" size={18} />
          <input
            aria-label="Tìm giày"
            placeholder="Tìm đôi giày của bạn..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <kbd>⌘ K</kbd>
        </label>
        <div className="header-actions">
          <button type="button" className="icon-button account-button" aria-label="Tài khoản">
            <Icon name="user" />
          </button>
          <button type="button" className="icon-button cart-button" aria-label={`Giỏ hàng, ${cartCount} sản phẩm`}>
            <Icon name="bag" />
            <span className="cart-count">{cartCount}</span>
          </button>
        </div>
      </header>

      <main id="home">
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow"><span /> BỘ SƯU TẬP MỚI · 2026</div>
            <h1>ĐI ĐÚNG GU.<br /><em>BƯỚC ĐÚNG NHỊP.</em></h1>
            <p>
              Tìm đôi giày khiến mỗi hành trình của bạn trở nên nhẹ nhàng và
              nhiều cảm hứng hơn.
            </p>
            <div className="hero-actions">
              <a className="primary-button" href="#products">
                Khám phá ngay <Icon name="arrow" size={17} />
              </a>
              <span className="hero-note"><Icon name="check" size={15} /> Freeship đơn từ 1 triệu</span>
            </div>
            <div className="hero-social-proof">
              <div className="avatar-stack" aria-hidden="true">
                <span>H</span><span>M</span><span>A</span><span>+</span>
              </div>
              <span><strong>2.400+</strong> khách hàng đã tìm được đôi giày hợp gu</span>
            </div>
          </div>
          <div className="hero-visual">
            <div className="hero-shape" />
            <img
              className="hero-shoe"
              src="https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1200&q=90"
              alt="Giày thể thao màu đỏ trong bộ sưu tập mới"
            />
            <div className="hero-floating-card">
              <span className="floating-icon"><Icon name="sparkle" size={17} /></span>
              <span><strong>Gợi ý dành riêng cho bạn</strong><small>Khám phá theo phong cách</small></span>
              <span className="floating-arrow"><Icon name="arrow" size={16} /></span>
            </div>
            <div className="hero-index">01 <span>/ 04</span></div>
          </div>
          <div className="hero-side-label">MOVE YOUR WAY — 2026</div>
        </section>

        <section className="benefit-strip" aria-label="Quyền lợi">
          <div><span className="benefit-icon">↗</span><span><strong>Giao hàng nhanh</strong><small>Nhận hàng trong 2–4 ngày</small></span></div>
          <div><span className="benefit-icon">↺</span><span><strong>Đổi size dễ dàng</strong><small>Miễn phí trong 30 ngày</small></span></div>
          <div><span className="benefit-icon">✓</span><span><strong>Cam kết chính hãng</strong><small>An tâm trên từng bước chân</small></span></div>
          <div><span className="benefit-icon">♡</span><span><strong>Tư vấn tận tâm</strong><small>Luôn có người đồng hành</small></span></div>
        </section>

        <section className="recommendation-section" id="recommendations">
          <div className="section-heading">
            <div>
              <div className="eyebrow"><Icon name="sparkle" size={15} /> GỢI Ý THEO NHU CẦU · AI CHƯA KẾT NỐI</div>
              <h2>Mỗi hành trình, <em>một đôi giày.</em></h2>
              <p>Chọn mục đích sử dụng để lọc sản phẩm từ cửa hàng.</p>
            </div>
            <span className="demo-tag">TRẢI NGHIỆM BẢN DEMO</span>
          </div>
          <div className="use-case-tabs" role="tablist" aria-label="Mục đích sử dụng">
            {useCases.map((useCase) => (
              <button
                type="button"
                role="tab"
                aria-selected={activeUse === useCase}
                className={activeUse === useCase ? 'active' : ''}
                key={useCase}
                onClick={() => setActiveUse(useCase)}
              >
                {useCase === 'Tất cả'
                  ? '▦'
                  : useCase === 'Chạy bộ'
                    ? '↗'
                    : useCase === 'Đi làm'
                      ? '◷'
                      : '✳'}{' '}
                {useCase}
              </button>
            ))}
            <div className="ai-insight">
              <Icon name="sparkle" size={16} />
              <span>
                {activeUse === 'Tất cả' ? (
                  'Đang hiển thị toàn bộ sản phẩm từ SQL Server'
                ) : (
                  <>Đang lọc theo nhu cầu: <strong>{activeUse.toLocaleLowerCase('vi')}</strong></>
                )}
              </span>
            </div>
          </div>
        </section>

        <section className="products-section" id="products">
          <div className="products-heading">
            <div>
              <span className="products-kicker">DANH MỤC SẢN PHẨM</span>
              <h2>Những đôi giày đáng thử <span>✳</span></h2>
            </div>
            <button type="button" className="text-link text-button" onClick={() => setActiveUse('Tất cả')}>
              Xem tất cả <Icon name="arrow" size={16} />
            </button>
          </div>
          <p className="catalog-note">Danh sách, giá và hình ảnh đang lấy từ SQL Server; mẫu sản phẩm demo cần được thay bằng dữ liệu cửa hàng thực tế.</p>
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
          ) : visibleProducts.length ? (
            <div className="product-grid">
              {visibleProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isFavorite={favorites.includes(product.id)}
                  onToggleFavorite={toggleFavorite}
                  onAddToCart={addToCart}
                />
              ))}
            </div>
          ) : (
            <div className="empty-search">
              <span>⌕</span>
              <strong>{products.length ? 'Chưa tìm thấy đôi giày phù hợp' : 'Chưa có sản phẩm trong SQL Server'}</strong>
              <p>{products.length ? 'Thử từ khóa khác hoặc chọn mục đích sử dụng khác.' : 'Thêm sản phẩm vào bảng Products để hiển thị tại đây.'}</p>
              {products.length > 0 && (
                <button type="button" onClick={() => { setSearch(''); setActiveUse('Tất cả') }}>Xóa bộ lọc</button>
              )}
            </div>
          )}
        </section>

        <section className="style-cta">
          <div className="style-cta-mark"><Icon name="sparkle" size={21} /></div>
          <div>
            <span>CHỌN GIÀY KHÔNG CÒN KHÓ</span>
            <h2>Chưa biết đôi nào hợp với mình?</h2>
            <p>Trò chuyện với Bước AI để tìm lựa chọn phù hợp với bạn.</p>
          </div>
          <button type="button" className="light-button" onClick={() => setChatOpen(true)}>
            Hỏi Bước AI <Icon name="arrow" size={17} />
          </button>
          <div className="cta-decoration">BƯỚC.</div>
        </section>
      </main>

      <footer className="site-footer">
        <a className="brand footer-brand" href="#home"><span className="brand-mark">B</span><span>BƯỚC<span className="brand-period">.</span></span></a>
        <p>Mỗi bước chân, một câu chuyện của riêng bạn.</p>
        <span>© 2026 BƯỚC footwear · Giao diện mockup</span>
      </footer>

      <button
        type="button"
        className={`chat-launcher ${chatOpen ? 'is-open' : ''}`}
        onClick={() => setChatOpen((open) => !open)}
        aria-label={chatOpen ? 'Đóng trợ lý' : 'Mở trợ lý chọn giày'}
      >
        <Icon name={chatOpen ? 'close' : 'chat'} size={22} />
        {!chatOpen && <span>Hỏi Bước AI</span>}
      </button>

      {chatOpen && (
        <ChatPanel
          messages={messages}
          onSend={sendChatMessage}
          onClose={() => setChatOpen(false)}
        />
      )}

      {notice && <div className="toast" role="status">{notice}</div>}
    </div>
  )
}

export default App
