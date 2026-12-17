const demoCatalog = {
  'Cloud Runner 02': {
    sourcePhoto: '34400923',
    slug: 'cloud-runner-02',
    colors: { 'đỏ đô': 'burgundy', trắng: 'white', 'xám xanh': 'blue-gray' },
  },
  'Everyday Court': {
    sourcePhoto: '18715662',
    slug: 'everyday-court',
    colors: { 'đỏ đô': 'burgundy', 'trắng kem': 'cream', xám: 'gray' },
  },
  'Daily Form': {
    sourcePhoto: '14212624',
    slug: 'daily-form',
    colors: { be: 'beige', 'hồng phấn': 'pink', trắng: 'white' },
  },
  'Comfort Lane': {
    sourcePhoto: '6748322',
    slug: 'comfort-lane',
    colors: { trắng: 'white', nâu: 'brown', đen: 'black' },
    referenceColor: 'trắng',
  },
}

const angles = [
  { slug: 'side', label: 'Góc ngang' },
  { slug: 'three-quarter', label: 'Góc chéo phía trước' },
  { slug: 'top', label: 'Góc từ trên xuống' },
]

const demoPhotoUrl = (model, color, angle) =>
  `${import.meta.env.BASE_URL}product-galleries/${model.slug}/${color}-${angle}.jpg`

export const findDemoGallery = (product) => {
  const gallery = Object.hasOwn(demoCatalog, product.name) ? demoCatalog[product.name] : null
  if (!gallery || product.images?.length !== 1) return null

  const defaultPhoto = `https://images.pexels.com/photos/${gallery.sourcePhoto}/`
  return product.images[0].startsWith(defaultPhoto) ? gallery : null
}

export const getProductPhotos = (product, color) => {
  const demo = product?.demoGallery
  const colorKey = color?.trim().toLocaleLowerCase('vi')
  if (demo && Object.hasOwn(demo.colors, colorKey)) {
    const photos = angles.map(({ slug, label }) => ({
      src: demoPhotoUrl(demo, demo.colors[colorKey], slug),
      label,
      demo: true,
    }))
    if (colorKey === demo.referenceColor && product.images?.[0]) {
      photos.push({ src: product.images[0], label: 'Ảnh tham khảo', reference: true })
    }
    return photos
  }

  const images = product?.images?.length ? product.images : product?.image ? [product.image] : []
  return [...new Set(images)].filter(Boolean).map((src, index) => ({
    src,
    label: `Góc ảnh ${index + 1}`,
  }))
}
