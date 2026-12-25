import { AnimatePresence, LazyMotion, MotionConfig, domMax } from 'framer-motion'
import * as m from 'framer-motion/m'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

const list = { show: { transition: { staggerChildren: 0.035, delayChildren: 0.08 } } }
const entry = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.32, ease: [0.2, 0.8, 0.2, 1] } } }

/** One row of a sheet: slides in after the one before it. */
export const SheetItem = ({ children }) => <m.div variants={entry}>{children}</m.div>

/** A panel that slides up from the bottom of a phone screen. Swipe it down, tap outside or press Escape to close. */
export default function Sheet({ open, onClose, label, children }) {
  const panel = useRef(null)
  useEffect(() => {
    if (!open) return
    const before = document.activeElement
    const key = (e) => { if (e.key === 'Escape') onClose() }
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    addEventListener('keydown', key)
    panel.current?.focus({ preventScroll: true })
    return () => {
      removeEventListener('keydown', key)
      document.body.style.overflow = overflow
      before?.focus?.({ preventScroll: true })
    }
  }, [open, onClose])

  // Into <body>: a blurred header would otherwise trap a fixed panel inside itself.
  return createPortal(
    <LazyMotion features={domMax}>
      <MotionConfig reducedMotion="user">
        <AnimatePresence>
          {open && (
            <div className="menu" role="dialog" aria-modal="true" aria-label={label}>
              <m.div className="menu-scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />
              <m.div ref={panel} tabIndex={-1} className="menu-sheet" style={{ outline: 'none' }}
                initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 34, stiffness: 340 }}
                drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.04, bottom: 0.7 }}
                onDragEnd={(_, info) => { if (info.offset.y > 90 || info.velocity.y > 600) onClose() }}>
                <div className="grab" aria-hidden />
                <m.div className="stack" style={{ '--gap': '.35rem' }} variants={list} initial="hidden" animate="show">{children}</m.div>
              </m.div>
            </div>
          )}
        </AnimatePresence>
      </MotionConfig>
    </LazyMotion>,
    document.body,
  )
}
