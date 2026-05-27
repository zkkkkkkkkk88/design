import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'

const CARDS = [
  {
    id: 'neural',
    label: 'NEURAL CORE',
    value: '1.2P',
    sub: 'Synaptic ops/s',
    desc: '分布式推理引擎，跨越 7,200 个张量核心同时运转。',
    basePos: [-3.0, 0.4, -1.0],
    color: '#6C5CE7',
  },
  {
    id: 'memory',
    label: 'MEMORY BANK',
    value: '8.6Y',
    sub: 'Context window',
    desc: '长期记忆持久化，关联检索每一次对话脉络。',
    basePos: [0, -0.15, 1.8],
    color: '#9277FF',
  },
  {
    id: 'quantum',
    label: 'QUANTUM LINK',
    value: '∞',
    sub: 'Entanglement depth',
    desc: '跨实例非局域关联，平行世界的信息共振。',
    basePos: [3.0, 0.2, -0.8],
    color: '#00D2FF',
  },
]

function Card({ card, index, progress, cardProgress, isCenter }) {
  const groupRef = useRef()

  useFrame(() => {
    if (!groupRef.current) return

    // Float animation
    const t = Date.now() * 0.001
    const floatY = Math.sin(t * 0.6 + index * 1.5) * 0.15
    const floatX = Math.cos(t * 0.45 + index * 1.2) * 0.1

    groupRef.current.position.y = card.basePos[1] + floatY
    groupRef.current.position.x = card.basePos[0] + floatX

    // Brightness: center card glows more
    const scale = isCenter ? 1.05 + Math.sin(t * 0.8) * 0.03 : 0.92
    groupRef.current.scale.lerp(
      new THREE.Vector3(scale, scale, scale),
      0.05
    )
  })

  return (
    <group ref={groupRef} position={card.basePos}>
      <Html transform distanceFactor={5} zIndexRange={[10, 50]} center>
        <div
          className="glass-panel corner-bracket rounded-lg"
          style={{
            width: 240,
            padding: '28px 24px',
            opacity: cardProgress,
            transform: `scale(${cardProgress})`,
            transition: 'opacity 0.5s ease, transform 0.5s ease',
            borderColor: isCenter
              ? `rgba(108, 92, 231, 0.3)`
              : 'rgba(255,255,255,0.05)',
            boxShadow: isCenter
              ? '0 0 60px rgba(108, 92, 231, 0.12), inset 0 0 40px rgba(108, 92, 231, 0.02)'
              : 'none',
          }}
        >
          <p className="hud-line font-mono text-[10px] tracking-[0.25em] uppercase mb-4"
             style={{ color: `${card.color}99` }}>
            {card.label}
          </p>
          <p className="font-display text-4xl font-bold text-white text-glow-cyan mb-2"
             style={{ textShadow: isCenter ? `0 0 30px ${card.color}66` : 'none' }}>
            {card.value}
          </p>
          <p className="font-mono text-xs text-white/35 mb-3">{card.sub}</p>
          <p className="font-body text-sm text-white/45 leading-relaxed">{card.desc}</p>
        </div>
      </Html>
    </group>
  )
}

export default function FloatingCards({ progress }) {
  // Visible in Act 3 (progress 0.4 - 0.65)
  const actProgress = useMemo(() => {
    if (progress < 0.38) return 0
    if (progress < 0.45) return (progress - 0.38) / 0.07
    if (progress < 0.62) return 1
    if (progress < 0.68) return 1 - (progress - 0.62) / 0.06
    return 0
  }, [progress])

  if (actProgress <= 0.01) return null

  return (
    <group>
      {CARDS.map((card, i) => {
        const isCenter = i === 1
        // Staggered fade in
        const staggerDelay = i * 0.15
        const cardProgress = Math.max(0, Math.min(1, (actProgress - staggerDelay) / 0.6))

        return (
          <Card
            key={card.id}
            card={card}
            index={i}
            progress={progress}
            cardProgress={cardProgress}
            isCenter={isCenter}
          />
        )
      })}
    </group>
  )
}
