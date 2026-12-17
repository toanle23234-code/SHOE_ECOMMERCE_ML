import assert from 'node:assert/strict'
import test from 'node:test'
import {
  defaultCatalogFilters,
  getCatalogResults,
  getCatalogSizes,
} from '../src/catalog.js'

const products = [
  {
    id: 1,
    name: 'Giày nam đỏ',
    brand: 'Bước',
    category: 'Giày chạy bộ',
    audience: 'men',
    description: 'Giày nhẹ để chạy bộ',
    price: 100,
    uses: ['Chạy bộ'],
    variants: [
      { size: '9', stock: 2 },
      { size: '10', stock: 0 },
    ],
  },
  {
    id: 2,
    name: 'Giày nữ xanh',
    brand: 'Bước',
    category: 'Giày thời trang',
    audience: 'women',
    description: 'Giày đi làm',
    price: 200,
    uses: ['Đi làm'],
    variants: [{ size: '40', stock: 3 }],
  },
  {
    id: 3,
    name: 'Giày unisex trắng',
    brand: 'Bước',
    category: 'Sneaker',
    audience: 'unisex',
    description: 'Giày đi dạo',
    price: 300,
    uses: ['Đi dạo'],
    variants: [{ size: '41', stock: 1 }],
  },
]

const findProducts = (filters = {}, search = '') =>
  getCatalogResults(
    products,
    { ...defaultCatalogFilters, ...filters },
    search,
    'Tất cả',
  )

test('audience filters return only the selected audience', () => {
  assert.deepEqual(findProducts({ audience: 'men' }).results.map(({ id }) => id), [1])
  assert.deepEqual(findProducts({ audience: 'women' }).results.map(({ id }) => id), [2])
  assert.deepEqual(findProducts({ audience: 'unisex' }).results.map(({ id }) => id), [3])
})

test('stock-size and Vietnamese search filters match catalog products', () => {
  assert.deepEqual(getCatalogSizes(products), ['9', '40', '41'])
  assert.deepEqual(findProducts({ size: '10' }).results, [])
  assert.deepEqual(findProducts({}, 'NAM ĐỎ').results.map(({ id }) => id), [1])
})

test('price boundaries are inclusive and sorting follows selected direction', () => {
  assert.deepEqual(
    findProducts({ minPrice: '100', maxPrice: '300', sort: 'price-asc' }).results.map(({ id }) => id),
    [1, 2, 3],
  )
  assert.deepEqual(
    findProducts({ sort: 'price-desc' }).results.map(({ id }) => id),
    [3, 2, 1],
  )
})

test('invalid negative or reversed price ranges are rejected', () => {
  assert.equal(findProducts({ minPrice: '-1' }).invalidPrice, true)
  assert.equal(findProducts({ minPrice: '301', maxPrice: '300' }).invalidPrice, true)
  assert.deepEqual(findProducts({ minPrice: '301', maxPrice: '300' }).results, [])
})
