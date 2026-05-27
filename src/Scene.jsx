import { useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import Particles from './Particles'
import CoreSphere from './CoreSphere'
import FloatingCards from './FloatingCards'

function CameraRig({ progress }) {
  const { camera, mouse } = useThree()
  const shakeRef = useRef({ x: 0, y: 0 })

  useFrame((state, delta) => {
    // Cinematic camera: far→close→pull back
    // Act 1 (0-0.2): z=12 → z=7 (slow approach)
    // Act 2 (0.2-0.4): z=7 → z=3 (push into sphere)
    // Act 3 (0.4-0.65): z=3 → z=2 (float through cards)
    // Act 4 (0.65-0.85): z=2 → z=2.5 → z=4 (WOW: slight push→pull back)
    // Act 5 (0.85-1.0): z=4 → z=6 (drift away)

    let targetZ
    if (progress < 0.2) {
      targetZ = THREE.MathUtils.mapLinear(progress, 0, 0.2, 12, 7)
    } else if (progress < 0.4) {
      targetZ = THREE.MathUtils.mapLinear(progress, 0.2, 0.4, 7, 3)
    } else if (progress < 0.65) {
      targetZ = THREE.MathUtils.mapLinear(progress, 0.4, 0.65, 3, 2)
    } else if (progress < 0.85) {
      // WOW: small push in then pull out
      const t = (progress - 0.65) / 0.2
      targetZ = 2 + Math.sin(t * Math.PI) * 1.5
    } else {
      targetZ = THREE.MathUtils.mapLinear(progress, 0.85, 1.0, 3.5, 6)
    }

    // Mouse parallax (subtle)
    const mx = mouse.x * 0.5
    const my = -mouse.y * 0.25

    // Smooth follow
    const lerpSpeed = 0.03
    camera.position.z += (targetZ - camera.position.z) * lerpSpeed
    camera.position.x += (mx - camera.position.x) * lerpSpeed
    camera.position.y += (my - camera.position.y) * lerpSpeed

    camera.lookAt(0, 0, 0)

    // Subtle handheld shake
    shakeRef.current.x += (Math.random() - 0.5) * 0.002
    shakeRef.current.y += (Math.random() - 0.5) * 0.002
    camera.position.x += shakeRef.current.x * 0.1
    camera.position.y += shakeRef.current.y * 0.1
    shakeRef.current.x *= 0.9
    shakeRef.current.y *= 0.9
  })

  return null
}

function DynamicLight({ progress }) {
  const lightRef = useRef()
  const { mouse } = useThree()

  useFrame(() => {
    if (!lightRef.current) return
    // Light follows mouse subtly
    lightRef.current.position.x += (mouse.x * 4 - lightRef.current.position.x) * 0.05
    lightRef.current.position.y += (-mouse.y * 2 - lightRef.current.position.y) * 0.05

    // Pulse intensity based on progress (strongest in Act 2)
    const pulseIntensity = progress > 0.15 && progress < 0.45
      ? 1.5 + Math.sin(Date.now() * 0.003) * 0.5
      : 0.8
    lightRef.current.intensity += (pulseIntensity - lightRef.current.intensity) * 0.03
  })

  return (
    <pointLight
      ref={lightRef}
      position={[0, 0, 0]}
      intensity={1}
      distance={10}
      color="#6C5CE7"
    />
  )
}

export default function Scene({ progress }) {
  return (
    <div className="fixed inset-0" style={{ zIndex: 0 }}>
      <Canvas
        camera={{ position: [0, 0, 12], fov: 55, near: 0.1, far: 50 }}
        dpr={[1, 1.5]}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.1,
        }}
        style={{ background: '#000000' }}
      >
        <CameraRig progress={progress} />
        <DynamicLight progress={progress} />
        <ambientLight intensity={0.08} />
        <fog attach="fog" args={['#000000', 5, 28]} />

        <Particles progress={progress} />
        <CoreSphere progress={progress} />
        <FloatingCards progress={progress} />
      </Canvas>
    </div>
  )
}
