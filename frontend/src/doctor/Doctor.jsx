import { useEffect, useRef, useState } from 'react'

const light = () => navigator.connection?.saveData || (navigator.deviceMemory && navigator.deviceMemory < 3)

/**
 * The 3D doctor. A still picture shows first and stays if the device can't, or shouldn't, run 3D.
 * mood: idle | greet | listening | thinking | speaking | concerned
 */
export default function Doctor({ mood = 'idle', className = '' }) {
  const holder = useRef(null)
  const scene = useRef(null)
  const latest = useRef(mood)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (light()) return
    let gone = false
    const canvas = document.createElement('canvas')
    const start = () => import('./scene').then(({ createDoctor }) => {
      if (gone) return
      scene.current = createDoctor(canvas, latest.current)
      if (!scene.current) return
      holder.current.append(canvas)
      setReady(true)
    }).catch(() => {}) // the picture is already there
    // Let the page itself finish first.
    const idle = window.requestIdleCallback ? requestIdleCallback(start, { timeout: 1200 }) : setTimeout(start, 250)
    return () => {
      gone = true
      window.cancelIdleCallback ? cancelIdleCallback(idle) : clearTimeout(idle)
      scene.current?.dispose()
      scene.current = null
      canvas.remove()
      setReady(false)
    }
  }, [])

  useEffect(() => { latest.current = mood; scene.current?.setMood(mood) }, [mood])

  return (
    <div ref={holder} className={`doctor ${className}`} aria-hidden>
      <img src="/doctor.webp" alt="" width="640" height="640" style={{ opacity: ready ? 0 : 1 }} />
    </div>
  )
}
