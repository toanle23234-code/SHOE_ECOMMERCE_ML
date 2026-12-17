import { useEffect, useLayoutEffect, useRef, useState, useEffectEvent } from 'react'
import { boxRatio, driftIndex, models } from './driftModels'
import ProductPhoto from './ProductPhoto'
import './Drift.css'

const small = '(max-width:820px), (max-aspect-ratio:1/1)'
const reduced = '(prefers-reduced-motion: reduce)'
const money = (value) => Number(value).toLocaleString('vi-VN') + '₫'
const digits = (n) => String(n).padStart(2, '0')
const clamp = (x, max) => Math.max(0, Math.min(x, max))

function Hex({ children }) {
  return <span className="ad-hex">
    <svg className="ad-outline" viewBox="0 0 100 112" aria-hidden="true">
      <path d="M50 5 L93 30 L93 82 L50 107 L7 82 L7 30 Z" strokeLinejoin="round" strokeWidth="8" />
    </svg>
    {children}
  </span>
}

function Glyph({ name }) {
  const icons = {
    sole: <path d="M6 19a5 5 0 1 1 .8-10 6 6 0 0 1 11.6 1A4.5 4.5 0 0 1 18 19Z" />,
    mesh: Array.from({length:13}, (_, i) => <circle key={i} cx={4 + i*2 % 5*4} cy={4 + Math.floor(i*2/5)*4} r="1.55" fill="currentColor" stroke="none" />),
    leaf: <path d="M4 21 15 10M6 19Q1 6 21 3Q21 23 6 19Z" />,
    box: <path fill="var(--ad-esp)" stroke="var(--ad-gold)" d="M1 6 12 1 23 6V18L12 23 1 18ZM1 6 12 12 23 6M12 12V23M6 4 17 9" />,
    truck: <path d="M3 16H1V5H14V16H8M14 9H19L23 14V16H21M14 16H17M8 17A2 2 0 1 1 4 17 2 2 0 1 1 8 17M21 17A2 2 0 1 1 17 17 2 2 0 1 1 21 17" />,
    next: <path d="M9 4 17 12 9 20" strokeWidth="3.4" />,
  }
  return <svg className="ad-glyph" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round">{icons[name]}</svg>
}

function Name({ text }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    function measure() {
      const sample = el.querySelector('i')
      el.style.setProperty('--gk', Math.min(1, sample.offsetWidth / el.offsetWidth))
    }
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    measure()
    return () => observer.disconnect()
  }, [text])
  let k = 0
  return <h1 ref={ref} aria-label={text} className="ad-name" data-depth="14">
    <i aria-hidden="true">Aero<span />Drift</i>
    {text.split(' ').map((word, i) => <span aria-hidden="true" key={i}>
      {Array.from(word).map((letter, j) => <b key={j} style={{'--n': k++}}>{letter}</b>)}
    </span>)}
  </h1>
}

function useMotion(root, ready, reduce) {
  useEffect(() => {
    if (!ready || reduce) return
    const stage = root.current
    const layers = stage.querySelectorAll('[data-depth]')
    const shoe = stage.querySelector('.ad-float')
    const target = stage.querySelector('.ad-shoe')
    let hovering = false, lift = 0
    const shadow = stage.querySelector('.ad-shadow')
    const desktop = matchMedia('(pointer:fine)')
    const mobile = matchMedia(small)
    let tx = 0, ty = 0, mx = 0, my = 0, frame
    const start = performance.now() + 1900
    const point = (event) => {
      if (desktop.matches && !mobile.matches) {
        hovering = target.contains(event.target)
        const bounds = (hovering ? target : stage).getBoundingClientRect()
        tx = (event.clientX - bounds.left) / bounds.width * 2 - 1
        ty = (event.clientY - bounds.top) / bounds.height * 2 - 1
      }
    }
    const reset = () => { tx = ty = 0; hovering = false }
    function tick(now) {
      if (mobile.matches) reset()
      lift += (Number(hovering) - lift) * .09
      mx += (tx - mx) * .07
      my += (ty - my) * .07
      const unit = mobile.matches ? Math.min(innerWidth/430, innerHeight/860) : Math.min(innerWidth/1440, innerHeight/900)
      const bob = Math.sin(Math.max(0, now-start)*Math.PI/2100)
      for (const el of layers) {
        const d = el.dataset.depth * unit
        el.style.translate = `${-mx*d}px ${-my*d*.6}px`
      }
      shoe.style.transform = `translate3d(${mx*8*unit}px,${(-bob*7-lift*12)*unit}px,0) rotateY(${mx*9}deg) rotateX(${-my*5}deg) rotateZ(${lift*-3}deg) scale(${1+lift*.045})`
      shadow.style.scale = `${1+bob*.05-lift*.14} 1`
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    stage.addEventListener('pointermove', point)
    stage.addEventListener('pointerleave', reset)
    return () => {
      cancelAnimationFrame(frame)
      stage.removeEventListener('pointermove', point)
      stage.removeEventListener('pointerleave', reset)
      layers.forEach((el) => el.style.removeProperty('translate'))
      shoe.style.transform = shadow.style.scale = ''
    }
  }, [ready, reduce, root])
}

function fly(stage) {
  const shoe = stage.querySelector('.ad-shoe')
  const target = stage.querySelector('.ad-bag b')
  const a = shoe.getBoundingClientRect(), b = target.getBoundingClientRect()
  const copy = shoe.querySelector('svg').cloneNode(true)
  Object.assign(copy.style, { position:'fixed', left:'0', top:'0', zIndex:90, width:a.width+'px', height:a.height+'px', pointerEvents:'none' })
  stage.append(copy)
  const dx = b.left + b.width/2 - a.width/2 - a.left
  const dy = b.top + b.height/2 - a.height/2 - a.top
  const frames = Array.from({length:17}, (_, i) => {
    const t = i/16, curve = 2*t*(1-t)
    const x = a.left + dx*(curve*.6+t*t)
    const y = a.top + (Math.min(0,dy)-160)*curve + dy*t*t
    return {transform:`translate(${x}px,${y}px) scale(${1-.9*t}) rotate(${-18*t}deg)`, opacity:t>.92 ? 0 : 1}
  })
  copy.animate(frames, {duration:950,easing:'cubic-bezier(.45,0,.35,1)'}).onfinish = () => {
    copy.remove()
    target.animate({transform:['none','scale(1.28,.8)','scale(.9,1.1)','none']},520)
    target.querySelector('small')?.animate({scale:[0,1.35,1]},480)
  }
}

export default function Drift({ initialId, products, user, cart, favorites, onTheme, onVisible, onShop, onAccount, onCart, onDetails, onFavorite, onAdd }) {
  const root = useRef(null), dialog = useRef(null), touch = useRef(null)
  const [index, setIndex] = useState(() => Math.max(0, products.findIndex(p => initialId == null ? driftIndex(p.image) === 5 : p.id === initialId)))
  const [guide, setGuide] = useState(false)
  const [ready, setReady] = useState(false)
  const [reduce, setReduce] = useState(() => matchMedia(reduced).matches)
  const [active, setActive] = useState(true)
  const [allowMotion, setAllowMotion] = useState(() => sessionStorage.getItem('aero-motion') === 'on')
  const [intro, setIntro] = useState(true)
  const [outgoing, setOutgoing] = useState(null)
  const [direction, setDirection] = useState(1)
  const [theme, setTheme] = useState(() => driftIndex(products[index].image))
  const playing = useRef(true), busy = useRef(false), queued = useRef(null)
  const timers = useRef([])
  const product = products[index]
  const id = driftIndex(product.image)
  const variants = product.variants.filter(v => v.size != null).sort((a,b) => Number(a.size)-Number(b.size))
  const liked = favorites.includes(product.id)
  const count = cart.reduce((n, item) => n + item.quantity, 0)
  const total = cart.reduce((n, item) => n + item.price * item.quantity, 0)
  const totalLabel = useRef(null)
  useLayoutEffect(() => {
    const label = totalLabel.current
    const prev = Number(label.dataset.total ?? total)
    label.dataset.total = total
    label.textContent = money(total)
    if (reduce || prev === total) return
    const start = performance.now() + 950
    let frame
    const tick = (time) => {
      const progress = clamp((time - start) / 900, 1)
      label.textContent = money(Math.round(total + (prev - total) * (1 - progress) ** 3))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    tick(performance.now())
    return () => cancelAnimationFrame(frame)
  }, [total, reduce])
  const stop = () => { playing.current = false }
  const go = (next) => {
    if (dialog.current?.open) return
    next = clamp(next, products.length - 1)
    if (busy.current) { queued.current = next; return }
    if (next === index) return
    setIntro(false)
    setTheme(driftIndex(products[next].image))
    if (reduce && !allowMotion) { setIndex(next); return }
    busy.current = true
    setDirection(Math.sign(next-index))
    setOutgoing(product)
    timers.current = [
      setTimeout(() => setIndex(next), 380),
      setTimeout(() => {
        busy.current = false
        setOutgoing(null)
      }, 1200),
    ]
  }
  const flush = useEffectEvent(go)
  useEffect(() => {
    if (!outgoing && queued.current != null) {
      const target = queued.current
      queued.current = null
      flush(target)
    }
  }, [outgoing])
  const choose = (showGuide = false) => {
    setGuide(showGuide)
    stop()
    if (outgoing === product) return
    queued.current = null
    dialog.current.showModal()
  }
  const add = (variant) => {
    dialog.current.close()
    if (onAdd(product, variant) && !reduce) fly(root.current)
  }
  useMotion(root, ready && active, reduce && !allowMotion)
  useEffect(() => { onTheme(theme) }, [theme, onTheme])
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      const visible = entry.intersectionRatio >= .45
      setActive(visible)
      onVisible(visible)
      if (!visible) playing.current = false
    }, { threshold: [0, .45] })
    observer.observe(root.current)
    return () => observer.disconnect()
  }, [onVisible])
  useEffect(() => {
    const mq = matchMedia(reduced)
    const change = () => setReduce(mq.matches)
    mq.addEventListener('change', change)
    let active = true
    const start = () => { if (active) setReady(true) }
    const timer = setTimeout(start, 2500)
    const image = new Image()
    image.src = root.current.querySelector('.ad-shoe image').getAttribute('href')
    Promise.allSettled([image.decode(), document.fonts.ready]).then(start)
    const meta = document.querySelector('meta[name="theme-color"]')
    const title = document.title, original = meta?.content
    return () => {
      active = false
      clearTimeout(timer)
      timers.current.forEach(clearTimeout)
      mq.removeEventListener('change', change)
      document.title = title
      if (meta) meta.content = original
    }
  }, [])
  useEffect(() => {
    if (!active) {
      document.title = 'BƯỚC — Cửa hàng giày'
      return
    }
    document.title = product.name + ' — Sneakers | BƯỚC'
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.content = getComputedStyle(root.current).getPropertyValue('--ad-bgA').trim()
  }, [product, outgoing, active])
  const handleKey = useEffectEvent((event) => {
    stop()
    if (!active || (event.target instanceof Element && event.target !== document.body && !root.current.contains(event.target))) return
    if (dialog.current.open || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
    switch (event.key.toLowerCase()) {
      case 'arrowleft': go(index-1); break
      case 'arrowright': go(index+1); break
      case 'x': choose(true); break
      case 'b': choose(); break
      case 'y': onFavorite(product); break
      case 'escape': onShop(); break
      default: return
    }
    event.preventDefault()
  })
  const autoplay = useEffectEvent(() => {
    if (active && playing.current && !document.hidden && !root.current.querySelector('.ad-shoe:hover')) go((index+1) % products.length)
  })
  useEffect(() => {
    if (!ready || reduce) return
    let interval
    const intro = setTimeout(() => { interval = setInterval(autoplay, 4200) }, 1900)
    return () => { clearTimeout(intro); clearInterval(interval) }
  }, [ready, reduce])
  useEffect(() => {
    const stage = root.current
    stage.addEventListener('wheel', stop, { passive: true })
    window.addEventListener('keydown', handleKey)
    return () => {
      stage.removeEventListener('wheel', stop)
      window.removeEventListener('keydown', handleKey)
    }
  }, [])
  const swipe = (event) => {
    if (!touch.current) return
    const end = event.changedTouches[0]
    const dx = end.clientX - touch.current.clientX
    if (Math.abs(dx)>40 && Math.abs(dx)>Math.abs(end.clientY-touch.current.clientY)) go(index-Math.sign(dx))
    touch.current = null
  }
  const slide = outgoing ? (outgoing === product ? 'leaving' : 'entering') : ''
  return (
    <section id="home" aria-label="Chọn phối màu Aero" ref={root} className={`drift ${allowMotion ? 'motion-enabled' : ''} ${ready || reduce ? 'ready' : 'pre'} ${intro ? 'intro' : ''} ${slide}`}
      data-theme={theme} style={{'--dir':direction, '--ratio':boxRatio}}
      onPointerDown={stop} onClickCapture={stop}
      onTouchStart={e => { stop(); touch.current = e.touches[0] }} onTouchEnd={swipe}>
      <div className="ad-account" data-depth="8">
        <button onClick={onAccount} aria-label="Tài khoản">
          <Hex><ProductPhoto src={product.image} alt="" /></Hex>
          <span>BƯỚC<b>{user?.fullName || 'Đăng nhập'}</b></span>
        </button>
        <button className="ad-gold" onClick={onShop}>Cửa hàng ↓</button>
      </div>
      <aside className="ad-panel" data-depth="8">
        <strong>SNEAKERS</strong>
        <button className="ad-row" onClick={() => onDetails(product)}>
          <Hex><b className="ad-slide">{digits(id+1)}</b></Hex>
          <span className="ad-slide">{product.name}<small>Running · {models[id][1]}</small></span>
        </button>
        {[['sole','Đế xốp êm','Đệm đế'],['mesh','Vải dệt thoáng','Thân giày'],['leaf','Dây tái chế','Chất liệu']].map(([icon,label,sub], n) =>
          <div className="ad-row" key={icon} style={{'--n':n+1}}><Hex><Glyph name={icon} /></Hex><span>{label}<small>{sub}</small></span></div>)}
      </aside>
      <section className="ad-stage">
        <Name text={product.name} />
        <div className="ad-shadow" />
        <button className="ad-shoe" onClick={() => onDetails(product)} aria-label={`Xem ${product.name}`}>
          <span className="ad-float"><span key={product.id} className="ad-layer"><ProductPhoto src={product.image} alt={product.name} /></span></span>
        </button>
      </section>
      <div className="ad-selector" data-depth="5">
        <button className="ad-arrow" aria-label="Mẫu trước" disabled={!index} onClick={() => go(index-1)}><Glyph name="next" /></button>
        <div className="ad-window">
          <div className="ad-track" style={{'--pos':index, '--count':products.length}}>
            <div className="ad-pill"><i/><span>Chọn</span></div>
            {products.map((item, i) => (
              <button key={item.id} style={{'--n':i}} aria-label={item.name} aria-pressed={i===index} tabIndex={i===index ? 0 : -1}
                className={models[driftIndex(item.image)][4] ? 'ad-new' : ''} onClick={() => go(i)}>
                <span><ProductPhoto src={item.image} alt="" /></span>
              </button>
            ))}
          </div>
        </div>
        <button className="ad-arrow" aria-label="Mẫu tiếp theo" disabled={index===products.length-1} onClick={() => go(index+1)}><Glyph name="next" /></button>
      </div>
      <p className="ad-description" data-depth="6" aria-live="polite">{product.description}</p>
      <button className="ad-shipping" data-depth="6" onClick={onCart} aria-label={`Giỏ hàng, ${count} sản phẩm, ${money(total)}`}>
        <Hex><Glyph name="box" /></Hex>
        <span className="ad-progress"><i style={{width: Math.min(total / 10000,100)+'%'}}/><b><span ref={totalLabel} /> {total < 1000000 && '/ 1 triệu'}</b></span>
        <Glyph name="truck" />{total >= 1000000 ? 'Đủ mốc freeship' : 'Freeship từ 1 triệu'}
      </button>
      <div className="ad-actions" data-depth="6">
        <button onClick={() => choose(true)}><b>X</b>Hướng dẫn size</button>
        <button onClick={() => onFavorite(product)} aria-pressed={liked}><b>Y</b>{liked ? 'Đã thích' : 'Yêu thích'}</button>
        <button className="ad-bag" onClick={() => choose()}><b>B{count > 0 && <small>{count}</small>}</b><span>Thêm vào giỏ <strong>{money(product.price)}</strong></span></button>
      </div>
      <div className="ad-explore">
        <button onClick={onShop}>Cuộn để xem giày <span aria-hidden="true">↓</span></button>
        {reduce && <button className="ad-toggle" aria-pressed={allowMotion}
          onClick={() => {
            sessionStorage.setItem('aero-motion', allowMotion ? 'off' : 'on')
            setAllowMotion(!allowMotion)
          }}>{allowMotion ? 'Tắt hiệu ứng' : 'Bật hiệu ứng'}</button>}
      </div>
      <dialog ref={dialog} aria-label="Chọn size" onClick={e => { if (e.target === dialog.current) dialog.current.close() }}>
        <section>
          <button className="ad-close" aria-label="Đóng" onClick={() => dialog.current.close()}>×</button>
          <h2>{product.name}</h2>
          <p>{variants[0]?.color} · {money(product.price)}</p>
          <b>Chọn size EU để thêm vào giỏ</b>
          {guide && <p className="ad-guide">Đối chiếu cỡ EU trên tem đôi giày bạn đang mang. Nếu phân vân giữa hai cỡ, hãy thử cỡ lớn hơn.</p>}
          <div>{variants.map(v => <button key={v.sku || v.size} disabled={!(v.stock > 0)} onClick={() => add(v)}>
            {v.size}<small>{v.stock > 0 ? 'Còn '+v.stock : 'Hết hàng'}</small>
          </button>)}</div>
          <button onClick={() => onDetails(product)}>Xem chi tiết sản phẩm ↗</button>
        </section>
      </dialog>
    </section>
  )
}
