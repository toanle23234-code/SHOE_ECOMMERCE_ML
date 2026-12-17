import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createBehaviorEventId,
  enqueueBehaviorEvent,
  readPendingBehaviorEvents,
  removePendingBehaviorEvent,
} from '../src/behaviorEventQueue.js'

const createStorage = () => {
  const values = new Map()
  return {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
}

test('creates valid UUIDs for idempotent event delivery', () => {
  const id = createBehaviorEventId({
    randomUUID: () => 'c99b1e33-1936-4f4a-a7ce-10f6abc283fc',
  })

  assert.match(
    id,
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  )
})

test('queues an event once and removes it after successful delivery', () => {
  const storage = createStorage()
  const event = { clientEventId: 'event-1', eventType: 'view_product' }

  enqueueBehaviorEvent(storage, event)
  enqueueBehaviorEvent(storage, event)
  assert.deepEqual(readPendingBehaviorEvents(storage), [event])

  removePendingBehaviorEvent(storage, event.clientEventId)
  assert.deepEqual(readPendingBehaviorEvents(storage), [])
})
