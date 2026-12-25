import * as m from 'framer-motion/m'

const ease = [0.2, 0.8, 0.2, 1]
const group = (gap, delay) => ({ show: { transition: { staggerChildren: gap, delayChildren: delay } } })
const rise = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease } } }

/**
 * Children (Item) come in one after another: at once (the default), or when scrolled into view (inView).
 * Used inside AppShell, which loads the animation features.
 */
export function Stagger({ as = 'div', inView, gap = 0.06, delay = 0, children, ...rest }) {
  const Tag = m[as]
  const when = inView ? { whileInView: 'show', viewport: { once: true, margin: '0px 0px -8% 0px' } } : { animate: 'show' }
  return <Tag initial="hidden" {...when} variants={group(gap, delay)} {...rest}>{children}</Tag>
}

export function Item({ as = 'div', children, ...rest }) {
  const Tag = m[as]
  return <Tag variants={rise} {...rest}>{children}</Tag>
}
