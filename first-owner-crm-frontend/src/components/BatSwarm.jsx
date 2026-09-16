/*
 * Batman wallpaper layer — background me bat-signal ki roshni, aur chamgadad
 * jo chaaro taraf se udte hue EK point (signal) par aakar gayab ho jaate hain.
 *
 * Pura CSS animation hai (koi JS loop nahi), isliye content ke upar koi load
 * nahi padta. pointer-events: none — clicks neeche wale UI tak jaate hain.
 */

// Har bat ka apna start point (screen ke bahar se), size, speed aur delay.
// Ek baar bana lete hain — render par naye random se bats "jump" karti dikhti.
const BATS = Array.from({ length: 22 }, (_, i) => {
  const angle = (i / 22) * Math.PI * 2 + (i % 3) * 0.4
  const dist = 42 + ((i * 37) % 38) // vw/vh me — screen ke kinare se bahar
  return {
    sx: `${(Math.cos(angle) * dist).toFixed(1)}vw`,
    sy: `${(Math.sin(angle) * dist * 0.75).toFixed(1)}vh`,
    size: 14 + ((i * 13) % 20),
    dur: 9 + ((i * 7) % 9),
    delay: -((i * 1.7) % 14),
    flap: 0.28 + ((i % 5) * 0.06),
  }
})

export default function BatSwarm() {
  return (
    <div className="bat-layer" aria-hidden>
      <div className="bat-signal" />
      {BATS.map((b, i) => (
        <span
          key={i}
          className="bat"
          style={{
            '--sx': b.sx,
            '--sy': b.sy,
            '--size': `${b.size}px`,
            animationDuration: `${b.dur}s`,
            animationDelay: `${b.delay}s`,
          }}
        >
          <svg viewBox="0 0 64 24" width="100%" height="100%" style={{ animationDuration: `${b.flap}s` }}>
            {/* Classic bat silhouette — ek hi path, dono wings */}
            <path
              fill="currentColor"
              d="M32 4c-1.6 0-2.8 1.5-3.4 3.2-1.1-1.4-2.6-2.6-4.6-3.4-3.4-1.3-7.6-1-10.9.7 1.6.6 2.6 1.6 3 3-2.6-.8-5.9-.6-8.6.6-3 1.3-5.4 3.7-6.5 6.5 2.3-1.4 4.9-1.9 7.3-1.4-1.5 1.2-2.6 2.9-3 4.8 3.2-2.4 7.2-3.1 10.9-2.1 3 .8 5.6 2.6 8 4.9 1.9 1.8 3.5 3.6 5.8 3.6s3.9-1.8 5.8-3.6c2.4-2.3 5-4.1 8-4.9 3.7-1 7.7-.3 10.9 2.1-.4-1.9-1.5-3.6-3-4.8 2.4-.5 5 0 7.3 1.4-1.1-2.8-3.5-5.2-6.5-6.5-2.7-1.2-6-1.4-8.6-.6.4-1.4 1.4-2.4 3-3-3.3-1.7-7.5-2-10.9-.7-2 .8-3.5 2-4.6 3.4C34.8 5.5 33.6 4 32 4z"
            />
          </svg>
        </span>
      ))}
    </div>
  )
}
