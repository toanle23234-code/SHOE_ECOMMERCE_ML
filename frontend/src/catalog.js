export const catalogAudiences = [
  { value: 'men', label: 'Giày nam' },
  { value: 'women', label: 'Giày nữ' },
  { value: 'unisex', label: 'Unisex' },
]

export const defaultCatalogFilters = {
  audience: '',
  category: '',
  size: '',
  minPrice: '',
  maxPrice: '',
  sort: 'newest',
}

const availableSizes = (product) => product.variants
  .filter((variant) => Number(variant.stock) > 0)
  .map((variant) => String(variant.size ?? '').trim())
  .filter(Boolean)

export const getCatalogSizes = (products) => [...new Set(products.flatMap(availableSizes))]
  .sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }))

export const getCatalogResults = (products, filters, search, activeUse) => {
  const query = search.trim().toLocaleLowerCase('vi')
  const minPrice = filters.minPrice === '' ? 0 : Number(filters.minPrice)
  const maxPrice = filters.maxPrice === '' ? Infinity : Number(filters.maxPrice)
  const invalidPrice = minPrice < 0 || maxPrice < 0 || minPrice > maxPrice

  if (invalidPrice) return { results: [], invalidPrice }

  const results = products.filter((product) => {
    if (activeUse !== 'Tất cả' && !product.uses.includes(activeUse)) return false
    if (filters.audience && product.audience !== filters.audience) return false
    if (filters.category && product.category !== filters.category) return false
    if (filters.size && !availableSizes(product).includes(filters.size)) return false
    if (product.price < minPrice || product.price > maxPrice) return false

    return !query || `${product.name} ${product.category} ${product.description} ${product.brand}`
      .toLocaleLowerCase('vi').includes(query)
  })

  if (filters.sort === 'price-asc') results.sort((a, b) => a.price - b.price)
  if (filters.sort === 'price-desc') results.sort((a, b) => b.price - a.price)
  return { results, invalidPrice }
}
