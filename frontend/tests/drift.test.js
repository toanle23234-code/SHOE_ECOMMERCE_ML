import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { driftIndex, frames, models } from '../src/driftModels.js'

test('Aero gallery matches all SQL seed rows and local sheet bounds', () => {
  const seed = readFileSync(new URL('../../backend/database/seed-aero-drift.sql', import.meta.url), 'utf8')
  const urls = Array.from(seed.matchAll(/https:[^']+#drift-\d+/g), match => match[0])
  assert.equal(urls.length, 12)
  assert.equal(models[5][0], 'Aero Drift')
  urls.forEach((url, index) => {
    assert.equal(driftIndex(url), index)
    const { sheet, width, height, x, y, w, h } = frames[index]
    assert.ok(x >= 0 && y >= 0 && width > 0 && height > 0 && x+width <= w && y+height <= h)
    assert.ok(existsSync(new URL(`../public/drift-${sheet}.webp`, import.meta.url)))
    assert.ok(seed.includes("N'" + models[index][0] + "'"))
  })
  for (const url of [null, '', '/image.jpg', '#drift-00', '#drift-13']) assert.equal(driftIndex(url), -1)
})

test('the default Aero Drift model has distinct frames on both sides', () => {
  const start = models.findIndex(([name]) => name === 'Aero Drift')
  assert.ok(start > 0 && start < frames.length - 1)
  assert.notDeepEqual(frames[start - 1], frames[start])
  assert.notDeepEqual(frames[start + 1], frames[start])
})
