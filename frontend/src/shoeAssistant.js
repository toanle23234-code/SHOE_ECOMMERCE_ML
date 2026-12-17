const normalize = (text = '') => String(text).toLocaleLowerCase('vi')
  .normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd').trim()

const mentions = (text, phrase) => ` ${text.replace(/[^a-z0-9]+/g, ' ')} `
  .includes(` ${normalize(phrase).replace(/[^a-z0-9]+/g, ' ').trim()} `)

const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
const uses = [
  [/\b(chay|running|jogging)\b/, 'Chạy bộ'],
  [/\b(di lam|cong so|van phong|di hoc)\b/, 'Đi làm'],
  [/\b(di dao|dao pho|di bo|di choi)\b/, 'Đi dạo'],
]
const colorNames = [
  'trắng kem', 'trắng ngà', 'xám xanh', 'xanh rêu', 'xanh navy', 'xanh dương',
  'đỏ đô', 'hồng phấn', 'đen', 'trắng', 'be', 'xám', 'xanh', 'nâu', 'đỏ', 'hồng', 'vàng', 'tím', 'cam',
]
export const welcomeSuggestions = ['Giày chạy bộ size 42', 'Sneaker dưới 1,8 triệu', 'Cửa hàng có COD không?']

const readPrices = (text) => [...text.matchAll(
  /\b(\d{1,3}(?:[.,]\d{3}){1,3}|\d+(?:[.,]\d+)?)(?:\s*(trieu|tr|m|nghin|ngan|k|dong|vnd|d)\s*(\d{1,3})?)?(?=$|[^a-z0-9])/g,
)].flatMap((match) => {
  const [, digits, unit, fraction] = match
  const million = ['trieu', 'tr', 'm'].includes(unit)
  const thousand = ['nghin', 'ngan', 'k'].includes(unit)
  const value = /^\d{1,3}(?:[.,]\d{3})+$/.test(digits)
    ? Number(digits.replace(/[.,]/g, ''))
    : Number(digits.replace(',', '.'))
  const price = million ? (value + Number(fraction ? `0.${fraction}` : 0)) * 1e6
    : thousand ? value * 1e3 : value
  return price >= 1000 && Number.isFinite(price) ? [Math.round(price)] : []
})

const storeAnswer = (query) => {
  if (/\b(huy|huy bo)\s+don\b/.test(query)) {
    return { text: 'Bạn có thể hủy đơn đang chờ xác nhận trong mục Đơn hàng của tôi. Mở đơn và chọn Hủy đơn hàng.', action: 'account' }
  }
  if (/\b(theo doi don|lich su don|don hang cua toi|don cua toi|tra cuu don|kiem tra don|don toi)\b/.test(query)) {
    return { text: 'Đăng nhập rồi mở Đơn hàng của tôi để xem mã đơn và trạng thái hiện tại.', action: 'account' }
  }
  if (/\b(cod|thanh toan|chuyen khoan|tra tien|khi nhan hang|dat hang|mua the nao)\b/.test(query)) {
    return { text: 'Cửa hàng hỗ trợ thanh toán khi nhận hàng (COD). Chọn màu và size còn hàng, thêm vào giỏ, đăng nhập và điền địa chỉ để đặt đơn.' }
  }
  if (/\b(giao hang|van chuyen|freeship|mien phi ship|phi ship|ship)\b/.test(query)) {
    return { text: 'Cửa hàng giao hàng toàn quốc. Phí vận chuyển được xác nhận khi xử lý đơn. Mình chưa có mức phí cụ thể cho từng địa chỉ.' }
  }
  if (/\b(doi size(?!\s*\d)|doi tra|tra hang|bao hanh)\b/.test(query)) {
    return { text: 'Cửa hàng hiển thị chính sách đổi size miễn phí trong 30 ngày. Trang tài khoản cho phép xem lại đơn đã mua. Mình chưa có thông tin về các điều kiện đổi trả khác.', action: 'account' }
  }
  if (/\b(do chan|chieu dai ban chan|chon size the nao|tu van size|bang size)\b/.test(query)) {
    return { text: 'Bạn có thể đo chiều dài bàn chân từ gót đến ngón dài nhất, rồi so với hướng dẫn size của mẫu nếu có. Danh mục hiện thể hiện những size đang bán. Hãy gửi size bạn thường mang để mình kiểm tra tồn kho.' }
  }
  return null
}

const variantMatches = (variant, criteria) => {
  const size = String(variant.size ?? '').trim()
  const color = normalize(variant.color)
  return Number(variant.stock) > 0 && size &&
    (!criteria.size || size === criteria.size) &&
    (!criteria.color || color === criteria.color || color.startsWith(`${criteria.color} `))
}

const describeCriteria = (criteria) => [
  criteria.use && !normalize(criteria.category).includes(normalize(criteria.use)) && criteria.use,
  criteria.category?.toLocaleLowerCase('vi'),
  { men: 'nam', women: 'nữ', unisex: 'unisex' }[criteria.audience],
  criteria.size && `size ${criteria.size}`,
  criteria.colorLabel && `màu ${criteria.colorLabel.toLocaleLowerCase('vi')}`,
  criteria.minPrice && criteria.maxPrice
    ? `${vnd.format(criteria.minPrice)}–${vnd.format(criteria.maxPrice)}`
    : criteria.minPrice ? `từ ${vnd.format(criteria.minPrice)}`
      : criteria.maxPrice ? `tối đa ${vnd.format(criteria.maxPrice)}` : '',
].filter(Boolean)

const makeProductCard = (product, variants, criteria) => {
  const sizes = [...new Set(variants.map((variant) => String(variant.size)))].sort((a, b) => Number(a) - Number(b))
  const colors = [...new Set(variants.map((variant) => variant.color).filter(Boolean))]
  const shownSizes = sizes.slice(0, 5)
  const details = [
    sizes.length && `Size ${shownSizes.join(', ')}${sizes.length > shownSizes.length ? '…' : ''}`,
    colors.length && colors.slice(0, criteria.color ? 3 : 2).join(', '),
  ].filter(Boolean).join(' · ')
  return { id: product.id, details }
}

export const answerShoeQuestion = (question, products, previous = {}) => {
  const query = normalize(question)
  const reply = (text, criteria = previous, extras = {}) => ({ criteria, response: { text, ...extras } })
  if (/\b(bat dau lai|tim lai tu dau|bo tat ca dieu kien)\b/.test(query)) {
    return reply('Mình đã bỏ các yêu cầu cũ. Bạn đang tìm giày để làm gì?', {}, { suggestions: welcomeSuggestions })
  }
  const support = storeAnswer(query)
  if (support) return reply(support.text, previous, { action: support.action })

  const namedProduct = [...products].filter((product) => mentions(query, product.name))
    .sort((a, b) => b.name.length - a.name.length)[0]
  const use = uses.find(([pattern]) => pattern.test(query))?.[1]
  const category = [...new Set(products.map((product) => product.category))]
    .filter((name) => name && mentions(query, name)).sort((a, b) => b.length - a.length)[0]
  const audience = /\b(unisex|ca nam va nu)\b/.test(query) ? 'unisex'
    : /\b(giay nu|cho nu|danh cho nu|nu)\b/.test(query) ? 'women'
      : /\b(giay nam|cho nam|danh cho nam|nam)\b/.test(query) ? 'men' : ''
  const size = query.match(/\b(?:size|co|kich co|so)\s*(?:eu\s*)?(\d{2}(?:[.,]\d)?)(?![\d.,])\b/)?.[1]
    || query.match(/^(\d{2}(?:[.,]\d)?)$/)?.[1]
  const knownColors = [...new Set([...products.flatMap((p) => p.variants.map((variant) => variant.color)).filter(Boolean), ...colorNames])]
  const colorLabel = knownColors.filter((name) => mentions(query, name))
    .sort((a, b) => b.length - a.length)[0]
  const prices = readPrices(query)
  const cheapest = /\b(re nhat|gia thap nhat|tiet kiem|re hon)\b/.test(query)
  const onSale = /\b(giam gia|uu dai|khuyen mai|sale)\b/.test(query)
  const clearPrice = /\b(bo gioi han gia|khong gioi han gia|moi muc gia)\b/.test(query)
  const clearColor = /\b(mau nao cung duoc|moi mau|bo loc mau)\b/.test(query)
  const clearSize = /\b(size nao cung duoc|moi size|bo loc size)\b/.test(query)
  const criteria = { ...previous }

  if (namedProduct) {
    const productCriteria = {
      productId: namedProduct.id,
      ...(size && { size: size.replace(',', '.') }),
      ...(colorLabel && { color: normalize(colorLabel), colorLabel }),
    }
    const available = namedProduct.variants.filter((variant) => variantMatches(variant, productCriteria))
    return reply(
      `${namedProduct.name} hiện có giá ${vnd.format(namedProduct.price)}${namedProduct.description ? `. ${namedProduct.description}` : '.'}`,
      productCriteria,
      {
        cards: [makeProductCard(namedProduct, available, productCriteria)],
        note: available.length ? '' : 'Chưa có biến thể còn hàng theo màu hoặc size bạn hỏi.',
        suggestions: ['Còn size 42 không?', 'Giày rẻ nhất'],
      },
    )
  }

  if (use || category || audience || cheapest || onSale) delete criteria.productId
  if (use || category) {
    criteria.use = use || ''
    criteria.category = category || ''
  }
  if (audience) criteria.audience = audience
  if (size || clearSize) criteria.size = clearSize ? '' : size.replace(',', '.')
  if (colorLabel || clearColor) {
    criteria.colorLabel = clearColor ? '' : colorLabel
    criteria.color = normalize(criteria.colorLabel)
  }
  if (cheapest) criteria.cheapest = true
  if (onSale) criteria.onSale = true
  if (clearPrice) {
    delete criteria.minPrice
    delete criteria.maxPrice
  } else if (prices.length) {
    const range = prices.length > 1 && /\b(den|toi|khoang)\b|\d\s*[-–]\s*\d/.test(query)
    if (range) {
      criteria.minPrice = Math.min(...prices)
      criteria.maxPrice = Math.max(...prices)
    } else if (/\b(tu|tren|hon|toi thieu)\b/.test(query) && !/\b(duoi|toi da|khong qua|it hon)\b/.test(query)) {
      criteria.minPrice = prices[0]
      delete criteria.maxPrice
    } else {
      criteria.maxPrice = prices[0]
      delete criteria.minPrice
    }
  }

  const hasNewFilter = use || category || audience || size || colorLabel || prices.length ||
    cheapest || onSale || clearPrice || clearColor || clearSize
  const more = /\b(mau khac|xem them)\b/.test(query) && !hasNewFilter
  const shownIds = more ? (previous.shownIds || []) : []
  delete criteria.shownIds
  const focusedProduct = products.find((product) => product.id === criteria.productId)
  if (!hasNewFilter && focusedProduct) {
    const followUp = /\b(gia|bao nhieu|mau nao|mau gi|size nao|size gi|con mau|con size|con hang|goc anh|hinh anh)\b/.test(query)
    if (followUp) {
      const available = focusedProduct.variants.filter((variant) => variantMatches(variant, criteria))
      const detail = available.length ? ' Mở chi tiết để chọn màu và size.' : ' Chưa có biến thể còn hàng theo lựa chọn hiện tại.'
      return reply(`${focusedProduct.name} đang bán với giá ${vnd.format(focusedProduct.price)}.${detail}`, criteria, {
        cards: [makeProductCard(focusedProduct, available, criteria)],
      })
    }
  }
  if (!hasNewFilter && !more && !/\b(giay|goi y|tu van|chon|con mau|con size|con hang)\b/.test(query)) {
    if (/\b(cam on|thanks)\b/.test(query)) return reply('Rất vui được giúp bạn. Khi cần, bạn cứ gửi thêm size, màu hoặc mức giá nhé.')
    return reply('Bạn cần giày chạy bộ, đi làm hay đi dạo? Bạn cũng có thể hỏi về một mẫu cụ thể, size, mức giá hoặc cách đặt hàng.', previous, { suggestions: welcomeSuggestions })
  }
  if (!products.length) {
    return reply('Mình chưa có dữ liệu danh mục để kiểm tra sản phẩm. Hãy thử lại khi danh mục đã tải xong.', criteria)
  }
  const matches = products.filter((product) =>
    !shownIds.includes(product.id) &&
    (!criteria.productId || product.id === criteria.productId) &&
    (!criteria.use || product.uses.includes(criteria.use)) &&
    (!criteria.category || product.category === criteria.category) &&
    (!criteria.audience || product.audience === criteria.audience) &&
    (!criteria.minPrice || product.price >= criteria.minPrice) &&
    (!criteria.maxPrice || product.price <= criteria.maxPrice) &&
    (!criteria.onSale || (product.salePrice != null && product.salePrice < product.basePrice)))
    .map((product) => ({ product, variants: product.variants.filter((variant) => variantMatches(variant, criteria)) }))
    .filter(({ variants }) => variants.length)
    .sort((a, b) => criteria.cheapest ? a.product.price - b.product.price
      : b.product.rating - a.product.rating || b.product.reviews - a.product.reviews || a.product.price - b.product.price)
  const filters = describeCriteria(criteria)
  const condition = filters.length ? ` phù hợp với ${filters.join(' · ')}` : ' còn hàng để bạn tham khảo'

  if (!matches.length) {
    if (more && shownIds.length) {
      return reply('Bạn đã xem hết các mẫu phù hợp với lựa chọn hiện tại. Bạn có thể đổi bộ lọc hoặc tìm lại từ đầu.', previous, {
        suggestions: ['Tìm lại từ đầu'],
      })
    }
    const selected = products.find((product) => product.id === criteria.productId)
    return reply(selected
      ? `${selected.name} chưa có biến thể còn hàng${filters.length ? ` cho ${filters.join(' · ')}` : ''}.`
      : `Mình chưa tìm thấy giày còn hàng${condition}.`, criteria, {
      suggestions: [
        ...(criteria.maxPrice || criteria.minPrice ? ['Bỏ giới hạn giá'] : []),
        ...(criteria.color ? ['Màu nào cũng được'] : []),
        ...(criteria.size ? ['Size nào cũng được'] : []),
        'Tìm lại từ đầu',
      ],
    })
  }
  const picks = matches.slice(0, 3)
  return reply(
    `Mình tìm thấy ${matches.length} mẫu${condition}.${matches.length > 3 ? ' Đây là 3 mẫu để bạn xem trước.' : ''}`,
    { ...criteria, shownIds: [...shownIds, ...picks.map(({ product }) => product.id)] },
    {
      cards: picks.map(({ product, variants }) => makeProductCard(product, variants, criteria)),
      suggestions: [
        ...(matches.length > picks.length ? ['Xem thêm mẫu'] : []),
        ...(!criteria.size ? ['Size 40', 'Size 42'] : !criteria.maxPrice ? ['Dưới 1,8 triệu', 'Giày rẻ nhất'] : []),
      ],
    },
  )
}
