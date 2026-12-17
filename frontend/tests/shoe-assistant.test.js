import assert from 'node:assert/strict'
import test from 'node:test'
import { answerShoeQuestion } from '../src/shoeAssistant.js'

const running = {
  id: '1', name: 'Cloud Runner 02', category: 'Giày chạy bộ', uses: ['Chạy bộ'],
  audience: 'unisex', price: 1500000, basePrice: 1800000, salePrice: 1500000,
  rating: 4, reviews: 2, description: 'Giày đế êm.',
  variants: [
    { size: '42', color: 'Đen', stock: 0 },
    { size: '42', color: 'Trắng kem', stock: 3 },
    { size: '41', color: 'Đen', stock: 2 },
  ],
}
const everyday = {
  ...running, id: '2', name: 'Daily Form', category: 'Sneaker', uses: ['Đi làm'],
  price: 1200000, basePrice: 1200000, salePrice: null, audience: 'women',
  variants: [{ size: '42', color: 'Đen', stock: 2 }],
}
const secondRunner = { ...running, id: '3', name: 'Road Sprint', price: 2100000 }
const catalog = [running, everyday, secondRunner]
const ids = ({ response }) => (response.cards || []).map((card) => card.id)

test('remembers the use and size as the customer narrows the budget', () => {
  const first = answerShoeQuestion('Giay chay bo size 42', catalog)
  assert.deepEqual(ids(first), ['1', '3'])
  const next = answerShoeQuestion('Dưới 1tr5', catalog, first.criteria)
  assert.deepEqual(ids(next), ['1'])
  assert.equal(next.criteria.size, '42')
  assert.equal(next.criteria.maxPrice, 1500000)
})

test('matches size and color on the same in-stock variant', () => {
  assert.deepEqual(ids(answerShoeQuestion('Chạy bộ size 42 màu đen', catalog)), [])
  assert.deepEqual(ids(answerShoeQuestion('Chạy bộ size 42 màu trắng', catalog)), ['1', '3'])
  assert.deepEqual(ids(answerShoeQuestion('Giày nữ size 42 màu đen', catalog)), ['2'])
})

test('understands price ranges and can relax the budget', () => {
  const result = answerShoeQuestion('Giày từ 1,3 triệu đến 1.600.000 đồng', catalog)
  assert.deepEqual(ids(result), ['1'])
  assert.equal(result.criteria.minPrice, 1300000)
  assert.equal(result.criteria.maxPrice, 1600000)
  assert.deepEqual(ids(answerShoeQuestion('Bỏ giới hạn giá', catalog, result.criteria)), ['2', '1', '3'])
})

test('reports the current price and stock of a named product', () => {
  const result = answerShoeQuestion('Cloud Runner 02 size 42 màu đen còn không?', catalog)
  assert.deepEqual(ids(result), ['1'])
  assert.match(result.response.note, /chưa có/i)
  const followUp = answerShoeQuestion('Giá bao nhiêu?', catalog, result.criteria)
  assert.match(followUp.response.text, /1\.500\.000/)
  assert.deepEqual(ids(answerShoeQuestion('Màu nào cũng được', catalog, result.criteria)), ['1'])
})

test('answers COD and routes order support to the account without catalog guesses', () => {
  assert.match(answerShoeQuestion('Có COD không?', []).response.text, /COD/)
  assert.equal(answerShoeQuestion('Hủy đơn hàng như thế nào?', []).response.action, 'account')
  assert.match(answerShoeQuestion('Giày chạy bộ', []).response.text, /chưa có dữ liệu/)
})

test('shows additional matches without repeating previous suggestions', () => {
  const expanded = [...catalog, { ...running, id: '4', name: 'Tempo Light' }]
  const first = answerShoeQuestion('Gợi ý giày', expanded)
  assert.equal(ids(first).length, 3)
  const next = answerShoeQuestion('Xem thêm mẫu', expanded, first.criteria)
  assert.equal(ids(next).length, 1)
  assert.ok(!ids(first).includes(ids(next)[0]))
})
