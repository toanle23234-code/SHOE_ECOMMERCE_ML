export const models = [
  ["Polar Glide", "Glacier", 1, [0.3516, 0.0582, 0.6364, 0.4401], false],
  ["Wave Shift", "Aqua", 2, [0.6815, 0.5214, 0.9823, 0.9264], true],
  ["Moss Trail", "Olive", 2, [0.3482, 0.0539, 0.6501, 0.4572], false],
  ["Volt Surge", "Volt", 3, [0.166, 0.0824, 0.832, 0.9294], false],
  ["Dune Pacer", "Sandstone", 2, [0.016, 0.0557, 0.3168, 0.4572], false],
  ["Aero Drift", "Ember", 1, [0.0297, 0.0591, 0.3162, 0.4392], false],
  ["Reef Dash", "Coral", 1, [0.0291, 0.5248, 0.3162, 0.9084], true],
  ["Bloom Rise", "Rose", 2, [0.3482, 0.5214, 0.6501, 0.9255], true],
  ["Ruby Pulse", "Burgundy", 2, [0.6809, 0.0539, 0.9823, 0.4572], false],
  ["Lilac Float", "Lavender", 1, [0.6747, 0.0591, 0.9623, 0.4401], false],
  ["Dusk Racer", "Navy", 1, [0.3527, 0.524, 0.6364, 0.9092], false],
  ["Mono Flux", "Panda", 2, [0.016, 0.5231, 0.3168, 0.9264], true],
]

export const driftIndex = (url) => Number(url?.match(/#drift-(0[1-9]|1[0-2])$/)?.[1] ?? 0) - 1

export const frames = models.map(([, , sheet, [left, top, right, bottom]]) => {
  const [w, h] = sheet === 3 ? [2048, 1360] : [3504, 2336]
  const width = (right - left) * w
  const height = (bottom - top) * h
  return { sheet, w, h, x: left * w, y: top * h, width, height, ratio: width / height }
})
export const boxRatio = Math.max(...frames.map((frame) => frame.ratio))
