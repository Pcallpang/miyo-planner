import { useEffect, useRef } from 'react'

export type RaceTheme = 'run' | 'kart'

interface Props {
  theme: RaceTheme
  options: string[]
  counts: number[]
  rank: number[]
  colors: string[]
  photos: Record<string, string>
  n: number
  total: number
  last: number | undefined
  finished: boolean
}

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
  color: string
  kind: 'spark' | 'dust' | 'flame' | 'confetti' | 'sweat'
}

interface PopBanner {
  text: string
  color: string
  life: number
}

const MIYO_FACES = [
  '/miyo.png',
  '/nep-miyo.png',
  '/waeyo-miyo.png',
  '/hunsu-miyo.png',
  '/ppak-miyo.png',
  '/sachungi-miyo.png',
  '/mudduk-miyo.png',
]

export default function Race3DStage({
  theme,
  options,
  counts,
  rank,
  colors,
  photos,
  n,
  total,
  last,
  finished,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stateRef = useRef({
    theme,
    options,
    counts,
    rank,
    colors,
    photos,
    n,
    total,
    last,
    finished,
  })
  stateRef.current = { theme, options, counts, rank, colors, photos, n, total, last, finished }

  const simRef = useRef({
    pos: options.map(() => 0.08),
    finishAge: -1,
    lanes: [] as number[],
    previousTheme: theme,
    jump: options.map(() => 0),
    boost: options.map(() => 0),
    drift: options.map(() => 0),
    phase: options.map(() => 0),
    particles: [] as Particle[],
    banner: null as PopBanner | null,
    prevLeader: counts[rank[0]] > counts[rank[1]] ? rank[0] : -1,
    prevN: n,
    shake: 0,
    scroll: 0,
    t: 0,
  })

  const imgsRef = useRef<Map<string, HTMLImageElement>>(new Map())

  // Trigger dramatic gags whenever a new vote arrives
  useEffect(() => {
    const sim = simRef.current
    if (sim.previousTheme !== theme) {
      sim.previousTheme = theme
      sim.particles = []
      if (sim.banner && last !== undefined && last >= 0 && sim.boost[last] > 0)
        sim.banner.text = sim.banner.text.replace(/^(전력 질주|니트로 가속)/, theme === 'kart' ? '니트로 가속' : '전력 질주')
    }
    if (n === 0) {
      sim.pos = options.map(() => 0.04)
      sim.finishAge = -1
      sim.jump = options.map(() => 0)
      sim.boost = options.map(() => 0)
      sim.drift = options.map(() => 0)
      sim.phase = options.map((_, i) => i * 1.37)
      sim.particles = []
      sim.banner = null
      sim.prevLeader = -1
      sim.prevN = 0
      sim.shake = 0
      return
    }
    if (n < sim.prevN) {
      sim.prevLeader = counts[rank[0]] > counts[rank[1]] ? rank[0] : -1
      sim.banner = null
      sim.boost.fill(0)
      sim.jump.fill(0)
      sim.drift.fill(0)
      sim.shake = 0
      sim.particles = []
    }
    if (!finished) sim.finishAge = -1
    if (n > sim.prevN && (last === undefined || last < 0)) sim.banner = null
    if (n > sim.prevN && last !== undefined && last >= 0 && last < options.length) {
      while (sim.boost.length < options.length) sim.boost.push(0)
      while (sim.jump.length < options.length) sim.jump.push(0)
      while (sim.drift.length < options.length) sim.drift.push(0)

      sim.boost[last] = 1
      sim.jump[last] = 1
      sim.drift[last] = (Math.random() > 0.5 ? 1 : -1) * 1
      sim.shake = 7

      const topIdx = rank[0]
      const secondIdx = rank[1]
      const gap = secondIdx !== undefined ? counts[topIdx] - counts[secondIdx] : counts[topIdx]

      if (sim.prevLeader !== -1 && topIdx !== sim.prevLeader && gap > 0) {
        sim.banner = {
          text: `속보! ${gap}표 차 대역전!  ${options[topIdx]}`,
          color: '#ffdf78',
          life: 2.3,
        }
        sim.shake = 12
      } else if (gap === 0 && counts[topIdx] > 0) {
        sim.banner = {
          text: `초접전! 공동 선두 ${counts[topIdx]}표!`,
          color: '#7ef1d2',
          life: 1.7,
        }
      } else {
        sim.banner = {
          text:
            theme === 'kart'
              ? `니트로 가속! ${options[last]} +1표`
              : `전력 질주! ${options[last]} +1표`,
          color: colors[last % colors.length],
          life: 1.4,
        }
      }
      if (gap > 0) sim.prevLeader = topIdx
    }
    if (finished && sim.finishAge < 0) {
      sim.finishAge = 0
      if (!sim.banner || n === sim.prevN || !sim.banner.text.startsWith('속보')) {
        sim.banner = { text: '결승 통과! 개표 완료', color: '#ffe59d', life: 3.5 }
      }
      sim.shake = 10
    }
    sim.prevN = n
  }, [n, last, options, counts, rank, colors, theme, finished])

  const redraw = useRef(() => {})
  useEffect(() => { redraw.current() })

  // Preload face images (uploaded photo or Miyo character)
  useEffect(() => {
    const cache = imgsRef.current
    options.forEach((name, i) => {
      const src = photos[name] || MIYO_FACES[i % MIYO_FACES.length]
      if (!cache.has(src)) {
        const img = new Image()
        img.onload = () => redraw.current()
        img.src = src
        cache.set(src, img)
      }
    })
  }, [options, photos])

  // Main 60fps 3D perspective render loop
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    let raf = 0
    let lastTime = performance.now()

    const getImg = (name: string, idx: number) => {
      const src = stateRef.current.photos[name] || MIYO_FACES[idx % MIYO_FACES.length]
      let img = imgsRef.current.get(src)
      if (!img) {
        img = new Image()
        img.onload = () => redraw.current()
        img.src = src
        imgsRef.current.set(src, img)
      }
      return img.complete && img.naturalWidth > 0 ? img : null
    }

    const drawRoundRect = (x: number, y: number, w: number, h: number, r: number) => {
      const rad = Math.min(r, w / 2, h / 2)
      ctx.beginPath()
      ctx.moveTo(x + rad, y)
      ctx.arcTo(x + w, y, x + w, y + h, rad)
      ctx.arcTo(x + w, y + h, x, y + h, rad)
      ctx.arcTo(x, y + h, x, y, rad)
      ctx.arcTo(x, y, x + w, y, rad)
      ctx.closePath()
    }

    const spawnParticles = (
      x: number,
      y: number,
      color: string,
      kind: Particle['kind'],
      count: number,
    ) => {
      const sim = simRef.current
      if (sim.particles.length > 140) return
      for (let k = 0; k < count; k++) {
        sim.particles.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 8,
          vx: kind === 'confetti' ? (Math.random() - 0.5) * 180 : -60 - Math.random() * 130,
          vy: kind === 'confetti' ? -90 - Math.random() * 150 : -20 - Math.random() * 70,
          life: 0,
          maxLife: kind === 'confetti' ? 1.6 + Math.random() * 0.8 : 0.45 + Math.random() * 0.35,
          size: kind === 'confetti' ? 5 + Math.random() * 5 : 4 + Math.random() * 5,
          color,
          kind,
        })
      }
    }

    const drawFaceHead = (
      cx: number,
      cy: number,
      radius: number,
      img: HTMLImageElement | null,
      accent: string,
      isLeader: boolean,
      isPhoto: boolean,
      tilt: number,
    ) => {
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(tilt)

      // Drop shadow for head pop
      ctx.beginPath()
      ctx.arc(0, 3, radius + 2, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(4, 12, 28, 0.35)'
      ctx.fill()

      // Outer broadcast ring
      ctx.beginPath()
      ctx.arc(0, 0, radius + 3, 0, Math.PI * 2)
      ctx.fillStyle = isLeader ? '#ffe59d' : '#ffffff'
      ctx.fill()

      ctx.beginPath()
      ctx.arc(0, 0, radius, 0, Math.PI * 2)
      ctx.fillStyle = isPhoto ? '#1e293b' : '#fffdf8'
      ctx.fill()

      if (img) {
        ctx.save()
        ctx.beginPath()
        ctx.arc(0, 0, radius - 1, 0, Math.PI * 2)
        ctx.clip()
        if (isPhoto) {
          const aspect = img.width / Math.max(1, img.height)
          const dw = aspect > 1 ? radius * 2 * aspect : radius * 2
          const dh = aspect > 1 ? radius * 2 : (radius * 2) / aspect
          ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh)
        } else {
          // Zoom slightly onto Miyo face so it fills the big-head nicely
          const s = radius * 2.15
          ctx.drawImage(img, -s / 2, -s * 0.46, s, s)
        }
        ctx.restore()
      }

      // Colored rim border
      ctx.beginPath()
      ctx.arc(0, 0, radius + 1.5, 0, Math.PI * 2)
      ctx.strokeStyle = isLeader ? '#ffd43b' : accent
      ctx.lineWidth = isLeader ? 3.5 : 2.5
      ctx.stroke()

      if (stateRef.current.theme === 'kart') {
        ctx.beginPath()
        ctx.arc(0, 0, radius + 4, Math.PI * 1.12, Math.PI * 1.88)
        ctx.fillStyle = accent
        ctx.fill()
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 1.5
        ctx.stroke()
        ctx.fillStyle = '#112541'
        ctx.fillRect(-radius, -radius * 0.62, radius * 2.35, radius * 0.16)
      }
      // Leader golden 3D crown
      if (isLeader) {
        const cw = radius * 0.85
        const ch = radius * 0.48
        const topY = -radius - ch * 0.65
        ctx.beginPath()
        ctx.moveTo(-cw / 2, topY + ch)
        ctx.lineTo(-cw * 0.6, topY + ch * 0.1)
        ctx.lineTo(-cw * 0.18, topY + ch * 0.55)
        ctx.lineTo(0, topY - ch * 0.12)
        ctx.lineTo(cw * 0.18, topY + ch * 0.55)
        ctx.lineTo(cw * 0.6, topY + ch * 0.1)
        ctx.lineTo(cw / 2, topY + ch)
        ctx.closePath()
        ctx.fillStyle = '#ffd43b'
        ctx.fill()
        ctx.strokeStyle = '#92400e'
        ctx.lineWidth = 1.6
        ctx.stroke()
      }

      ctx.restore()
    }

    const drawRunnerRacer = (
      x: number,
      y: number,
      sc: number,
      idx: number,
      name: string,
      color: string,
      phase: number,
      jumpVal: number,
      boostVal: number,
      isLeader: boolean,
      isFinished: boolean,
      img: HTMLImageElement | null,
      isPhoto: boolean,
    ) => {
      const jumpH = Math.sin(jumpVal * Math.PI) * 23 * sc
      const bounce = isFinished && isLeader
        ? Math.abs(Math.sin(phase * 1.4)) * 15 * sc
        : Math.abs(Math.sin(phase * 2)) * (jumpVal ? 1 : 4) * sc
      const footY = y - jumpH - bounce

      // Ground shadow (shrinks when jumping!)
      const shadowScale = Math.max(0.45, 1 - (jumpH + bounce) / (80 * sc))
      ctx.save()
      ctx.beginPath()
      ctx.ellipse(x, y + 4 * sc, 24 * sc * shadowScale, 8 * sc * shadowScale, 0, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(4, 10, 22, 0.45)'
      ctx.fill()
      ctx.restore()

      if (!jumpVal && Math.random() < 0.22 && !media.matches && !stateRef.current.finished)
        spawnParticles(x - 9 * sc, y, '#ffd8ab', 'dust', 1)

      // Turbo speed lines behind runner when boosted
      if (boostVal > 0.08) {
        ctx.save()
        ctx.strokeStyle = color
        ctx.globalAlpha = boostVal * 0.8
        ctx.lineWidth = 3 * sc
        for (let l = 0; l < 4; l++) {
          const ly = footY - (14 + l * 13) * sc
          ctx.beginPath()
          ctx.moveTo(x - (24 + l * 6) * sc, ly)
          ctx.lineTo(x - (62 + l * 14) * sc, ly)
          ctx.stroke()
        }
        ctx.restore()
      }

      // Articulated running body (lean forward dynamically!)
      const stride = Math.sin(phase * 2)
      const lean = isFinished && isLeader ? 0 : 0.22 + boostVal * 0.16
      const hipX = x
      const hipY = footY - 24 * sc

      ctx.save()
      ctx.translate(hipX, hipY)
      ctx.rotate(lean)

      // Helper to draw articulated limb with joint bend
      const drawLimb = (
        sx: number,
        sy: number,
        ang1: number,
        ang2: number,
        l1: number,
        l2: number,
        stroke: string,
        width: number,
        shoeColor?: string,
      ) => {
        const jx = sx + Math.sin(ang1) * l1
        const jy = sy + Math.cos(ang1) * l1
        const ex = jx + Math.sin(ang1 + ang2) * l2
        const ey = jy + Math.cos(ang1 + ang2) * l2
        ctx.beginPath()
        ctx.moveTo(sx, sy)
        ctx.lineTo(jx, jy)
        ctx.lineTo(ex, ey)
        ctx.strokeStyle = stroke
        ctx.lineWidth = width
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.stroke()
        ctx.strokeStyle = 'rgba(255,255,255,.32)'
        ctx.lineWidth = width * 0.32
        ctx.stroke()
        if (shoeColor) {
          ctx.beginPath()
          ctx.ellipse(ex + 3 * sc, ey + 1 * sc, 7 * sc, 3.8 * sc, 0, 0, Math.PI * 2)
          ctx.fillStyle = shoeColor
          ctx.fill()
        }
      }

      // Back arm & back leg
      const armSwing = isFinished && isLeader ? -1.95 : stride * 1.15
      const legSwing = isFinished && isLeader ? 0.2 : stride * 1.05
      drawLimb(-8 * sc, -16 * sc, armSwing, isFinished && isLeader ? -0.3 : 1.2, 11 * sc, 10 * sc, '#e2e8f0', 5.5 * sc)
      drawLimb(0, 0, -legSwing, -0.7 - Math.max(0, legSwing) * 0.5, 13 * sc, 12 * sc, '#1e293b', 6.5 * sc, '#ffffff')

      // Flowing hero cape when in 1st place or boosted!
      if (isLeader || boostVal > 0.2) {
        ctx.beginPath()
        ctx.moveTo(-4 * sc, -19 * sc)
        ctx.quadraticCurveTo(
          -26 * sc,
          (-14 + Math.sin(phase * 3) * 6) * sc,
          -36 * sc,
          (-2 + Math.cos(phase * 3) * 5) * sc,
        )
        ctx.lineTo(-10 * sc, -4 * sc)
        ctx.closePath()
        ctx.fillStyle = isLeader ? '#fbbf24' : color
        ctx.globalAlpha = 0.88
        ctx.fill()
        ctx.globalAlpha = 1
      }

      // Athletic jersey torso + bib number
      drawRoundRect(-10 * sc, -22 * sc, 20 * sc, 24 * sc, 7 * sc)
      const fabric = ctx.createLinearGradient(-10 * sc, 0, 10 * sc, 0)
      fabric.addColorStop(0, '#253758')
      fabric.addColorStop(0.55, color)
      fabric.addColorStop(1, '#fff')
      ctx.fillStyle = fabric
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.65)'
      ctx.lineWidth = 1.6 * sc
      ctx.stroke()

      // White chest bib
      drawRoundRect(-6.5 * sc, -16 * sc, 13 * sc, 12 * sc, 2.5 * sc)
      ctx.fillStyle = '#ffffff'
      ctx.fill()
      ctx.fillStyle = '#0f172a'
      ctx.font = `800 ${Math.round(9.5 * sc)}px Paperlogy, "Pretendard Variable", sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(String(idx + 1), 0, -10 * sc)

      // Front leg & front arm
      drawLimb(0, 0, legSwing, -0.7 - Math.max(0, -legSwing) * 0.5, 13 * sc, 12 * sc, '#0f172a', 6.8 * sc, color)
      const frontArm = isFinished && isLeader ? 1.95 : -stride * 1.15
      drawLimb(8 * sc, -16 * sc, frontArm, isFinished && isLeader ? 0.3 : 1.2, 11 * sc, 10 * sc, '#ffffff', 5.8 * sc)

      // Oversized funny Miyo / candidate head bobbing!
      const headTilt = Math.sin(phase * 2) * 0.12
      drawFaceHead(2 * sc, -40 * sc, 20 * sc, img, color, isLeader, isPhoto, headTilt)

      // Animated sweat drops on intense sprint
      if (boostVal > 0.15) {
        ctx.fillStyle = '#7dd3fc'
        ctx.beginPath()
        ctx.arc(-20 * sc, -46 * sc, 3 * sc, 0, Math.PI * 2)
        ctx.arc(-25 * sc, -38 * sc, 2.2 * sc, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.restore()

      // Floating name tag below feet
      const tagText = `${idx + 1}. ${name.slice(0, 6)} · ${stateRef.current.counts[idx]}표`
      ctx.font = `700 ${Math.max(11, Math.round(12 * sc))}px Paperlogy, "Pretendard Variable", sans-serif`
      const tw = ctx.measureText(tagText).width + 14 * sc
      const labelX = Math.max(tw / 2 + 21, Math.min(x, canvas.clientWidth - tw / 2 - 21))
      drawRoundRect(labelX - tw / 2, y + 8 * sc, tw, 18 * sc, 9 * sc)
      ctx.fillStyle = isLeader ? 'rgba(255, 229, 157, 0.96)' : 'rgba(8, 22, 48, 0.86)'
      ctx.fill()
      ctx.strokeStyle = isLeader ? '#b45309' : color
      ctx.lineWidth = 1.4
      ctx.stroke()
      ctx.fillStyle = isLeader ? '#1e1b0e' : '#ffffff'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(tagText, labelX, y + 17 * sc)
    }

    const drawKartRacer = (
      x: number,
      y: number,
      sc: number,
      idx: number,
      name: string,
      color: string,
      phase: number,
      jumpVal: number,
      boostVal: number,
      driftVal: number,
      isLeader: boolean,
      img: HTMLImageElement | null,
      isPhoto: boolean,
    ) => {
      const wheelie = 0.055 * Math.sin(simRef.current.t * 1.6) - boostVal * 0.18 - Math.sin(jumpVal * Math.PI) * 0.12
      const vib = Math.sin(phase * 12) * 1.3 * sc
      const ky = y - Math.sin(jumpVal * Math.PI) * 14 * sc + vib

      // Ground shadow
      ctx.beginPath()
      ctx.ellipse(x, y + 8 * sc, 34 * sc, 10 * sc, 0, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(4, 10, 22, 0.5)'
      ctx.fill()

      ctx.save()
      ctx.translate(x, ky + Math.sin(jumpVal * Math.PI) * driftVal * 10 * sc)
      ctx.rotate(wheelie + driftVal * 0.06)

      // Nitro exhaust flames (huge blue/cyan flame on boost!)
      const flameLen = (14 + boostVal * 42 + Math.sin(phase * 25) * 6) * sc
      const drawFlame = (fy: number) => {
        ctx.beginPath()
        ctx.moveTo(-29 * sc, fy - 4 * sc)
        ctx.lineTo(-29 * sc - flameLen, fy)
        ctx.lineTo(-29 * sc, fy + 4 * sc)
        ctx.closePath()
        ctx.fillStyle = boostVal > 0.15 ? '#38bdf8' : '#0284c7'
        ctx.fill()
        ctx.beginPath()
        ctx.moveTo(-29 * sc, fy - 2 * sc)
        ctx.lineTo(-29 * sc - flameLen * 0.55, fy)
        ctx.lineTo(-29 * sc, fy + 2 * sc)
        ctx.closePath()
        ctx.fillStyle = '#fef9c3'
        ctx.fill()
      }
      drawFlame(-9 * sc)
      drawFlame(-2 * sc)

      // Exhaust pipes
      ctx.fillStyle = '#64748b'
      drawRoundRect(-32 * sc, -13 * sc, 10 * sc, 5 * sc, 2 * sc)
      ctx.fill()
      drawRoundRect(-32 * sc, -6 * sc, 10 * sc, 5 * sc, 2 * sc)
      ctx.fill()

      // Rear spoiler wing
      ctx.fillStyle = '#0f172a'
      ctx.fillRect(-26 * sc, -24 * sc, 5 * sc, 12 * sc)
      drawRoundRect(-32 * sc, -27 * sc, 14 * sc, 5 * sc, 2 * sc)
      ctx.fillStyle = color
      ctx.fill()

      // Project a tapered chassis from local (forward, height, depth) coordinates.
      const yaw = 0.33 + 0.15 * Math.sin(simRef.current.t * 1.6) + driftVal * 0.28
      const project = (u: number, h: number, z: number) => {
        const depth = z * Math.cos(yaw) + u * Math.sin(yaw)
        const scale = sc * 190 / (190 - depth)
        return [(u * Math.cos(yaw) - z * Math.sin(yaw)) * scale, (depth * 0.29 - h) * scale] as const
      }
      const face = (fill: string, ...points: ReturnType<typeof project>[]) => {
        ctx.beginPath()
        points.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))
        ctx.closePath()
        ctx.fillStyle = fill
        ctx.fill()
      }
      const a = project(-27, 16, 12), b = project(14, 16, 12)
      const c = project(33, 9, 10), d = project(33, 9, -10)
      face(color, a, project(-27, 16, -12), project(14, 16, -12), b)
      face(color, b, project(14, 16, -12), d, c)
      face('#ffffff99', b, project(14, 16, -12), d, c)
      face(color, a, b, c, project(33, 1, 10), project(-27, 1, 12))
      face('#19243f', c, d, project(33, 1, -10), project(33, 1, 10))
      face('#93faff', project(34, 8, 9), project(34, 8, -9), project(34, 6, -9), project(34, 6, 9))

      // Kart number badge
      ctx.beginPath()
      ctx.arc(4 * sc, -5 * sc, 7 * sc, 0, Math.PI * 2)
      ctx.fillStyle = '#ffffff'
      ctx.fill()
      ctx.fillStyle = '#0f172a'
      ctx.font = `800 ${Math.round(9.5 * sc)}px Paperlogy, "Pretendard Variable", sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(String(idx + 1), 4 * sc, -4.5 * sc)

      // Steering wheel + driver hands
      ctx.strokeStyle = '#1e293b'
      ctx.lineWidth = 3 * sc
      ctx.beginPath()
      ctx.moveTo(7 * sc, -14 * sc)
      ctx.lineTo(10 * sc, -24 * sc)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(9 * sc, -24 * sc, 4 * sc, 0, Math.PI * 2)
      ctx.fillStyle = '#ffffff'
      ctx.fill()

      // Big Miyo / candidate head driving the kart!
      drawFaceHead(-3 * sc, -34 * sc, 19 * sc, img, color, isLeader, isPhoto, Math.sin(phase * 3) * 0.08 + boostVal * 0.14)

      // Spinning 3D wheels (rear bigger + front slightly smaller)
      const drawWheel = (wx: number, wy: number, wr: number) => {
        ctx.save()
        ctx.translate(wx, wy)
        ctx.scale(Math.cos(yaw), 1)
        ctx.beginPath()
        ctx.arc(3 * sc, -2 * sc, wr, 0, Math.PI * 2)
        ctx.fillStyle = '#364256'
        ctx.fill()
        ctx.beginPath()
        ctx.arc(0, 0, wr, 0, Math.PI * 2)
        ctx.fillStyle = '#111827'
        ctx.fill()
        ctx.strokeStyle = '#475569'
        ctx.lineWidth = 2 * sc
        ctx.stroke()
        ctx.rotate(phase * 14)
        ctx.beginPath()
        ctx.arc(0, 0, wr * 0.52, 0, Math.PI * 2)
        ctx.fillStyle = '#e2e8f0'
        ctx.fill()
        ctx.strokeStyle = '#0f172a'
        ctx.lineWidth = 1.6 * sc
        ctx.beginPath()
        ctx.moveTo(-wr * 0.45, 0)
        ctx.lineTo(wr * 0.45, 0)
        ctx.moveTo(0, -wr * 0.45)
        ctx.lineTo(0, wr * 0.45)
        ctx.stroke()
        ctx.restore()
      }
      drawWheel(...project(-18, 3, 12), 10.5 * sc)
      drawWheel(...project(22, 4, 12), 8.8 * sc)

      ctx.restore()

      // Floating name tag
      const tagText = `${idx + 1}. ${name.slice(0, 6)} · ${stateRef.current.counts[idx]}표`
      ctx.font = `700 ${Math.max(11, Math.round(12 * sc))}px Paperlogy, "Pretendard Variable", sans-serif`
      const tw = ctx.measureText(tagText).width + 14 * sc
      const labelX = Math.max(tw / 2 + 21, Math.min(x, canvas.clientWidth - tw / 2 - 21))
      drawRoundRect(labelX - tw / 2, y + 14 * sc, tw, 18 * sc, 9 * sc)
      ctx.fillStyle = isLeader ? 'rgba(255, 229, 157, 0.96)' : 'rgba(8, 22, 48, 0.86)'
      ctx.fill()
      ctx.strokeStyle = isLeader ? '#b45309' : color
      ctx.lineWidth = 1.4
      ctx.stroke()
      ctx.fillStyle = isLeader ? '#1e1b0e' : '#ffffff'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(tagText, labelX, y + 23 * sc)
    }

    const render = (now: number) => {
      raf = 0
      const reduced = media.matches
      const dt = reduced ? 0 : Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now

      const st = stateRef.current
      const sim = simRef.current
      sim.t += dt
      if (st.finished) sim.finishAge = reduced ? 3 : sim.finishAge + dt
      if (reduced) {
        sim.shake = 0
        sim.particles = []
        sim.banner = null
        sim.boost.fill(0)
        sim.jump.fill(0)
        sim.drift.fill(0)
      }

      const rect = canvas.getBoundingClientRect()
      const W = Math.max(320, Math.round(rect.width))
      const H = Math.max(250, Math.round(rect.height))
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr)
        canvas.height = Math.round(H * dpr)
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      // Ensure arrays match option length
      while (sim.pos.length < st.options.length) {
        sim.pos.push(0.05)
        sim.jump.push(0)
        sim.boost.push(0)
        sim.drift.push(0)
        sim.phase.push(sim.phase.length * 1.4)
      }

      // Retain each returning racer in their lane, even when ranks swap.
      const limit = H < 350 ? 2 : 3
      const selected = st.rank.slice(0, limit)
      if (!st.finished && st.last !== undefined && st.last >= 0 &&
          st.last < st.options.length && !selected.includes(st.last)) {
        selected[limit - 1] = st.last
      }
      const lanes = sim.lanes.slice(0, selected.length)
      const incoming = selected.filter(i => !lanes.includes(i))
      const visible = selected.map((_, i) => selected.includes(lanes[i]) ? lanes[i] : incoming.shift()!)
      sim.lanes = visible

      // Target progress along track (0.06 -> 0.89)
      const maxCount = Math.max(1, ...st.counts)
      const progressRatio = st.total > 0 ? st.n / st.total : 0
      const leaderReach = st.finished ? 1 : 0.23 + progressRatio * 0.62

      for (let i = 0; i < st.options.length; i++) {
        const target =
          st.n === 0
            ? 0.08
            : 0.08 + (st.counts[i] / maxCount) * (leaderReach - 0.08)
        const diff = target - sim.pos[i]
        sim.pos[i] = reduced ? target : target - diff * Math.exp(-dt * 6)
        const speedFactor = st.n === 0 ? 1.1 : 3.2 + Math.abs(diff) * 14 + sim.boost[i] * 5
        sim.phase[i] += dt * (st.finished && sim.finishAge > 0.65 ? (st.theme === 'run' ? 2 : 0) : speedFactor)
        sim.boost[i] = Math.max(0, sim.boost[i] - dt * 1.15)
        sim.jump[i] = Math.max(0, sim.jump[i] - dt * 1.7)
        sim.drift[i] *= Math.pow(0.08, dt)
      }

      sim.scroll += dt * (st.finished ? Math.max(0, 180 - sim.finishAge * 300) : st.n === 0 ? 40 : 185 + sim.shake * 14)
      sim.shake = Math.max(0, sim.shake - dt * 24)
      if (sim.banner) {
        sim.banner.life -= dt
        if (sim.banner.life <= 0) sim.banner = null
      }

      ctx.fillStyle = '#091935'
      ctx.fillRect(0, 0, W, H)
      ctx.save()
      if (sim.shake > 0.2 && !reduced) {
        ctx.translate((Math.random() - 0.5) * sim.shake, (Math.random() - 0.5) * sim.shake * 0.6)
      }

      // ── 1. Stadium Night Sky + Spotlight Beams ──
      const horizonY = 74
      const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY)
      if (st.theme === 'kart') {
        skyGrad.addColorStop(0, '#090d26')
        skyGrad.addColorStop(1, '#1d2d6b')
      } else {
        skyGrad.addColorStop(0, '#071733')
        skyGrad.addColorStop(1, '#133a6b')
      }
      ctx.fillStyle = skyGrad
      ctx.fillRect(0, 0, W, horizonY + 4)

      // Floodlights on both sides of the grandstand.
      for (const side of [-1, 1]) {
        if (W < 500) break
        ctx.save()
        ctx.translate(W / 2 + side * W * 0.38, 17)
        ctx.rotate(side * 0.14)
        ctx.fillStyle = '#55729c'
        ctx.fillRect(-2, 0, 4, 48)
        ctx.fillStyle = '#f2f8ff'
        ctx.shadowColor = '#73deff'
        ctx.shadowBlur = 7
        for (let row = 0; row < 2; row++)
          for (let j = -3; j <= 3; j++) ctx.fillRect(j * 8 - 3, row * 7, 6, 5)
        ctx.restore()
      }
      // Sweeping broadcast spotlight cones
      for (let b = 0; b < 4; b++) {
        const bx = W * (0.15 + b * 0.24)
        const sway = Math.sin(sim.t * (0.8 + b * 0.25) + b * 1.7) * 55
        const beamGrad = ctx.createLinearGradient(bx, 0, bx + sway, horizonY)
        beamGrad.addColorStop(0, b % 2 === 0 ? 'rgba(55,216,239,0.22)' : 'rgba(255,223,120,0.18)')
        beamGrad.addColorStop(1, 'rgba(55,216,239,0)')
        ctx.fillStyle = beamGrad
        ctx.beginPath()
        ctx.moveTo(bx - 16, 0)
        ctx.lineTo(bx + 16, 0)
        ctx.lineTo(bx + sway + 78, horizonY)
        ctx.lineTo(bx + sway - 78, horizonY)
        ctx.closePath()
        ctx.fill()
      }

      // Stadium crowd silhouette + twinkling cheer sticks
      ctx.fillStyle = '#0a1b3d'
      ctx.fillRect(0, horizonY - 34, W, 36)
      for (let c = 0; c < Math.ceil(W / 5); c++) {
        const cx = ((c * 37 + Math.sin(c) * 10) % W + W) % W
        const cy = horizonY - 8 - (c % 3) * 9 + Math.sin(sim.t * 6 + c) * 2
        ctx.fillStyle = c % 4 === 0 ? '#7df1db' : c % 4 === 1 ? '#ffad49' : c % 4 === 2 ? '#ff89ab' : '#93c5fd'
        ctx.globalAlpha = 0.55 + Math.sin(sim.t * 5 + c) * 0.35
        ctx.fillRect(cx, cy, 3, 6)
      }
      ctx.globalAlpha = 1

      // Center Stadium JumboTron scoreboard
      const jw = Math.min(356, W - 20)
      const jx = (W - jw) / 2
      drawRoundRect(jx, 5, jw, 60, 10)
      ctx.fillStyle = 'rgba(6, 16, 38, 0.88)'
      ctx.fill()
      ctx.strokeStyle = st.theme === 'kart' ? '#38bdf8' : '#7df1db'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.fillStyle = '#7df1db'
      ctx.font = '800 11px Paperlogy, "Pretendard Variable", sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(
        st.theme === 'kart' ? 'MIYO KART GRAND PRIX · LIVE' : 'MIYO STADIUM SPRINT · LIVE',
        W / 2,
        19,
      )
      ctx.fillStyle = '#ffffff'
      ctx.font = '800 15px Paperlogy, "Pretendard Variable", sans-serif'
      const pct = st.total ? Math.floor((st.n * 100) / st.total) : 0
      if (!sim.banner) ctx.fillText(`개표율 ${pct}%   (${st.n} / ${st.total}표)`, W / 2, 42)

      // Dolly toward the scorer while keeping the start and finish in frame.
      ctx.save()
      const focus = st.last !== undefined && st.last >= 0 ? st.last : st.rank[0]
      const punch = Math.sin(Math.PI * (sim.boost[focus] || 0))
      const zoom = 1 + punch * 0.075
      const pivot = W * (0.25 + sim.pos[focus] * 0.5)
      ctx.translate(pivot * (1 - zoom), 0)
      ctx.scale(zoom, 1)
      // ── 2. 3D Perspective Track / Circuit Floor ──
      const trackTop = horizonY
      const trackBot = H
      const trackGrad = ctx.createLinearGradient(0, trackTop, 0, trackBot)
      if (st.theme === 'kart') {
        trackGrad.addColorStop(0, '#1e293b')
        trackGrad.addColorStop(0.5, '#273549')
        trackGrad.addColorStop(1, '#111827')
      } else {
        trackGrad.addColorStop(0, '#9a342c')
        trackGrad.addColorStop(0.55, '#c2463a')
        trackGrad.addColorStop(1, '#8c2b23')
      }
      ctx.fillStyle = trackGrad
      ctx.fillRect(0, trackTop, W, trackBot - trackTop)

      // Perspective helper: laneIndex (0..L-1) -> y, scale
      const laneCount = visible.length
      const pitch = (trackBot - trackTop - 14) / laneCount
      const laneY = (li: number) => trackTop + pitch * (li + (st.theme === 'kart' ? 0.70 : 0.78))
      const laneScale = (li: number) => Math.min(W / 320, pitch / 125) * (0.9 + 0.1 * li / (laneCount - 1))
      const finishX = (y: number) => W * (0.785 + 0.045 * (y - trackTop) / (trackBot - trackTop))

      // Scrolling vertical perspective distance stripes / kerbs
      const stripeGap = 86
      const offset = sim.scroll % stripeGap
      for (let gx = W + stripeGap - offset; gx > -stripeGap; gx -= stripeGap) {
        // Vanishing point slightly above center so ground lines fan out in true 3D perspective!
        const topX = W * 0.5 + (gx - W * 0.5) * 0.72
        ctx.beginPath()
        ctx.moveTo(topX, trackTop)
        ctx.lineTo(gx, trackBot)
        ctx.strokeStyle = st.theme === 'kart' ? 'rgba(148,163,184,0.16)' : 'rgba(255,255,255,0.16)'
        ctx.lineWidth = 2
        ctx.stroke()

        // Kart red/white racing kerb along top barrier
        if (st.theme === 'kart') {
          const kIdx = Math.floor((gx + sim.scroll) / stripeGap)
          ctx.fillStyle = kIdx % 2 === 0 ? '#ef4444' : '#f8fafc'
          ctx.fillRect(topX - 24, trackTop, 42, 8)
        }
      }

      // Lane numbers stay with the candidates.
      for (let i = 0; i < laneCount; i++) {
        const id = visible[i]
        ctx.save()
        ctx.translate((pivot * (zoom - 1) + 22) / zoom, laneY(i) - pitch * 0.26)
        ctx.transform(1, 0, -0.22, 1, 0, 0)
        ctx.fillStyle = '#ffffff50'
        ctx.font = 'italic 900 26px sans-serif'
        ctx.fillText(String(id + 1).padStart(2, '0'), 0, 0)
        ctx.restore()
        const rail = ctx.createLinearGradient(0, trackTop + i * pitch, 0, trackTop + (i + 1) * pitch)
        rail.addColorStop(0, '#06112436')
        rail.addColorStop(0.45, '#ffffff0a')
        rail.addColorStop(1, '#ffffff00')
        ctx.fillStyle = rail
        ctx.fillRect(0, trackTop + i * pitch, W, pitch)
      }
      // Horizontal lane dividers & kart booster chevrons
      for (let li = 0; li <= laneCount; li++) {
        const y = trackTop + pitch * li
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(W, y)
        ctx.strokeStyle = st.theme === 'kart' ? 'rgba(56,189,248,0.28)' : 'rgba(255,255,255,0.45)'
        ctx.lineWidth = st.theme === 'kart' ? 1.5 : 2
        if (st.theme === 'kart') ctx.setLineDash([16, 12])
        ctx.stroke()
        ctx.setLineDash([])
      }

      // Kart glowing booster pads (>>>) scrolling on track
      if (st.theme === 'kart') {
        const padX = ((W * 0.55 - sim.scroll * 0.7) % (W + 120) + (W + 120)) % (W + 120) - 60
        for (let li = 0; li < laneCount; li++) {
          const py = laneY(li) + 2
          const sc = laneScale(li)
          ctx.save()
          ctx.translate(padX + li * 22, py)
          ctx.fillStyle = 'rgba(56, 189, 248, 0.35)'
          ctx.beginPath()
          ctx.moveTo(-18 * sc, -6 * sc)
          ctx.lineTo(8 * sc, -6 * sc)
          ctx.lineTo(18 * sc, 0)
          ctx.lineTo(8 * sc, 6 * sc)
          ctx.lineTo(-18 * sc, 6 * sc)
          ctx.lineTo(-8 * sc, 0)
          ctx.closePath()
          ctx.fill()
          ctx.restore()
        }
      }

      // Checkered Finish Line on the right (x = W * 0.88)
      const finishTopX = finishX(trackTop)
      const finishBotX = finishX(trackBot)
      const sqRows = 12
      for (let r = 0; r < sqRows; r++) {
        const t1 = r / sqRows
        const t2 = (r + 1) / sqRows
        const y1 = trackTop + t1 * (trackBot - trackTop)
        const y2 = trackTop + t2 * (trackBot - trackTop)
        const x1 = finishTopX + t1 * (finishBotX - finishTopX)
        const x2 = finishTopX + t2 * (finishBotX - finishTopX)
        for (let col = 0; col < 2; col++) {
          ctx.beginPath()
          ctx.moveTo(x1 + col * 10, y1)
          ctx.lineTo(x1 + (col + 1) * 10, y1)
          ctx.lineTo(x2 + (col + 1) * 10, y2)
          ctx.lineTo(x2 + col * 10, y2)
          ctx.closePath()
          ctx.fillStyle = (r + col) % 2 === 0 ? '#ffffff' : '#0f172a'
          ctx.globalAlpha = 0.88
          ctx.fill()
        }
      }
      ctx.globalAlpha = 1

      // ── 3. Render 3D Racers Back-to-Front (Painter's Algorithm!) ──
      const topScore = st.counts[st.rank[0]] || 0
      visible.forEach((candIdx, li) => {
        const y = laneY(li)
        const sc = laneScale(li)
        const start = W * 0.105
        const x = start + (finishX(y) + 24 * sc - start) * sim.pos[candIdx]
        const color = st.colors[candIdx % st.colors.length]
        const name = st.options[candIdx]
        const isLeader = topScore > 0 && st.counts[candIdx] === topScore
        const isPhoto = Boolean(st.photos[name])
        const img = getImg(name, candIdx)

        // Emit boost / dust / finish confetti particles
        if (!reduced && sim.boost[candIdx] > 0.25 && Math.random() < 0.65) {
          spawnParticles(
            x - 22 * sc,
            y - (st.theme === 'kart' ? 4 : 10) * sc,
            st.theme === 'kart' ? '#38bdf8' : color,
            st.theme === 'kart' ? 'flame' : 'spark',
            2,
          )
        }
        if (!reduced && st.finished && sim.finishAge > 0.38 && sim.finishAge < 3 && isLeader && Math.random() < 0.28) {
          spawnParticles(x, y - 48 * sc, st.colors[Math.floor(Math.random() * st.colors.length)], 'confetti', 2)
        }

        // Draw runner hurdle right under jumping runner!
        if (st.theme === 'run' && sim.jump[candIdx] > 0.05) {
          const hx = x + (sim.jump[candIdx] - 0.5) * 152 * sc
          ctx.save()
          ctx.strokeStyle = '#ffffff'
          ctx.lineWidth = 3 * sc
          ctx.beginPath()
          ctx.moveTo(hx - 17 * sc, y - 4 * sc)
          ctx.lineTo(hx - 10 * sc, y - 4 * sc)
          ctx.lineTo(hx - 10 * sc, y - 18 * sc)
          ctx.lineTo(hx + 10 * sc, y - 18 * sc)
          ctx.lineTo(hx + 10 * sc, y + 5 * sc)
          ctx.lineTo(hx + 17 * sc, y + 5 * sc)
          ctx.stroke()
          ctx.fillStyle = '#ef4444'
          ctx.translate(hx, y - 18 * sc)
          ctx.transform(sc, 0.38 * sc, 0, sc, 0, 0)
          ctx.fillRect(-13, -3, 26, 6)
          ctx.fillStyle = '#fff'
          for (let k = -12; k < 13; k += 9) ctx.fillRect(k, -3, 4, 6)
          ctx.restore()
        }

        if (st.theme === 'kart') {
          drawKartRacer(
            x,
            y,
            sc,
            candIdx,
            name,
            color,
            sim.phase[candIdx],
            sim.jump[candIdx],
            sim.boost[candIdx],
            sim.drift[candIdx],
            isLeader,
            img,
            isPhoto,
          )
        } else {
          drawRunnerRacer(
            x,
            y,
            sc,
            candIdx,
            name,
            color,
            sim.phase[candIdx],
            sim.jump[candIdx],
            sim.boost[candIdx],
            isLeader,
            st.finished && sim.finishAge > 0.4,
            img,
            isPhoto,
          )
        }
      })

      // Split the ribbon where the first body crosses, including an early paper close.
      if (st.theme === 'run' && (!st.finished || (topScore && sim.finishAge < 1.1))) {
        const cut = Math.max(0, (sim.finishAge - 0.4) / 0.7)
        const split = laneY(visible.indexOf(st.rank[0])) - 24
        ctx.save()
        ctx.globalAlpha = 1 - cut
        for (const end of [trackTop, trackBot]) {
          ctx.beginPath()
          ctx.moveTo(finishX(end) + 7, end)
          ctx.quadraticCurveTo(finishX(split) + 7 + cut * 85, (end + split) / 2,
            finishX(split) + 7 + cut * 50, split + (end - split) * cut)
          ctx.strokeStyle = '#ff244d'
          ctx.lineWidth = 5
          ctx.stroke()
          ctx.strokeStyle = '#ffb1b9'
          ctx.lineWidth = 1
          ctx.stroke()
        }
        ctx.restore()
      }
      // ── 4. Update & Render Particles ──
      for (let p = sim.particles.length - 1; p >= 0; p--) {
        const pt = sim.particles[p]
        pt.life += dt
        if (pt.life >= pt.maxLife) {
          sim.particles.splice(p, 1)
          continue
        }
        pt.x += pt.vx * dt
        pt.y += pt.vy * dt
        if (pt.kind === 'confetti') pt.vy += 260 * dt
        const alpha = 1 - pt.life / pt.maxLife
        ctx.save()
        ctx.globalAlpha = alpha
        ctx.fillStyle = pt.color
        if (pt.kind === 'confetti') {
          ctx.translate(pt.x, pt.y)
          ctx.rotate(pt.life * 9)
          ctx.fillRect(-pt.size / 2, -pt.size * 0.3, pt.size, pt.size * 0.6)
        } else {
          ctx.beginPath()
          ctx.arc(pt.x, pt.y, pt.size * alpha, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.restore()
      }

      ctx.restore()
      // ── 5. SBS VIPON Breaking Pop Banner ──
      if (sim.banner) {
        const bAlpha = Math.min(1, sim.banner.life * 2)
        ctx.save()
        ctx.globalAlpha = bAlpha
        ctx.font = '800 14px Paperlogy, "Pretendard Variable", sans-serif'
        const bw = Math.min(jw - 18, ctx.measureText(sim.banner.text).width + 30)
        const bx = (W - bw) / 2
        const by = 29
        drawRoundRect(bx, by, bw, 30, 15)
        ctx.fillStyle = 'rgba(8, 22, 48, 0.92)'
        ctx.fill()
        ctx.strokeStyle = sim.banner.color
        ctx.lineWidth = 2.2
        ctx.stroke()
        ctx.fillStyle = sim.banner.color
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(sim.banner.text, W / 2, by + 16, bw - 16)
        ctx.restore()
      }

      ctx.restore()

      if (!reduced) {
        raf = requestAnimationFrame(render)
      }
    }

    const invalidate = () => {
      if (!raf) raf = requestAnimationFrame(render)
    }
    redraw.current = invalidate
    const observer = new ResizeObserver(invalidate)
    observer.observe(canvas)
    media.addEventListener('change', invalidate)
    invalidate()
    return () => {
      redraw.current = () => {}
      observer.disconnect()
      media.removeEventListener('change', invalidate)
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div className="race3dWrap">
      <canvas
        ref={canvasRef}
        className="race3dCanvas"
        aria-label={
          theme === 'kart'
            ? '3D 미요 카트라이더 실시간 개표 레이스'
            : '3D 미요 마라톤 달리기 실시간 개표 레이스'
        }
      />
    </div>
  )
}
