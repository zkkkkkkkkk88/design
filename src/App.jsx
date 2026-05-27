import { useState, useEffect, useRef } from 'react'
import Lenis from 'lenis'
import Scene from './Scene'
import Overlay from './Overlay'

export default function App() {
  const [progress, setProgress] = useState(0)
  const progressRef = useRef(0)

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    })

    function raf(time) {
      lenis.raf(time)
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight
      if (maxScroll > 0) {
        const p = Math.max(0, Math.min(1, lenis.scroll / maxScroll))
        progressRef.current = p
        setProgress(p)
      }
      requestAnimationFrame(raf)
    }
    requestAnimationFrame(raf)

    return () => lenis.destroy()
  }, [])

  return (
    <div className="relative bg-black">
      <Scene progress={progress} />
      <Overlay progress={progress} />

      {/* Cinematic post-processing stack */}
      <div className="grain-overlay" />
      <div className="scanlines" />
      <div className="vignette" />

      <div style={{ height: '500vh', pointerEvents: 'none' }} />
    </div>
  )
}
