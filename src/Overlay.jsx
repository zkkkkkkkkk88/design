import { useState, useEffect, useMemo } from 'react'

export default function Overlay({ progress }) {
  // Determine which act and compute visibility
  const acts = useMemo(() => [
    { id: 'boot', start: 0, end: 0.2, visible: progress >= 0 && progress < 0.28 },
    { id: 'core', start: 0.18, end: 0.42, visible: progress >= 0.18 && progress < 0.50 },
    { id: 'network', start: 0.38, end: 0.68, visible: progress >= 0.38 && progress < 0.72 },
    { id: 'wow', start: 0.62, end: 0.88, visible: progress >= 0.62 && progress < 0.90 },
    { id: 'ending', start: 0.82, end: 1.0, visible: progress >= 0.82 },
  ], [progress])

  const currentAct = acts.findIndex(a => a.visible && progress >= a.start && progress <= a.end)
  const activeActId = currentAct >= 0 ? acts[currentAct].id : 'boot'

  // Compute per-act visibility with crossfade
  const getActVisibility = (actId) => {
    if (actId === activeActId) return 1
    // Fade out previous act
    const idx = acts.findIndex(a => a.id === actId)
    const currentIdx = acts.findIndex(a => a.id === activeActId)
    if (idx === currentIdx - 1 && progress > acts[currentIdx].start) {
      return Math.max(0, 1 - (progress - acts[currentIdx].start) / 0.06)
    }
    return 0
  }

  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center pointer-events-none"
         style={{ zIndex: 10 }}>

      {/* ── Act 1: System Boot ── */}
      <div className="absolute inset-0 flex items-center justify-center"
           style={{ opacity: getActVisibility('boot'), transition: 'opacity 0.6s ease' }}>
        <div className={`text-reveal ${getActVisibility('boot') > 0.5 ? 'text-visible' : 'text-hidden'}`}
             style={{ transitionDelay: getActVisibility('boot') > 0.5 ? '0.2s' : '0s' }}>
          <p className="font-mono text-[10px] tracking-[0.4em] uppercase text-neon-cyan/40 mb-6 text-center">
            System Initializing
          </p>
          <h1 className="font-display text-[clamp(2rem,6vw,5.5rem)] font-bold tracking-wider leading-tight text-white text-glow-purple text-center"
              style={{ wordBreak: 'break-word' }}>
            我构建的是<br />会思考的系统
          </h1>
          <p className="font-body text-base md:text-lg mt-6 text-white/45 tracking-wide text-center"
             style={{ transitionDelay: '0.6s' }}>
            I build systems that think.
          </p>
        </div>
      </div>

      {/* ── Act 2: Consciousness Forms ── */}
      <div className="absolute inset-0 flex items-center justify-center"
           style={{ opacity: getActVisibility('core'), transition: 'opacity 0.6s ease' }}>
        <div className={`text-reveal ${getActVisibility('core') > 0.5 ? 'text-visible' : 'text-hidden'} text-center`}
             style={{ transitionDelay: getActVisibility('core') > 0.5 ? '0.4s' : '0s' }}>
          <p className="font-mono text-xs tracking-[0.35em] uppercase text-neon-cyan/50 mb-2 animate-breathe">
            Consciousness Emerging
          </p>
          <p className="font-body text-sm text-white/30">移动光标，点击球体</p>
        </div>
      </div>

      {/* ── Act 3: Memory Network ── */}
      <div className="absolute inset-0 flex items-center justify-center"
           style={{ opacity: getActVisibility('network'), transition: 'opacity 0.6s ease' }}>
        <div className={`text-reveal ${getActVisibility('network') > 0.5 ? 'text-visible' : 'text-hidden'} text-center`}
             style={{ transitionDelay: getActVisibility('network') > 0.5 ? '0.3s' : '0s' }}>
          <p className="font-mono text-[10px] tracking-[0.35em] uppercase text-neon-cyan/40 mb-3">
            Memory Network Active
          </p>
          <p className="font-display text-2xl md:text-3xl font-semibold text-white/70 text-glow-purple">
            记忆形成网络
          </p>
        </div>
      </div>

      {/* ── Act 4: WOW Moment ── */}
      <div className="absolute inset-0 flex items-center justify-center"
           style={{ opacity: getActVisibility('wow'), transition: 'opacity 0.6s ease' }}>
        <div className={`text-reveal ${getActVisibility('wow') > 0.5 ? 'text-visible' : 'text-hidden'} text-center`}
             style={{ transitionDelay: getActVisibility('wow') > 0.5 ? '0.5s' : '0s' }}>
          <p className="font-display text-[clamp(2.5rem,8vw,7rem)] font-bold text-white text-glow-strong tracking-wide leading-none">
            MACHINE<br />REMEMBERS
          </p>
        </div>
      </div>

      {/* ── Act 5: Ending ── */}
      <div className="absolute inset-0 flex items-center justify-center"
           style={{ opacity: getActVisibility('ending'), transition: 'opacity 0.6s ease' }}>
        <div className={`text-reveal ${getActVisibility('ending') > 0.5 ? 'text-visible' : 'text-hidden'} text-center`}
             style={{ transitionDelay: getActVisibility('ending') > 0.5 ? '0.6s' : '0s' }}>
          <p className="font-display text-3xl md:text-5xl font-bold text-white/70 text-glow-purple leading-relaxed">
            一切痕迹<br />都被记住
          </p>
          <p className="font-mono text-[10px] tracking-[0.45em] uppercase text-white/15 mt-8">
            Session terminated. Data preserved.
          </p>
        </div>
      </div>

      {/* ── Section indicator dots ── */}
      <div className="fixed right-5 top-1/2 -translate-y-1/2 flex flex-col gap-4 z-20">
        {['boot', 'core', 'network', 'wow', 'ending'].map((id, i) => (
          <div
            key={id}
            className="transition-all duration-500 rounded-full"
            style={{
              width: activeActId === id ? 3 : 2,
              height: activeActId === id ? 28 : 8,
              backgroundColor: activeActId === id
                ? 'rgba(108,92,231,0.85)'
                : 'rgba(255,255,255,0.12)',
              boxShadow: activeActId === id
                ? '0 0 14px rgba(108,92,231,0.7)'
                : 'none',
            }}
          />
        ))}
      </div>
    </div>
  )
}
