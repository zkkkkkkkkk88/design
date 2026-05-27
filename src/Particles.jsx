import { useRef, useMemo, useEffect, useCallback } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

const COUNT = 3000
const SPHERE_R = 1.6
const SCATTER_R = 8

// ─── Shaders ───────────────────────────────────────────
const VERTEX = /* glsl */ `
  attribute float aSize;
  varying vec3 vColor;
  varying float vAlpha;
  uniform float uTime;
  uniform float uPixelRatio;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPixelRatio * (300.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
    vColor = color;
    vAlpha = smoothstep(18.0, 2.0, -mv.z) * 0.78;
  }
`

const FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float core = 1.0 - smoothstep(0.0, 0.25, d);
    float glow = exp(-d * 4.0) * 0.38;
    float alpha = (core * 0.7 + glow) * vAlpha;
    if (alpha < 0.01) discard;
    vec3 col = mix(vec3(1.0), vColor, smoothstep(0.0, 0.4, d));
    gl_FragColor = vec4(col, alpha);
  }
`

// ─── Text Position Generator ───────────────────────────
function generateTextPositions(text, font, count) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 220
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.font = font
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 512, 110)

  const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const points = []

  for (let y = 0; y < canvas.height; y += 2) {
    for (let x = 0; x < canvas.width; x += 3) {
      const i = (y * canvas.width + x) * 4
      if (img.data[i + 3] > 100) {
        points.push({
          x: (x - 512) / 420,
          y: -(y - 110) / 420,
          z: (Math.random() - 0.5) * 0.25,
        })
      }
    }
  }

  // Ensure we have enough points
  if (points.length === 0) return Array.from({ length: count }, () => ({ x: 0, y: 0, z: 0 }))

  const result = []
  for (let i = 0; i < count; i++) {
    const src = points[Math.floor(Math.random() * points.length)]
    result.push({
      x: src.x + (Math.random() - 0.5) * 0.04,
      y: src.y + (Math.random() - 0.5) * 0.04,
      z: src.z + (Math.random() - 0.5) * 0.08,
    })
  }
  return result
}

// ─── Build particle data ───────────────────────────────
function buildData() {
  const scattered = new Float32Array(COUNT * 3)
  const sphereTargets = new Float32Array(COUNT * 3)
  const colors = new Float32Array(COUNT * 3)
  const sizes = new Float32Array(COUNT)

  const c1 = new THREE.Color('#6C5CE7')
  const c2 = new THREE.Color('#00D2FF')
  const white = new THREE.Color('#ffffff')

  for (let i = 0; i < COUNT; i++) {
    const i3 = i * 3

    // scattered: uniform in sphere
    const sr = SCATTER_R * Math.cbrt(Math.random())
    const sp = Math.acos(2 * Math.random() - 1)
    const st = Math.random() * Math.PI * 2
    scattered[i3] = sr * Math.sin(sp) * Math.cos(st)
    scattered[i3 + 1] = sr * Math.sin(sp) * Math.sin(st)
    scattered[i3 + 2] = sr * Math.cos(sp)

    // sphere surface
    const cr = SPHERE_R + (Math.random() - 0.5) * 0.3
    const cp = Math.acos(2 * Math.random() - 1)
    const ct = Math.random() * Math.PI * 2
    sphereTargets[i3] = cr * Math.sin(cp) * Math.cos(ct)
    sphereTargets[i3 + 1] = cr * Math.sin(cp) * Math.sin(ct)
    sphereTargets[i3 + 2] = cr * Math.cos(cp)

    // color
    const t = Math.random()
    const col = c1.clone().lerp(c2, t).lerp(white, Math.random() * 0.12)
    colors[i3] = col.r
    colors[i3 + 1] = col.g
    colors[i3 + 2] = col.b

    sizes[i] = 0.018 + Math.random() * 0.06
  }

  // text targets for WOW moment
  const textTargetsRaw = generateTextPositions(
    'MACHINE REMEMBERS',
    'bold 72px "DM Sans", "Noto Sans SC", sans-serif',
    COUNT
  )
  const textTargets = new Float32Array(COUNT * 3)
  for (let i = 0; i < COUNT; i++) {
    const p = textTargetsRaw[i]
    // Scale and position the text in 3D space (centered at origin, z=0 plane)
    textTargets[i * 3] = p.x * 6
    textTargets[i * 3 + 1] = p.y * 6
    textTargets[i * 3 + 2] = p.z * 3
  }

  return { scattered, sphereTargets, textTargets, colors, sizes }
}

export default function Particles({ progress }) {
  const pointsRef = useRef()
  const { mouse, clock } = useThree()
  const explodeRef = useRef({ active: false, startTime: 0 })

  const { scattered, sphereTargets, textTargets, colors, sizes } = useMemo(buildData, [])
  const currentPos = useRef(new Float32Array(COUNT * 3))

  useMemo(() => { currentPos.current.set(scattered) }, [scattered])

  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(currentPos.current, 3))
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    g.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    return g
  }, [colors, sizes])

  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
  }), [])

  // Click handler for sphere explosion (Act 2)
  const onClick = useCallback(() => {
    if (progress >= 0.2 && progress < 0.4 && !explodeRef.current.active) {
      explodeRef.current = { active: true, startTime: clock.elapsedTime }
    }
  }, [progress, clock])

  useEffect(() => {
    window.addEventListener('click', onClick)
    return () => window.removeEventListener('click', onClick)
  }, [onClick])

  useFrame(() => {
    const pos = currentPos.current
    const t = clock.elapsedTime
    mat.uniforms.uTime.value = t

    const exp = explodeRef.current
    const expElapsed = exp.active ? t - exp.startTime : 999
    const isExploding = exp.active && expElapsed < 0.7
    const isReforming = exp.active && expElapsed >= 0.7 && expElapsed < 2.0
    if (exp.active && expElapsed >= 2.0) exp.active = false

    for (let i = 0; i < COUNT; i++) {
      const i3 = i * 3

      // ── Determine target based on act ──
      let tx, ty, tz

      if (progress < 0.2) {
        // Act 1: System Boot — stars drift slowly forward
        const drift = progress / 0.2 // 0→1
        tx = scattered[i3]
        ty = scattered[i3 + 1]
        tz = scattered[i3 + 2] * (1 + drift * 0.5) // compress z slightly

      } else if (progress < 0.4) {
        // Act 2: Consciousness Forms — converge to sphere
        const t2 = Math.min(1, (progress - 0.2) / 0.15) // fast converge
        tx = scattered[i3] + (sphereTargets[i3] - scattered[i3]) * t2
        ty = scattered[i3 + 1] + (sphereTargets[i3 + 1] - scattered[i3 + 1]) * t2
        tz = scattered[i3 + 2] + (sphereTargets[i3 + 2] - scattered[i3 + 2]) * t2

        // mouse attraction
        if (t2 > 0.5) {
          const influence = (t2 - 0.5) * 2 * 1.5
          const dx = pos[i3] - mouse.x * 2.5
          const dy = pos[i3 + 1] + mouse.y * 2
          const dist = Math.sqrt(dx * dx + dy * dy)
          if (dist < 3) {
            const pull = (1 - dist / 3) * influence * 0.08
            tx += mouse.x * pull * 2.5
            ty -= mouse.y * pull * 2
          }
        }

      } else if (progress < 0.65) {
        // Act 3: Memory Network — disperse to wide scattered
        const t3 = Math.min(1, (progress - 0.4) / 0.2)
        tx = sphereTargets[i3] + (scattered[i3] - sphereTargets[i3]) * t3
        ty = sphereTargets[i3 + 1] + (scattered[i3 + 1] - sphereTargets[i3 + 1]) * t3
        tz = sphereTargets[i3 + 2] + (scattered[i3 + 2] - sphereTargets[i3 + 2]) * t3

      } else if (progress < 0.85) {
        // Act 4: WOW Moment — converge to text → explode
        const t4 = (progress - 0.65) / 0.2 // 0→1 within act 4
        if (t4 < 0.45) {
          // converge to text (fast)
          const converge = Math.min(1, t4 / 0.45)
          const eased = 1 - Math.pow(1 - converge, 3) // ease-out
          tx = scattered[i3] + (textTargets[i3] - scattered[i3]) * eased
          ty = scattered[i3 + 1] + (textTargets[i3 + 1] - scattered[i3 + 1]) * eased
          tz = scattered[i3 + 2] + (textTargets[i3 + 2] - scattered[i3 + 2]) * eased
        } else if (t4 < 0.65) {
          // hold text
          tx = textTargets[i3]
          ty = textTargets[i3 + 1]
          tz = textTargets[i3 + 2]
        } else {
          // explode outward
          const explodeT = (t4 - 0.65) / 0.35
          const power = explodeT * 15
          const dx = textTargets[i3] || 0.01
          const dy = textTargets[i3 + 1] || 0.01
          const dz = textTargets[i3 + 2] || 0.01
          const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.01
          tx = textTargets[i3] + (dx / len) * power * (0.5 + Math.random() * 1.5)
          ty = textTargets[i3 + 1] + (dy / len) * power * (0.5 + Math.random() * 1.5)
          tz = textTargets[i3 + 2] + (dz / len + (Math.random() - 0.5)) * power * 0.5
        }
      } else {
        // Act 5: Ending — dissipate
        const t5 = Math.min(1, (progress - 0.85) / 0.15)
        tx = scattered[i3] * (1 + t5 * 3) // drift far away
        ty = scattered[i3 + 1] * (1 + t5 * 2)
        tz = scattered[i3 + 2] * (1 + t5 * 3)
      }

      // ── Apply explosion from click ──
      if (isExploding) {
        const power = (1 - expElapsed / 0.7) * 4
        const dx = pos[i3] || 0.01
        const dy = pos[i3 + 1] || 0.01
        const dz = pos[i3 + 2] || 0.01
        const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.01
        tx += (dx / len) * power
        ty += (dy / len) * power
        tz += (dz / len) * power
      }

      // ── Lerp toward target ──
      const speed = isExploding ? 0.15 : isReforming ? 0.04 : 0.03
      pos[i3] += (tx - pos[i3]) * speed
      pos[i3 + 1] += (ty - pos[i3 + 1]) * speed
      pos[i3 + 2] += (tz - pos[i3 + 2]) * speed

      // ── Subtle floating ──
      const phase = i * 0.013
      if (!isExploding) {
        pos[i3] += Math.sin(t * 0.3 + phase) * 0.0006
        pos[i3 + 1] += Math.cos(t * 0.25 + phase) * 0.0006
        pos[i3 + 2] += Math.sin(t * 0.28 + phase + 1) * 0.0006
      }
    }

    pointsRef.current.geometry.attributes.position.needsUpdate = true
  })

  return <points ref={pointsRef} geometry={geo} material={mat} />
}
