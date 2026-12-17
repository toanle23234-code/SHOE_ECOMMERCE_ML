import ProductPhoto from './ProductPhoto'
import { driftIndex } from './driftModels'
import { useEffect, useRef, useState } from 'react'
import { catalogAudiences } from './catalog'
import { getProductPhotos } from './productGallery'

const money = (value) => new Intl.NumberFormat('vi-VN').format(Number(value) || 0) + '₫'
const behaviorLabels = {
  page_view: 'Xem trang',
  search: 'Tìm kiếm',
  view_product: 'Xem sản phẩm',
  add_to_cart: 'Thêm vào giỏ',
  remove_from_cart: 'Bỏ khỏi giỏ',
  add_to_favorite: 'Yêu thích',
  remove_from_favorite: 'Bỏ yêu thích',
  checkout: 'Bắt đầu thanh toán',
  purchase: 'Tạo đơn hàng',
}
const formatDateTime = (value) => value
  ? new Date(value).toLocaleString('vi-VN')
  : '—'
const formatCount = (value) => new Intl.NumberFormat('vi-VN').format(Number(value) || 0)
const getInitials = (value) => String(value || 'B')
  .trim()
  .split(/\s+/)
  .slice(-2)
  .map((part) => part[0])
  .join('')
  .toLocaleUpperCase('vi')
const orderStatusLabels = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  PROCESSING: 'Đang chuẩn bị',
  SHIPPED: 'Đang giao',
  DELIVERED: 'Đã giao',
  CANCELLED: 'Đã hủy',
}

const colorSwatch = (color) => {
  const name = String(color || '').toLocaleLowerCase('vi')
  const aeroColors = { 'xanh neon': '#b5e638', 'xanh navy': '#243059', 'cam đất': '#d75b24', 'tím nhạt': '#b8a4ed',
    'xanh ô liu': '#747537', 'đỏ rượu': '#862e48', 'xám băng': '#bbcadc', 'đỏ san hô': '#eb7366' }
  if (Object.hasOwn(aeroColors, name)) return aeroColors[name]
  if (name.includes('đen')) return '#28312c'
  if (name.includes('trắng')) return '#fff'
  if (name.includes('rêu')) return '#63764d'
  if (name.includes('xanh')) return '#5b8b9b'
  if (name.includes('đỏ')) return '#bd5546'
  if (name.includes('nâu')) return '#806047'
  if (name.includes('xám')) return '#929a97'
  if (name.includes('vàng')) return '#d1ae3f'
  if (name.includes('hồng')) return '#d58ea1'
  if (name.includes('be')) return '#d7c4a4'
  return '#a5b47a'
}

const purchaseSteps = ['Giỏ hàng', 'Thanh toán', 'Hoàn tất']
const deliverySteps = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED']

function Steps({ labels, current, title }) {
  if (current < 0) return null
  return (
    <ol className="journey-steps" aria-label={title}>
      {labels.map((label, index) => (
        <li key={label} aria-current={index === current ? 'step' : undefined}
          className={index < current ? 'passed' : undefined}>
          <b aria-hidden="true">{index < current ? '✓' : index + 1}</b>
          <span>{label}</span>
        </li>
      ))}
    </ol>
  )
}

export function AeroArt({ product, products, onTheme }) {
  if (!product) return null
  const index = products.indexOf(product)
  const change = (direction) => {
    const next = products[(index + direction + products.length) % products.length]
    onTheme(driftIndex(next.image))
  }
  return (
    <div className="journey-art">
      <strong aria-hidden="true">BƯỚC</strong>
      <ProductPhoto key={product.id} src={product.image} alt="" />
      <div className="art-switch">
        <button type="button" aria-label="Phối màu giao diện trước" onClick={() => change(-1)}>←</button>
        <span aria-live="polite"><b>{String(driftIndex(product.image) + 1).padStart(2, '0')}</b>{product.name}</span>
        <button type="button" aria-label="Phối màu giao diện tiếp theo" onClick={() => change(1)}>→</button>
      </div>
    </div>
  )
}

function PageFrame({ step, eyebrow, title, description, onBack, backLabel = 'Quay lại cửa hàng', className = '', children }) {
  return (
    <main className={`shop-page ${className}`}>
      <button type="button" className="shop-back" onClick={onBack}>← {backLabel}</button>
      {step != null && <Steps labels={purchaseSteps} current={step} title="Tiến trình mua hàng" />}
      {title && <div className="shop-page-heading">
        {eyebrow && <span>{eyebrow}</span>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>}
      {children}
    </main>
  )
}

export function ProductDetailScreen({ product, onBack, onAdd }) {
  const variants = product?.variants || []
  const available = variants.filter((variant) => variant.size != null && Number(variant.stock) > 0)
  const firstVariant = available[0] || variants[0]
  const colors = [...new Set(variants.map((item) => String(item.color || '')))]
  const [selection, setSelection] = useState(null)
  const [gallerySelection, setGallerySelection] = useState(null)
  const [failedImages, setFailedImages] = useState(() => new Set())
  const selectionIsValid = selection?.productId === product?.id && variants.some((item) => (
    String(item.color || '') === selection.color && String(item.size) === selection.size
  ))
  const selectedColor = selectionIsValid ? selection.color : String(firstVariant?.color || '')
  const selectedSize = selectionIsValid ? selection.size : String(firstVariant?.size ?? '')
  const photos = getProductPhotos(product, selectedColor)
  const selectedImageIndex = gallerySelection?.productId === product?.id && photos[gallerySelection.index]
    ? gallerySelection.index
    : 0
  const activePhoto = photos[selectedImageIndex]
  const photoHasColor = activePhoto?.demo || activePhoto?.reference
  const colorVariants = variants.filter((item) => String(item.color || '') === selectedColor)
  const variant = colorVariants.find((item) => String(item.size) === selectedSize)

  const selectColor = (color) => {
    const matchingVariants = variants.filter((item) => String(item.color || '') === color)
    const nextVariant = matchingVariants.find((item) => Number(item.stock) > 0) || matchingVariants[0]
    setSelection({
      productId: product?.id,
      color,
      size: String(nextVariant?.size ?? '')
    })
  }

  const selectImage = (index) => setGallerySelection({ productId: product?.id, index })
  const moveImage = (direction) => {
    selectImage((selectedImageIndex + direction + photos.length) % photos.length)
  }
  const markImageFailed = (src) => setFailedImages((current) => new Set([...current, src]))

  if (!product) return null
  return (
    <PageFrame eyebrow="CHI TIẾT SẢN PHẨM" title={product.name} onBack={onBack}>
      <div className="detail-layout">
        <div className="detail-gallery">
          <div className={`detail-image ${product.color}${activePhoto?.demo ? ' detail-image-demo' : ''}`}>
            {driftIndex(activePhoto?.src) >= 0 && <>
              <span className="detail-word" aria-hidden="true">{product.name}</span>
              <span className="journey-index" aria-hidden="true">{String(driftIndex(activePhoto.src) + 1).padStart(2, '0')}</span>
            </>}
            {activePhoto && !failedImages.has(activePhoto.src) ? (
              <ProductPhoto key={activePhoto.src} src={activePhoto.src}
                alt={`${product.name} · ${photoHasColor ? `${selectedColor} · ` : ''}${activePhoto.label}`}
                onError={() => markImageFailed(activePhoto.src)} />
            ) : <span>{activePhoto ? 'Ảnh này chưa tải được' : 'Chưa có hình ảnh'}</span>}
            {photos.length > 1 && <>
              <button type="button" className="gallery-arrow gallery-previous" aria-label="Xem ảnh trước" onClick={() => moveImage(-1)}>‹</button>
              <button type="button" className="gallery-arrow gallery-next" aria-label="Xem ảnh tiếp theo" onClick={() => moveImage(1)}>›</button>
              <span className="gallery-count">{selectedImageIndex + 1} / {photos.length}</span>
            </>}
          </div>
          {photos.length > 1 && <div className="detail-thumbnails" role="group" aria-label="Các góc nhìn sản phẩm">
            {photos.map(({ src, label }, index) => <button key={label} type="button"
              className={`detail-thumbnail ${selectedImageIndex === index ? 'selected' : ''}`}
              aria-label={`Xem ${label.toLocaleLowerCase('vi')}`} aria-pressed={selectedImageIndex === index}
              onClick={() => selectImage(index)}>
              {!failedImages.has(src) ? <ProductPhoto key={src} src={src} alt="" loading="lazy" onError={() => markImageFailed(src)} /> : index + 1}
            </button>)}
          </div>}
          {activePhoto && (photoHasColor || colors.length > 1) && <p className="detail-image-caption" aria-live="polite">
            {photoHasColor
              ? `${activePhoto.label} · ${selectedColor}${activePhoto.demo ? ' · Ảnh minh họa' : ''}`
              : 'Ảnh sản phẩm dùng chung cho các màu'}
          </p>}
        </div>
        <section className="detail-copy">
          <span className="products-kicker">{product.brand || product.category || 'BƯỚC COLLECTION'}</span>
          <div className="detail-price">{money(product.price)} {product.oldPrice !== null && <del>{money(product.oldPrice)}</del>}</div>
          <div className="variant-heading"><strong>Chọn màu và size</strong><span>{colors.length} màu · {available.length} lựa chọn còn hàng</span></div>
          {variants.length ? (
            <div className="variant-picker">
              <section className="variant-group" aria-label="Chọn màu">
                <div className="variant-group-heading"><strong>Màu sắc</strong><span>{selectedColor || 'Màu mặc định'}</span></div>
                <div className="color-choice-list">
                  {colors.map((color) => {
                    const hasStock = variants.some((item) => String(item.color || '') === color && Number(item.stock) > 0)
                    const label = color || 'Màu mặc định'
                    return <button key={color} type="button" className={`color-choice ${selectedColor === color ? 'selected' : ''}`}
                      disabled={!hasStock} aria-pressed={selectedColor === color} aria-label={`Chọn màu ${label}`}
                      onClick={() => selectColor(color)}>
                      <span className="color-swatch" style={{ backgroundColor: colorSwatch(color) }} />
                      <span>{label}</span>
                    </button>
                  })}
                </div>
              </section>
              <section className="variant-group" aria-label="Chọn size">
                <div className="variant-group-heading"><strong>Kích cỡ</strong><span>{colorVariants.filter((item) => Number(item.stock) > 0).length} size còn hàng</span></div>
                <div className="size-choice-list">
                  {colorVariants.map((item, index) => (
                    <button key={`${item.sku || ''}-${item.size}-${index}`} type="button"
                      disabled={item.size == null || !(Number(item.stock) > 0)} aria-pressed={String(item.size) === selectedSize}
                      className={`size-choice ${String(item.size) === selectedSize ? 'selected' : ''}`}
                      onClick={() => setSelection({ productId: product?.id, color: selectedColor, size: String(item.size) })}>
                      <span>{item.size}</span>
                      <small>{Number(item.stock) > 0 ? `Còn ${item.stock}` : 'Hết hàng'}</small>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          ) : <p className="inline-warning">Sản phẩm chưa có biến thể size/màu trong kho nên hiện chưa thể thêm vào giỏ.</p>}
          <button type="button" className="primary-button shop-primary" disabled={!variant || Number(variant.stock) <= 0}
            onClick={() => onAdd(product, variant)}>
            {variant ? 'Thêm vào giỏ hàng' : 'Chưa thể đặt hàng'}
          </button>
        </section>
      </div>
      {product.description?.trim() && (
        <section className="detail-intro" aria-labelledby="detail-intro-title">
          <h2 id="detail-intro-title">Giới thiệu đôi giày</h2>
          <p>{product.description.trim()}</p>
        </section>
      )}
    </PageFrame>
  )
}

export function CartScreen({ cart, onBack, onCheckout, onQuantity, onRemove }) {
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
  return (
    <PageFrame step={0} eyebrow="BƯỚC / MUA SẮM" title="Giỏ hàng" description="Kiểm tra size, màu sắc và số lượng trước khi thanh toán." onBack={onBack}>
      {!cart.length ? <div className="shop-empty"><strong>Giỏ hàng đang trống</strong><p>Khám phá bộ sưu tập và chọn sản phẩm bạn yêu thích.</p><button className="primary-button shop-primary" onClick={onBack}>Tiếp tục mua sắm</button></div> : (
        <div className="cart-layout">
          <div className="cart-lines">{cart.map((item) => (
            <article className="cart-line" key={`${item.productId}-${item.size}-${item.color}`}>
              <div className={`cart-thumb ${item.colorTheme || 'sand'}`}>{item.image && <ProductPhoto src={item.image} alt={item.name} />}</div>
              <div className="cart-line-info"><strong>{item.name}</strong><span>Size {item.size} · {item.color || 'Màu mặc định'}</span><b>{money(item.price)}</b>
                <button type="button" className="remove-link" onClick={() => onRemove(item)}>Xóa</button></div>
              <div className="quantity-control"><button aria-label="Giảm số lượng" onClick={() => onQuantity(item, item.quantity - 1)}>−</button><span>{item.quantity}</span><button aria-label="Tăng số lượng" onClick={() => onQuantity(item, item.quantity + 1)}>+</button></div>
            </article>
          ))}</div>
          <aside className="summary-card"><h2>Tóm tắt đơn hàng</h2><div><span>Tạm tính</span><strong>{money(subtotal)}</strong></div><div><span>Phí vận chuyển</span><span>Tính khi xác nhận</span></div><hr /><div className="summary-total"><span>Tổng tạm tính</span><strong>{money(subtotal)}</strong></div><p>Giá và tồn kho được kiểm tra lại khi bạn đặt hàng.</p><button type="button" className="primary-button shop-primary" onClick={onCheckout}>Tiến hành thanh toán</button></aside>
        </div>
      )}
    </PageFrame>
  )
}

export function AuthScreen({ artwork, mode, onMode, onBack, onSubmit, loading, error }) {
  const registering = mode === 'register'
  return (
    <PageFrame className="auth-page" onBack={onBack}>
      <div className="auth-layout">
        {artwork}
      <form className="auth-card" onSubmit={(event) => { event.preventDefault(); onSubmit(new FormData(event.currentTarget)) }}>
        <div className="shop-page-heading">
          <span>BƯỚC / THÀNH VIÊN</span>
          <h1>{registering ? 'Tạo tài khoản' : 'Đăng nhập'}</h1>
          <p>{registering ? 'Lưu địa chỉ và theo dõi đơn hàng của bạn.' : 'Đăng nhập để đặt giày và theo dõi đơn hàng.'}</p>
        </div>
        {registering && <label>Họ và tên<input name="fullName" autoComplete="name" required /></label>}
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        {registering && <label>Số điện thoại <span className="optional-label">(không bắt buộc)</span><input name="phone" type="tel" autoComplete="tel" maxLength="30" /></label>}
        <label>Mật khẩu<input name="password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} minLength="8" required /></label>
        {error && <p className="inline-warning" role="alert">{error}</p>}
        <button type="submit" className="primary-button shop-primary" disabled={loading}>{loading ? 'Đang xử lý…' : registering ? 'Tạo tài khoản' : 'Đăng nhập'}</button>
        <p className="auth-switch">{registering ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'} <button type="button" onClick={() => onMode(registering ? 'login' : 'register')}>{registering ? 'Đăng nhập' : 'Đăng ký'}</button></p>
      </form>
      </div>
    </PageFrame>
  )
}

export function CheckoutScreen({ cart, user, initialValues, addressLoading, addressError, onBack, onSubmit, loading, error }) {
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
  if (addressLoading && !initialValues) {
    return <PageFrame step={1} eyebrow="BƯỚC / THANH TOÁN" title="Thông tin nhận hàng" backLabel="Quay lại giỏ hàng" onBack={onBack}>
      <div className="shop-empty" role="status"><strong>Đang tải địa chỉ giao hàng đã lưu…</strong></div>
    </PageFrame>
  }
  return (
    <PageFrame step={1} eyebrow="BƯỚC / THANH TOÁN" title="Thông tin nhận hàng" backLabel="Quay lại giỏ hàng" onBack={onBack}>
      <form className="checkout-layout" onSubmit={(event) => { event.preventDefault(); onSubmit(new FormData(event.currentTarget)) }}>
        <section className="checkout-card"><h2>Địa chỉ giao hàng</h2>{addressError && <p className="inline-warning" role="status">Chưa thể tải địa chỉ đã lưu. Bạn vẫn có thể nhập địa chỉ mới. ({addressError})</p>}<div className="form-grid">
          <label>Người nhận<input name="recipientName" autoComplete="shipping name" defaultValue={initialValues?.recipientName ?? user?.fullName ?? ''} required /></label>
          <label>Số điện thoại<input name="phone" type="tel" autoComplete="shipping tel" defaultValue={initialValues?.phone || ''} required /></label>
          <label>Tỉnh / thành phố<input name="province" autoComplete="shipping address-level1" defaultValue={initialValues?.province || ''} required /></label>
          <label>Quận / huyện<input name="district" autoComplete="shipping address-level2" defaultValue={initialValues?.district || ''} required /></label>
          <label>Phường / xã<input name="ward" defaultValue={initialValues?.ward || ''} required /></label>
          <label>Địa chỉ chi tiết<input name="addressDetail" autoComplete="shipping address-line1" defaultValue={initialValues?.addressDetail || ''} required /></label>
          <label className="form-wide">Ghi chú <span className="optional-label">(không bắt buộc)</span><textarea name="note" rows="3" defaultValue={initialValues?.note || ''} /></label>
        </div></section>
        <aside className="summary-card"><h2>Đơn hàng của bạn</h2>{cart.map((item) => <div className="checkout-item" key={`${item.productId}-${item.size}-${item.color}`}>{item.image && <ProductPhoto src={item.image} alt="" />}<span>{item.name}<small>Size {item.size}{item.color && ` · ${item.color}`} × {item.quantity}</small></span><strong>{money(item.price * item.quantity)}</strong></div>)}<hr /><div className="summary-total"><span>Tổng cộng</span><strong>{money(total)}</strong></div><div className="payment-method-note"><span>Thanh toán</span><strong>COD · Khi nhận hàng</strong></div>{error && <p className="inline-warning" role="alert">{error}</p>}<button type="submit" className="primary-button shop-primary" disabled={loading || !cart.length}>{loading ? 'Đang gửi đơn…' : 'Đặt hàng'}</button></aside>
      </form>
    </PageFrame>
  )
}

export function SuccessScreen({ artwork, order, onHome, onOrders }) {
  return <main className="shop-page success-page">
    <Steps labels={purchaseSteps} current={2} title="Tiến trình mua hàng" />
    <div className="receipt-layout">{artwork}
    <section className="success-panel"><div className="success-mark">✓</div><span className="products-kicker">ĐẶT HÀNG THÀNH CÔNG</span><h1>Cảm ơn bạn đã chọn BƯỚC.</h1><p>Đơn hàng <strong>{order?.orderCode || order?.orderId}</strong> đã được ghi nhận.</p><div className="success-total">Tổng đơn hàng <strong>{money(order?.totalAmount)}</strong></div><div className="success-actions"><button className="primary-button shop-primary" onClick={onOrders}>Theo dõi đơn hàng</button><button type="button" className="secondary-button" onClick={onHome}>Về cửa hàng</button></div></section>
    </div></main>
}

export function AccountScreen({ artwork, user, orders, loading, error, onBack, onReload, onLogout, onAdmin, onCancelOrder }) {
  const [cancellingOrderId, setCancellingOrderId] = useState(null)
  const [orderToCancel, setOrderToCancel] = useState(null)
  const [cancelError, setCancelError] = useState('')
  const [cancelSuccess, setCancelSuccess] = useState('')
  const cancelTriggerRef = useRef(null)

  useEffect(() => {
    if (!orderToCancel) cancelTriggerRef.current?.focus()
  }, [orderToCancel])

  const requestOrderCancellation = (order, event) => {
    cancelTriggerRef.current = event.currentTarget
    setCancelError('')
    setCancelSuccess('')
    setOrderToCancel(order)
  }

  const confirmOrderCancellation = async () => {
    if (!orderToCancel || cancellingOrderId) return
    setCancellingOrderId(orderToCancel.orderId)
    setCancelError('')
    try {
      await onCancelOrder(orderToCancel)
      setCancelSuccess(`Đã hủy đơn hàng ${orderToCancel.orderCode || orderToCancel.orderId}.`)
      setOrderToCancel(null)
    } catch (cancelFailure) {
      setCancelError(cancelFailure.message || 'Không thể hủy đơn hàng.')
    } finally {
      setCancellingOrderId(null)
    }
  }

  const [filter, setFilter] = useState('all')
  const filters = [
    ['all', 'Tất cả', orders],
    ['active', 'Đang xử lý', orders.filter(o => !['SHIPPED', 'DELIVERED', 'CANCELLED'].includes(o.orderStatus))],
    ...['SHIPPED', 'DELIVERED', 'CANCELLED'].map(status =>
      [status, orderStatusLabels[status], orders.filter(o => o.orderStatus === status)])
  ]
  const visibleOrders = filters.find(([id]) => id === filter)[2]
  const pendingCount = orders.filter((order) => order.orderStatus === 'PENDING').length
  const completedValue = orders
    .filter((order) => order.orderStatus !== 'CANCELLED')
    .reduce((total, order) => total + Number(order.totalAmount || 0), 0)

  return <main className="shop-page account-page">
    <button type="button" className="shop-back" onClick={onBack}>← Quay lại cửa hàng</button>
    <section className="account-hero">
      {artwork}
      <div className="account-hero-top">
        <div className="account-identity">
          <div className="account-avatar" aria-hidden="true">{getInitials(user?.fullName || user?.email)}</div>
          <div className="account-identity-copy">
            <span className="account-eyebrow">BƯỚC / {user?.role === 'admin' ? 'QUẢN TRỊ VIÊN' : 'THÀNH VIÊN'}</span>
            <h1><small>Xin chào,</small> {user?.fullName || user?.email}</h1>
            <p>{user?.email}</p>
          </div>
        </div>
        <dl className="member-totals" aria-label="Tổng quan đơn hàng">
          <div><dt>Đơn hàng</dt><dd>{formatCount(orders.length)}</dd></div>
          <div><dt>Chờ xác nhận</dt><dd>{formatCount(pendingCount)}</dd></div>
          <div><dt>Giá trị đơn chưa hủy</dt><dd>{money(completedValue)}</dd></div>
        </dl>
      </div>
    </section>

    <section className="account-orders-section">
      <div className="account-toolbar">
        <div className="account-orders-heading">
          
          <h2>Đơn hàng của tôi</h2>
        </div>
        <div className="account-actions">
          {user?.role === 'admin' && <button className="secondary-button" onClick={onAdmin}>Quản trị cửa hàng</button>}
          <button className="secondary-button account-refresh-button" onClick={onReload}><span aria-hidden="true">↻</span> Làm mới</button>
          <button className="remove-link account-logout-button" onClick={onLogout}>Đăng xuất</button>
        </div>
      </div>
      {cancelSuccess && <div className="cancel-success-notice" role="status"><span aria-hidden="true">✓</span><p>{cancelSuccess}</p><button type="button" aria-label="Đóng thông báo" onClick={() => setCancelSuccess('')}>×</button></div>}
      {loading ? <div className="account-empty-state" role="status"><span className="account-empty-icon">…</span><strong>Đang tải đơn hàng</strong><p>Đang cập nhật hành trình mua sắm của bạn.</p></div>
        : error ? <div className="inline-warning" role="alert">{error}</div>
          : !orders.length ? <div className="account-empty-state"><span className="account-empty-icon" aria-hidden="true">⌑</span><strong>Hành trình của bạn bắt đầu từ đây</strong><p>Bạn chưa có đơn hàng nào. Khám phá bộ sưu tập và chọn đôi giày dành cho mình nhé.</p><button type="button" className="primary-button shop-primary" onClick={onBack}>Khám phá bộ sưu tập</button></div>
            : <div className="order-history">
              <div className="order-filters" role="group" aria-label="Lọc đơn hàng">
                {filters.map(([id, label, results]) => (
                  <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>
                    {label} <span>{results.length}</span>
                  </button>
                ))}
              </div>
              {!visibleOrders.length && <p className="account-empty-state">Chưa có đơn hàng ở trạng thái này.</p>}
              <div className="orders-list">{visibleOrders.map((order) => {
              const status = order.orderStatus || 'PENDING'
              const items = order.items || []
              const date = order.createdAt
                ? new Date(order.createdAt).toLocaleDateString('vi-VN', { day: 'numeric', month: 'long', year: 'numeric' })
                : '—'
              return <article className="order-card" key={order.orderId}>
                <div className="order-card-heading">
                  <div><span className="account-order-label">MÃ ĐƠN</span><strong>{order.orderCode || order.orderId}</strong></div>
                  <span className={`status-pill status-${String(status).toLowerCase()}`}>{orderStatusLabels[status] || status}</span>
                </div>
                <div className="order-card-content">
                  <div className="order-item-preview">
                    {items.slice(0, 3).map((item, index) => <div className="order-item-image" key={`${item.productId}-${index}`}>
                      {item.image ? <ProductPhoto src={item.image} alt="" loading="lazy" /> : <span aria-hidden="true">B.</span>}
                    </div>)}
                    {items.length > 3 && <span className="order-item-more">+{items.length - 3}</span>}
                  </div>
                  <div className="order-card-products">
                    <strong>{items.length ? items.map((item) => item.productName || item.name || `Sản phẩm #${item.productId}`).join(', ') : 'Thông tin sản phẩm không khả dụng'}</strong>
                    <span>{items.length ? `${formatCount(items.reduce((count, item) => count + Number(item.quantity || 0), 0))} sản phẩm` : 'Đơn hàng'} · Đặt ngày {date}</span>
                  </div>
                  <div className="order-card-total"><span>TỔNG CỘNG</span><strong>{money(order.totalAmount)}</strong></div>
                  {status === 'PENDING' && <button type="button" className="cancel-order-button" disabled={cancellingOrderId === order.orderId} onClick={(event) => requestOrderCancellation(order, event)}>{cancellingOrderId === order.orderId ? 'Đang hủy…' : 'Hủy đơn hàng'}</button>}
                </div>
                <Steps labels={deliverySteps.map(key => orderStatusLabels[key])}
                  current={deliverySteps.indexOf(status)} title={`Trạng thái đơn ${order.orderCode || order.orderId}`} />
              </article>
            })}</div></div>}
    </section>
    {orderToCancel && <div className="cancel-dialog-backdrop">
      <section className="cancel-dialog" role="alertdialog" aria-modal="true" aria-labelledby="cancel-dialog-title" aria-describedby="cancel-dialog-description"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && !cancellingOrderId) setOrderToCancel(null)
          if (event.key === 'Tab') {
            const buttons = event.currentTarget.querySelectorAll('button:not(:disabled)')
            const firstButton = buttons[0]
            const lastButton = buttons[buttons.length - 1]
            if (event.shiftKey && document.activeElement === firstButton) {
              event.preventDefault()
              lastButton.focus()
            } else if (!event.shiftKey && document.activeElement === lastButton) {
              event.preventDefault()
              firstButton.focus()
            }
          }
        }}>
        <div className="cancel-dialog-icon" aria-hidden="true">!</div>
        <span className="cancel-dialog-eyebrow">XÁC NHẬN THAO TÁC</span>
        <h2 id="cancel-dialog-title">Hủy đơn hàng này?</h2>
        <p id="cancel-dialog-description">Đơn <strong>{orderToCancel.orderCode || orderToCancel.orderId}</strong> sẽ được hủy và không tiếp tục xử lý.</p>
        {cancelError && <p className="inline-warning" role="alert">{cancelError}</p>}
        <div className="cancel-dialog-actions">
          <button type="button" className="secondary-button" autoFocus disabled={Boolean(cancellingOrderId)} onClick={() => setOrderToCancel(null)}>Giữ đơn hàng</button>
          <button type="button" className="cancel-dialog-confirm" disabled={Boolean(cancellingOrderId)} onClick={() => void confirmOrderCancellation()}>
            {cancellingOrderId ? 'Đang hủy đơn…' : 'Xác nhận hủy'}
          </button>
        </div>
      </section>
    </div>}
  </main>
}

const blankProduct = { name: '', brand: '', category: '', audience: 'unspecified', description: '', price: '', salePrice: '', images: [], variants: [] }

export function AdminScreen({
  artwork,
  user,
  products,
  orders,
  behaviorData,
  behaviorLoading,
  error,
  onBack,
  onReload,
  onRefreshBehavior,
  onSaveProduct,
  onDeleteProduct,
}) {
  const [form, setForm] = useState(blankProduct)
  const [initialImages, setInitialImages] = useState([])
  const [initialVariants, setInitialVariants] = useState([])
  const [editingId, setEditingId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [activitySearch, setActivitySearch] = useState('')
  const [activityType, setActivityType] = useState('')
  const [rangeDays, setRangeDays] = useState(30)
  const refreshBehaviorRef = useRef(onRefreshBehavior)
  const behaviorLoadingRef = useRef(behaviorLoading)
  const automaticRefreshInProgress = useRef(false)

  useEffect(() => {
    refreshBehaviorRef.current = onRefreshBehavior
  }, [onRefreshBehavior])

  useEffect(() => {
    behaviorLoadingRef.current = behaviorLoading
  }, [behaviorLoading])

  useEffect(() => {
    const timerId = window.setInterval(async () => {
      if (automaticRefreshInProgress.current || behaviorLoadingRef.current) return
      automaticRefreshInProgress.current = true
      try {
        await refreshBehaviorRef.current(rangeDays)
      } catch (refreshError) {
        console.error('Automatic admin behavior refresh failed:', refreshError)
      } finally {
        automaticRefreshInProgress.current = false
      }
    }, 30_000)

    return () => window.clearInterval(timerId)
  }, [rangeDays])

  const startEdit = (product) => {
    const images = product.images || []
    const variants = (product.variants || []).map((variant) => ({
      size: String(variant.size ?? ''),
      color: String(variant.color || 'Màu mặc định'),
      stock: String(variant.stock ?? 0),
      sku: String(variant.sku || '')
    }))
    setEditingId(product.id)
    setForm({ name: product.name, brand: product.brand || '', category: product.category || '', audience: product.audience || 'unspecified', description: product.description || '', price: String(product.basePrice ?? product.price), salePrice: product.salePrice == null ? '' : String(product.salePrice), images, variants })
    setInitialImages([...images])
    setInitialVariants(variants.map((variant) => ({
      size: variant.size.trim(),
      color: variant.color.trim(),
      stock: Number(variant.stock),
      sku: variant.sku.trim() || null
    })))
    setFormError('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const updateVariant = (index, field, value) => {
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, variantIndex) => variantIndex === index
        ? { ...variant, [field]: value }
        : variant)
    }))
  }
  const addVariant = () => {
    setForm((current) => ({
      ...current,
      variants: [...current.variants, { size: '', color: '', stock: '0', sku: '' }]
    }))
  }
  const updateImage = (index, value) => {
    setForm((current) => ({
      ...current,
      images: current.images.map((image, imageIndex) => imageIndex === index ? value : image)
    }))
  }
  const addImage = () => setForm((current) => ({ ...current, images: [...current.images, ''] }))
  const removeImage = (index) => {
    setForm((current) => ({
      ...current,
      images: current.images.filter((_, imageIndex) => imageIndex !== index)
    }))
  }
  const removeVariant = (index) => {
    setForm((current) => ({
      ...current,
      variants: current.variants.filter((_, variantIndex) => variantIndex !== index)
    }))
  }
  const resetForm = () => {
    setEditingId(null)
    setForm(blankProduct)
    setInitialImages([])
    setInitialVariants([])
    setFormError('')
  }
  const submit = async (event) => {
    event.preventDefault()
    setFormError('')
    if (form.variants.some((variant) => (
      !String(variant.size || '').trim() ||
      !String(variant.color || '').trim() ||
      String(variant.stock ?? '').trim() === '' ||
      !Number.isSafeInteger(Number(variant.stock)) ||
      Number(variant.stock) < 0 ||
      Number(variant.stock) > 2147483647
    ))) {
      setFormError('Mỗi biến thể cần có size, màu sắc và tồn kho là số nguyên không âm.')
      return
    }
    const variants = form.variants.map((variant) => ({
      size: String(variant.size).trim(),
      color: String(variant.color).trim(),
      stock: Number(variant.stock),
      sku: String(variant.sku || '').trim() || null
    }))
    const variantKeys = new Set()
    for (const variant of variants) {
      const key = `${variant.size.toLocaleLowerCase('vi')}\u0000${variant.color.toLocaleLowerCase('vi')}`
      if (variantKeys.has(key)) {
        setFormError(`Size ${variant.size} màu ${variant.color} bị trùng. Mỗi tổ hợp chỉ được tạo một lần.`)
        return
      }
      variantKeys.add(key)
    }
    const price = Number(form.price)
    const salePrice = form.salePrice === '' ? null : Number(form.salePrice)
    if (!Number.isFinite(price) || price <= 0 || (salePrice !== null && (!Number.isFinite(salePrice) || salePrice < 0))) { setFormError('Vui lòng nhập giá hợp lệ.'); return }
    if (form.images.some((image) => image.trim() && !/^https?:\/\//i.test(image.trim()))) {
      setFormError('Mỗi ảnh cần có địa chỉ URL bắt đầu bằng http:// hoặc https://.')
      return
    }
    const images = form.images.map((image) => image.trim()).filter(Boolean)
    setSaving(true)
    try {
      const productData = {
        name: form.name.trim(),
        brand: form.brand.trim(),
        category: form.category.trim(),
        audience: form.audience,
        description: form.description.trim(),
        price,
        salePrice
      }
      const imagesChanged = JSON.stringify(images) !== JSON.stringify(initialImages)
      const variantsChanged = JSON.stringify(variants) !== JSON.stringify(initialVariants)
      if (!editingId || imagesChanged) productData.images = images
      if (!editingId || variantsChanged) productData.variants = variants
      await onSaveProduct(productData, editingId)
      resetForm()
    } catch (saveError) { setFormError(saveError.message || 'Không thể lưu sản phẩm.') }
    finally { setSaving(false) }
  }
  const summary = behaviorData?.summary || {}
  const intentSessions = behaviorData?.intentSessions || []
  const ml = behaviorData?.ml || {}
  const topProducts = behaviorData?.topProducts || []
  const recentBehaviors = behaviorData?.behaviors || []
  const query = activitySearch.trim().toLocaleLowerCase('vi')
  const filteredActivities = recentBehaviors.filter((event) => {
    if (activityType && event.eventType !== activityType) return false
    return !query || [event.customer?.fullName || 'Khách vãng lai', event.customer?.email,
      event.sessionId, event.product?.name, event.searchKeyword]
      .some((value) => value && String(value).toLocaleLowerCase('vi').includes(query))
  })
  const summaryCards = [
    { label: 'Lượt xem sản phẩm', value: summary.productViews },
    { label: 'Thêm vào giỏ', value: summary.cartAdds },
    { label: 'Bỏ khỏi giỏ', value: summary.cartRemovals },
    { label: 'Lượt yêu thích', value: summary.favoriteAdds },
    { label: 'Bỏ yêu thích', value: summary.favoriteRemovals },
    { label: 'Bắt đầu thanh toán', value: summary.checkouts },
    { label: 'Phiên hoạt động', value: summary.activeSessions },
    { label: 'Khách có tài khoản', value: summary.identifiedCustomers },
  ]

  return <PageFrame className="admin-page" onBack={onBack}>
    <section className="admin-welcome-card">
      {artwork}
      <div className="admin-welcome-brand" aria-hidden="true">B.</div>
      <div className="admin-welcome-copy">
        <span>BƯỚC / QUẢN TRỊ</span>
        <h1>Tổng quan cửa hàng</h1>
        <p>Xin chào, {user?.fullName || 'Quản trị viên'}.</p>
      </div>
      <div className="admin-welcome-account">
        <span className="admin-online-indicator" aria-hidden="true" />
        <div><strong>Quyền quản trị</strong><small>{user?.email || 'Tài khoản admin'}</small></div>
      </div>
    </section>
    <div className="admin-toolbar">
      <div className="admin-toolbar-title"><span className="admin-toolbar-icon" aria-hidden="true">◈</span><div><strong>Quản lý cửa hàng</strong><small>Dữ liệu đồng bộ từ hệ thống cửa hàng</small></div></div>
      <nav className="admin-shortcuts" aria-label="Điều hướng quản trị">
        <a href="#admin-analytics">Phân tích</a>
        <a href="#admin-activity">Hoạt động</a>
        <a href="#admin-orders">Đơn hàng</a>
        <a href="#admin-products">Sản phẩm</a>
      </nav>
      <button className="secondary-button admin-refresh-button" onClick={() => onReload(rangeDays)}><span aria-hidden="true">↻</span> Làm mới</button>
    </div>
    {error && <p className="inline-warning" role="alert">{error}</p>}
    <section className="behavior-dashboard" id="admin-analytics" aria-labelledby="behavior-dashboard-title">
      <div className="behavior-dashboard-header">
        <div>
          <span className="behavior-eyebrow">PHÂN TÍCH KHÁCH HÀNG</span>
          <h2 id="behavior-dashboard-title">Hành vi & dự định mua</h2>
          <p>Điểm quan tâm phản ánh mức tương tác. Điểm ML dự đoán khả năng thêm vào giỏ hoặc bắt đầu thanh toán.</p>
        </div>
        <span className="ml-auto-refresh-status" role="status">Tự cập nhật mỗi 30 giây</span>
        <label className="behavior-range">Khoảng thời gian
          <select value={rangeDays} onChange={(event) => {
            const days = Number(event.target.value)
            setRangeDays(days)
            onReload(days)
          }}>
            <option value={7}>7 ngày gần nhất</option>
            <option value={30}>30 ngày gần nhất</option>
            <option value={90}>90 ngày gần nhất</option>
            <option value={365}>365 ngày gần nhất</option>
          </select>
        </label>
      </div>
      <div className="behavior-summary-grid">
        {summaryCards.map((card) => (
          <article className="behavior-summary-card" key={card.label}>
            <span>{card.label}</span>
            <strong>{formatCount(card.value)}</strong>
          </article>
        ))}
      </div>
      {behaviorLoading && <p className="behavior-loading" role="status">Đang tải dữ liệu hành vi…</p>}
      <div className="behavior-insights-grid">
        <section className="behavior-panel">
          <div className="behavior-panel-heading">
            <div><h3>Phiên khách hàng & dự đoán ML</h3><p>ML dự đoán trước ý định từ lượt xem, tìm kiếm và yêu thích; thêm giỏ, checkout hoặc tạo đơn là nhãn mục tiêu.</p></div>
          </div>
          <div className={`ml-model-status ${ml.status === 'unavailable' ? 'ml-model-error' : ''}`} role={ml.status === 'unavailable' ? 'alert' : 'status'}>
            {ml.status === 'trained'
              ? <strong>{ml.algorithm} · {ml.modelVersion} đã học từ {formatCount(ml.trainingSessions)} phiên ({formatCount(ml.positiveSessions)} có tín hiệu mua).</strong>
              : <strong>{ml.message || 'Mô hình ML chưa có trạng thái.'}</strong>}
            {ml.status === 'trained' && <p>{ml.message}</p>}
            {ml.status === 'trained' && ml.trainedAt && <p>Lần huấn luyện gần nhất: {formatDateTime(ml.trainedAt)}</p>}
            {ml.warning && <p>{ml.warning}</p>}
          </div>
          {intentSessions.length ? (
            <div className="behavior-table-wrap">
              <table className="behavior-table">
                <thead><tr><th>Khách / phiên</th><th>Sản phẩm xem</th><th>Thêm giỏ</th><th>Bỏ giỏ</th><th>Điểm quan tâm</th><th>Điểm ML</th><th>Hoạt động cuối</th></tr></thead>
                <tbody>{intentSessions.map((session) => {
                  const anonymousLabel = `Khách vãng lai · ${String(session.sessionId).slice(0, 8)}`
                  const levelLabel = session.intentLevel === 'high' ? 'Cao' : session.intentLevel === 'medium' ? 'Vừa' : 'Đang tìm hiểu'
                  return <tr key={`${session.userId || 'guest'}-${session.sessionId}`}>
                    <td data-label="Khách / phiên"><strong>{session.customerName || anonymousLabel}</strong><small>{session.customerEmail || session.sessionId}</small></td>
                    <td data-label="Sản phẩm xem">{formatCount(session.productViews)}</td>
                    <td data-label="Giỏ">{formatCount(session.cartAdds)}</td>
                    <td data-label="Bỏ giỏ">{formatCount(session.cartRemovals)}</td>
                    <td data-label="Điểm quan tâm"><span className={`intent-badge intent-${session.intentLevel}`}>{levelLabel} · {formatCount(session.intentScore)} điểm</span></td>
                    <td data-label="Điểm ML">{Number.isFinite(session.mlScore)
                      ? <span className="intent-badge intent-medium">{Math.round(session.mlScore * 100)}/100 · ML</span>
                      : <small>{session.mlAlreadySignaled ? 'Đã có tín hiệu' : 'Chưa chấm điểm'}</small>}</td>
                    <td data-label="Hoạt động cuối">{formatDateTime(session.lastActivity)}</td>
                  </tr>
                })}</tbody>
              </table>
            </div>
          ) : <p className="behavior-empty">{behaviorLoading ? 'Đang tải…' : 'Chưa có phiên ghi nhận tín hiệu mua hàng trong khoảng thời gian này.'}</p>}
        </section>
        <section className="behavior-panel">
          <div className="behavior-panel-heading"><div><h3>Sản phẩm được quan tâm</h3><p>Điểm quan tâm ròng tính cả thêm/bỏ giỏ, yêu thích và đơn hàng.</p></div></div>
          {topProducts.length ? (
            <div className="behavior-table-wrap">
              <table className="behavior-table">
                <thead><tr><th>Sản phẩm</th><th>Quan tâm</th><th>Lượt xem</th><th>Giỏ</th><th>Yêu thích</th><th>Trong đơn</th></tr></thead>
                <tbody>{topProducts.map((product) => <tr key={product.productId}>
                  <td data-label="Sản phẩm"><strong>{product.productName}</strong></td>
                  <td data-label="Quan tâm">{formatCount(product.interestScore)}</td>
                  <td data-label="Lượt xem">{formatCount(product.productViews)}</td>
                  <td data-label="Giỏ">{formatCount(product.cartAdds)}<small>− {formatCount(product.cartRemovals)}</small></td>
                  <td data-label="Yêu thích">{formatCount(product.favoriteAdds)}<small>− {formatCount(product.favoriteRemovals)}</small></td>
                  <td data-label="Trong đơn">{formatCount(product.purchases)}</td>
                </tr>)}</tbody>
              </table>
            </div>
          ) : <p className="behavior-empty">{behaviorLoading ? 'Đang tải…' : 'Chưa có tương tác với sản phẩm.'}</p>}
        </section>
      </div>
      <section className="behavior-panel behavior-recent-panel" id="admin-activity">
        <div className="behavior-panel-heading"><div><h3>Hoạt động gần đây</h3><p>Khách chưa đăng nhập được nhận diện theo mã phiên.</p></div></div>
        <div className="activity-filters">
          <input type="search" aria-label="Tìm trong hoạt động gần đây" placeholder="Tên, email, mã phiên, sản phẩm…" value={activitySearch}
            onChange={(event) => setActivitySearch(event.target.value)} />
          <select aria-label="Lọc theo hành vi" value={activityType} onChange={(event) => setActivityType(event.target.value)}>
            <option value="">Tất cả hành vi</option>
            {Object.entries(behaviorLabels).map(([type, label]) => <option key={type} value={type}>{label}</option>)}
          </select>
          <span role="status">{filteredActivities.length}/{recentBehaviors.length} hoạt động</span>
          {(activityType || activitySearch) && <button type="button" className="secondary-button" onClick={() => {
            setActivitySearch('')
            setActivityType('')
          }}>Xóa bộ lọc</button>}
        </div>
        {filteredActivities.length ? (
          <div className="behavior-table-wrap">
            <table className="behavior-table">
              <thead><tr><th>Thời gian</th><th>Khách hàng</th><th>Hành vi</th><th>Sản phẩm / từ khóa</th><th>Nguồn</th></tr></thead>
              <tbody>{filteredActivities.map((behavior) => (
                <tr key={behavior._id}>
                  <td data-label="Thời gian">{formatDateTime(behavior.eventTime)}</td>
                  <td data-label="Khách hàng">
                    <strong>{behavior.customer?.fullName || 'Khách vãng lai'}</strong>
                    <small>{behavior.customer?.email || String(behavior.sessionId).slice(0, 12)}</small>
                  </td>
                  <td data-label="Hành vi">{behaviorLabels[behavior.eventType] || behavior.eventType}</td>
                  <td data-label="Sản phẩm / từ khóa">{behavior.product?.name || behavior.searchKeyword || '—'}</td>
                  <td data-label="Nguồn">{behavior.source}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="behavior-empty">{recentBehaviors.length ? 'Không có hoạt động phù hợp với bộ lọc.' : behaviorLoading ? 'Đang tải…' : 'Chưa có hoạt động nào được ghi nhận.'}</p>}
      </section>
    </section>
    <div className="admin-layout">
      <form className="admin-form" onSubmit={submit}><h2>{editingId ? 'Cập nhật sản phẩm' : 'Thêm sản phẩm'}</h2>
        <div className="form-grid">
          <label>Tên sản phẩm<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label>Thương hiệu<input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} /></label>
          <label>Danh mục<select required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option value="">Chọn danh mục</option>{['Giày thể thao', 'Sneaker', 'Giày chạy bộ', 'Giày đá bóng', 'Giày thời trang', 'Khác'].map((category) => <option key={category} value={category}>{category}</option>)}</select></label>
          <label>Đối tượng
            <select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
              <option value="unspecified">Chưa phân loại</option>
              {catalogAudiences.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>Giá (₫)<input type="number" min="1" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
          <label>Giá ưu đãi (₫)<input type="number" min="0" value={form.salePrice} onChange={(e) => setForm({ ...form, salePrice: e.target.value })} /></label>
          <label className="form-wide">Mô tả<textarea rows="2" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          <fieldset className="image-editor form-wide">
            <legend>Ảnh sản phẩm và các góc chụp</legend>
            <p>Thêm ảnh mặt bên, mặt trên hoặc phía sau. Khách có thể chuyển ảnh ở trang chi tiết.</p>
            <div className="admin-image-list">
              {form.images.length ? form.images.map((image, index) => (
                <div className="admin-image-row" key={index}>
                  <label>Ảnh góc {index + 1}<input type="url" value={image} onChange={(e) => updateImage(index, e.target.value)} placeholder="https://..." /></label>
                  {image && <ProductPhoto src={image} alt={`Xem trước ảnh góc ${index + 1}`} loading="lazy" />}
                  <button type="button" className="variant-remove-button" disabled={saving} aria-label={`Xóa ảnh góc ${index + 1}`} onClick={() => removeImage(index)}>Xóa</button>
                </div>
              )) : <p className="variant-editor-empty">Chưa có ảnh. Thêm URL cho từng góc chụp của sản phẩm.</p>}
            </div>
            <button type="button" className="variant-add-button" disabled={saving} onClick={addImage}>+ Thêm ảnh góc khác</button>
          </fieldset>
          <fieldset className="variant-editor form-wide">
            <legend>Màu sắc, size và tồn kho</legend>
            <p>Mỗi dòng là một tổ hợp màu và size. Nhập tồn kho thực tế cho từng tổ hợp.</p>
            <div className="admin-variant-list">
              {form.variants.length ? form.variants.map((variant, index) => (
                <div className="admin-variant-row" key={index}>
                  <label>Size<input required maxLength="20" value={variant.size} onChange={(e) => updateVariant(index, 'size', e.target.value)} /></label>
                  <label>Màu<input required maxLength="50" value={variant.color} onChange={(e) => updateVariant(index, 'color', e.target.value)} placeholder="Ví dụ: Xanh rêu" /></label>
                  <label>Tồn kho<input required type="number" min="0" max="2147483647" step="1" value={variant.stock} onChange={(e) => updateVariant(index, 'stock', e.target.value)} /></label>
                  <label>SKU <span className="optional-label">(không bắt buộc)</span><input maxLength="64" value={variant.sku} onChange={(e) => updateVariant(index, 'sku', e.target.value)} /></label>
                  <button type="button" className="variant-remove-button" disabled={saving} aria-label={`Xóa size ${variant.size || index + 1}, màu ${variant.color || 'chưa chọn'}`} onClick={() => removeVariant(index)}>Xóa</button>
                </div>
              )) : <p className="variant-editor-empty">Chưa có size/màu. Thêm một dòng cho mỗi lựa chọn bán được.</p>}
            </div>
            <button type="button" className="variant-add-button" disabled={saving} onClick={addVariant}>+ Thêm size/màu</button>
          </fieldset>
        </div>
        {formError && <p className="inline-warning" role="alert">{formError}</p>}
        <div className="form-actions">
          <button className="primary-button shop-primary" disabled={saving}>{saving ? 'Đang lưu…' : editingId ? 'Lưu thay đổi' : 'Tạo sản phẩm'}</button>
          {editingId && <button type="button" className="secondary-button" disabled={saving} onClick={resetForm}>Hủy sửa</button>}
        </div>
      </form>
      <section className="admin-orders" id="admin-orders"><div className="admin-section-title"><div><span>ĐIỀU HÀNH</span><h2>Đơn hàng gần đây</h2></div><span className="admin-section-count">{orders.length}</span></div>{orders.length ? orders.map((order) => <article className="admin-order" key={order.orderId}><div><strong>{order.orderCode || order.orderId}</strong><span>{order.customerName || order.customerEmail || 'Khách hàng'} · {order.orderStatus || 'Đang xử lý'} · {order.createdAt ? new Date(order.createdAt).toLocaleDateString('vi-VN') : ''}</span></div><strong>{money(order.totalAmount)}</strong></article>) : <p>Chưa có đơn hàng.</p>}</section>
    </div>
    <section className="admin-products" id="admin-products"><div className="admin-section-title"><div><span>CATALOG</span><h2>Sản phẩm cửa hàng</h2></div><span className="admin-section-count">{products.length}</span></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Sản phẩm</th><th>Danh mục</th><th>Giá</th><th>Biến thể</th><th>Thao tác</th></tr></thead><tbody>{products.map((product) => <tr key={product.id}><td><strong>{product.name}</strong><small>{product.brand}</small></td><td>{product.category}</td><td>{money(product.price)}</td><td>{product.variants?.length || 0}</td><td><button className="table-action" onClick={() => startEdit(product)}>Sửa</button><button className="table-action danger" onClick={async () => { if (window.confirm(`Xóa ${product.name}?`)) { try { await onDeleteProduct(product.id) } catch (deleteError) { setFormError(deleteError.message) } } }}>Xóa</button></td></tr>)}</tbody></table></div></section>
  </PageFrame>
}
