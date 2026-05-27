import { useRef, useMemo, useCallback } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

// ─── Breathing sphere shaders ──────────────────────────
const VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying float vDisplacement;
  uniform float uTime;
  uniform float uBreathe;

  // Simple 3D noise-like wave
  float wave(vec3 p, float t) {
    return sin(p.x * 3.2 + t) * cos(p.y * 3.7 + t * 0.8) * sin(p.z * 3.5 + t * 0.6)
         + sin(p.x * 7.1 + t * 1.3) * cos(p.z * 7.3 + t * 0.9) * 0.4
         + sin(p.y * 11.0 + t * 0.5) * sin(p.z * 10.5 + t * 1.1) * 0.2;
  }

  void main() {
    float displacement = wave(position, uTime) * 0.06 * uBreathe;
    vec3 newPos = position + normal * displacement;
    vec4 world = modelMatrix * vec4(newPos, 1.0);
    vWorldPos = world.xyz;
    vLocalPos = newPos;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vDisplacement = displacement;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(newPos, 1.0);
  }
`

const FRAGMENT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying float vDisplacement;
  uniform vec3 uViewPos;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uBreathe;

  void main() {
    vec3 viewDir = normalize(uViewPos - vWorldPos);
    float fresnel = 1.0 - abs(dot(viewDir, vNormal));
    fresnel = pow(fresnel, 2.0);

    // Base alpha from fresnel
    float alpha = fresnel * 0.5 * uOpacity;

    // Inner fill — subtle
    alpha += 0.035 * uOpacity;

    // Breathing pulse
    float pulse = sin(uTime * 1.8) * 0.5 + 0.5;
    alpha += fresnel * 0.25 * pulse * uBreathe * uOpacity;

    // Internal flow — noise-based color shifts
    float flow = sin(vLocalPos.x * 5.0 + uTime * 0.7) * cos(vLocalPos.y * 5.0 + uTime * 0.5) * sin(vLocalPos.z * 5.0 + uTime * 0.6);
    float veinPattern = abs(flow);
    float veinGlow = smoothstep(0.5, 0.9, veinPattern) * fresnel * 0.2 * uBreathe * uOpacity;

    // Color: purple core → cyan edge
    vec3 coreColor = vec3(0.424, 0.361, 0.906);  // #6C5CE7
    vec3 edgeColor = vec3(0.0, 0.824, 1.0);       // #00D2FF
    vec3 col = mix(coreColor, edgeColor, fresnel);

    // White hot rim
    col = mix(col, vec3(1.0), pow(fresnel, 5.5) * 0.25);

    // Vein glow adds cyan
    col += vec3(0.0, 0.6, 0.9) * veinGlow;

    // Displacement highlight
    col += vec3(0.3, 0.2, 0.8) * (vDisplacement * 3.0 + 0.5) * fresnel * 0.15 * uOpacity;

    gl_FragColor = vec4(col, alpha);
  }
`

// ─── Orbiting ring particles ──────────────────────────
const RING_VERTEX = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  uniform float uTime;
  attribute float aOffset;
  attribute float aSpeed;
  attribute float aRadius;
  attribute float aHeight;
  void main() {
    float angle = uTime * aSpeed + aOffset;
    vec3 pos = vec3(
      cos(angle) * aRadius,
      sin(uTime * 0.3 + aOffset) * aHeight,
      sin(angle) * aRadius
    );
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = 3.5 * (200.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
    vColor = color;
    vAlpha = 0.6;
  }
`

const RING_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float alpha = (1.0 - smoothstep(0.0, 0.5, d)) * vAlpha;
    gl_FragColor = vec4(vColor, alpha);
  }
`

function buildRings() {
  const count = 200
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const offsets = new Float32Array(count)
  const speeds = new Float32Array(count)
  const radii = new Float32Array(count)
  const heights = new Float32Array(count)

  const c1 = new THREE.Color('#6C5CE7')
  const c2 = new THREE.Color('#00D2FF')

  for (let i = 0; i < count; i++) {
    offsets[i] = Math.random() * Math.PI * 2
    speeds[i] = 0.12 + Math.random() * 0.5
    radii[i] = 1.65 + Math.random() * 1.8
    heights[i] = 0.25 + Math.random() * 1.2
    const col = c1.clone().lerp(c2, Math.random())
    colors[i * 3] = col.r
    colors[i * 3 + 1] = col.g
    colors[i * 3 + 2] = col.b
  }

  return { positions, colors, offsets, speeds, radii, heights }
}

export default function CoreSphere({ progress }) {
  const sphereRef = useRef()
  const ringRef = useRef()
  const { camera } = useThree()

  // Opacity: fade in Act 2, fade out early Act 3
  const opacity = useMemo(() => {
    if (progress < 0.18) return 0
    if (progress < 0.25) return (progress - 0.18) / 0.07
    if (progress < 0.42) return 1
    if (progress < 0.50) return 1 - (progress - 0.42) / 0.08
    return 0
  }, [progress])

  // Breathe factor: strongest in Act 2
  const breatheFactor = useMemo(() => {
    if (progress < 0.2 || progress > 0.45) return 0
    const t = (progress - 0.2) / 0.25
    return Math.sin(t * Math.PI)
  }, [progress])

  const sphereMat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      uViewPos: { value: new THREE.Vector3() },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uBreathe: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }), [])

  const { positions, colors, offsets, speeds, radii, heights } = useMemo(buildRings, [])
  const ringGeo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    g.setAttribute('aOffset', new THREE.BufferAttribute(offsets, 1))
    g.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1))
    g.setAttribute('aRadius', new THREE.BufferAttribute(radii, 1))
    g.setAttribute('aHeight', new THREE.BufferAttribute(heights, 1))
    return g
  }, [positions, colors, offsets, speeds, radii, heights])

  const ringMat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: RING_VERTEX,
    fragmentShader: RING_FRAGMENT,
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
  }), [])

  const explodeRef = useRef({ active: false, startTime: 0 })

  useFrame(({ clock }) => {
    const t = clock.elapsedTime

    sphereMat.uniforms.uTime.value = t
    sphereMat.uniforms.uOpacity.value = opacity
    sphereMat.uniforms.uBreathe.value = breatheFactor
    sphereMat.uniforms.uViewPos.value.copy(camera.position)

    ringMat.uniforms.uTime.value = t

    // Breathing scale oscillation
    if (sphereRef.current) {
      const baseScale = 1
      const breathe = Math.sin(t * 1.5) * 0.04 + Math.sin(t * 2.3) * 0.02
      const explodeScale = explodeRef.current.active
        ? 1 + Math.sin((t - explodeRef.current.startTime) * 10) * 0.3
        : 0
      const targetScale = baseScale + breathe * breatheFactor + explodeScale
      sphereRef.current.scale.lerp(
        new THREE.Vector3(targetScale, targetScale, targetScale),
        0.1
      )
    }

    if (ringRef.current) {
      ringRef.current.visible = opacity > 0.05
    }

    // Reset explode
    if (explodeRef.current.active && t - explodeRef.current.startTime > 0.8) {
      explodeRef.current.active = false
    }
  })

  if (opacity <= 0.01) return null

  return (
    <group>
      <mesh ref={sphereRef} material={sphereMat}>
        <sphereGeometry args={[1.5, 72, 72]} />
      </mesh>
      <points ref={ringRef} geometry={ringGeo} material={ringMat} />
    </group>
  )
}
