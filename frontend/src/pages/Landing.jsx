import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { Fragment, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import SiteFooter from '../components/SiteFooter'
import { SiteHeader, usePageTitle } from '../components/ui'
import Doctor from '../doctor/Doctor'
import { draft, recall } from '../lib/store'
import '../styles/landing.css'

gsap.registerPlugin(useGSAP, ScrollTrigger)

const noChange = () => () => {}

const STEPS = [
  { tab: 'Talk', title: <>Say it <em>your way</em></>, text: 'Type or speak in your own language. Pulse asks one short question at a time and remembers what you already said.' },
  { tab: 'Understand', title: <>See what it <em>could be</em></>, text: 'A plain summary: how soon to act, what might be going on, and a link to the medical source behind it.' },
  { tab: 'Act', title: <>Walk in <em>prepared</em></>, text: 'One page for your doctor with your own words, and real hospitals, clinics and pharmacies near you.' },
]
const PHRASES = ['My head has been pounding since morning', 'मुझे तीन दिन से बुखार है', 'Me arde al orinar', 'pet mein dard ho raha hai',
  'J’ai mal à la gorge', 'મને ચક્કર આવે છે', '夜眠れません', 'Mein Knie tut weh', 'أشعر بألم في ظهري', 'Ninaumwa na tumbo']
const NEVER = [
  ['Diagnose you.', 'Only a professional who can examine you can do that.'],
  ['Name a dose.', 'Medicines are for your doctor or pharmacist to decide.'],
  ['Hide its sources.', 'Suggestions link to MedlinePlus, from the U.S. National Library of Medicine.'],
  ['Pretend to be human.', 'It is AI, it can be wrong, and it says so.'],
  ['Sell your data.', 'No ads and no trackers. Download or delete everything yourself.'],
]
const FAQ = [
  ['Is Pulse a doctor?', 'No. Pulse is an AI guide that helps you describe symptoms and prepare for a real appointment. It does not diagnose or treat, and no doctor reviews your chat.'],
  ['What if it is an emergency?', 'Do not use Pulse. Call your local emergency number at once. Pulse checks each answer for warning signs and will tell you to get help, but it cannot catch everything.'],
  ['Which languages work?', 'Write in the language you think in, including Hindi typed in English letters. Results are strongest in widely spoken languages. Menus are in English for now.'],
  ['What happens to what I write?', 'It is stored in your private account so that you can come back to it. AI models see your answers but not your name or email. You decide whether your assessments help improve Pulse.'],
  ['What does it cost?', 'Nothing. Pulse runs on free services, so there is a daily limit.'],
]
const TEAM = [
  { name: 'Sharan Soni', links: [['GitHub', 'https://github.com/quirky-sharan'], ['LinkedIn', 'https://www.linkedin.com/in/sharan-soni-/'], ['Instagram', 'https://www.instagram.com/quirky_sharan/'], ['Email', 'mailto:imsharansoni@gmail.com']] },
  { name: 'Devatman Pal', links: [] },
]

/** Splits a sentence so each word can light up as it is scrolled past. *word* is set in serif, [word] is highlighted. */
const Words = ({ children }) => children.split(' ').map((raw, i) => {
  const word = raw.replace(/[*[\]]/g, '')
  return (
    <Fragment key={i}>
      <span className="word">{raw.includes('[') ? <span className="mark">{word}</span> : raw.includes('*') ? <em>{word}</em> : word}</span>{' '}
    </Fragment>
  )
})

/** The sticky example on wide screens shows one step at a time. On phones each step carries its own (only). */
function Example({ step, only }) {
  const scene = (n) => (only === undefined ? `scene ${step === n ? 'on' : ''}` : 'scene on')
  const shows = (n) => only === undefined || only === n
  return (
    <div className={`example ${only === undefined ? '' : 'static'}`} aria-hidden>
      <p className="label">Example</p>
      {shows(0) && <div className={scene(0)}>
        <p className="line you">Splitting headache behind my right eye, light makes it worse</p>
        <p className="line pulse">That sounds rough. Did you notice anything just before it started, like flashing lights or tingling?</p>
        <p className="line you">Zigzag lights, yes</p>
        <p className="line pulse">And have you had headaches like this before?</p>
      </div>}
      {shows(1) && <div className={scene(1)}>
        <span className="pill u-routine">Book a routine visit</span>
        <p className="h2">This could be a <em>migraine</em></p>
        <p className="muted">Throbbing on one side, trouble with light and zigzag lines beforehand often go together.</p>
        <p className="small"><span className="link">MedlinePlus: Migraine</span></p>
        <hr />
        <p className="label">Get help sooner if</p>
        <p>One side of your body feels weak, or your speech is slurred</p>
      </div>}
      {shows(2) && <div className={scene(2)}>
        <p className="h3">For your doctor</p>
        <p className="muted small">In your words</p>
        <p>“Splitting headache behind my right eye, light makes it worse”</p>
        <hr />
        <p className="muted small">Worth asking</p>
        <p>What could be setting these off?</p>
        <p>Does my current medicine change anything?</p>
      </div>}
    </div>
  )
}

export default function Landing() {
  usePageTitle()
  const root = useRef(null)
  const navigate = useNavigate()
  const { hash, key } = useLocation()
  const [text, setText] = useState('')
  const [mood, setMood] = useState('greet')
  const [step, setStep] = useState(0)
  // Pre-rendered for a newcomer; a returning visitor's buttons switch once the page is live.
  const known = useSyncExternalStore(noChange, () => recall('signedIn'), () => null)
  const go = known ? '/app' : '/sign-in?new=1'

  const begin = (event) => {
    event.preventDefault()
    if (text.trim()) draft.save(text.trim())
    navigate(known ? '/app/check' : '/sign-in?new=1&next=/app/check')
  }

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce), (pointer: coarse)').matches) return
    const lenis = new Lenis({ anchors: { offset: -80 } })
    const tick = (time) => lenis.raf(time * 1000)
    lenis.on('scroll', ScrollTrigger.update)
    gsap.ticker.add(tick)
    return () => { gsap.ticker.remove(tick); lenis.destroy() }
  }, [])

  // FAQ answers ease open instead of jumping.
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const open = (event) => {
      const answer = event.target.open && event.target.querySelector('p')
      if (answer) gsap.fromTo(answer, { height: 0, autoAlpha: 0, y: -6 }, { height: 'auto', autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out', clearProps: 'height' })
    }
    const all = root.current.querySelectorAll('.faq details')
    all.forEach((node) => node.addEventListener('toggle', open))
    return () => all.forEach((node) => node.removeEventListener('toggle', open))
  }, [])

  // Footer links such as /#how, from this page or any other.
  useEffect(() => { if (/^#\w+$/.test(hash)) document.querySelector(hash)?.scrollIntoView() }, [hash, key])

  useGSAP(() => {
    gsap.utils.toArray('.step').forEach((node, i) => ScrollTrigger.create({
      trigger: node, start: 'top 55%', end: 'bottom 55%', onToggle: (self) => self.isActive && setStep(i),
    }))
    const media = gsap.matchMedia()
    // A pre-rendered hero is already on screen: hiding it again to animate it in would only flicker.
    const shown = 'hydrating' in document.getElementById('root').dataset
    delete document.getElementById('root').dataset.hydrating
    media.add('(prefers-reduced-motion: no-preference)', () => {
      if (!shown) {
        gsap.from('.hero-type > *', { y: 36, autoAlpha: 0, duration: 0.95, stagger: 0.09, ease: 'power3.out' })
        gsap.from('.hero .doctor', { yPercent: 45, duration: 1.3, ease: 'back.out(1.25)', delay: 0.15 })
      }
      gsap.fromTo('.statement .word', { opacity: 0.14 }, {
        opacity: 1, stagger: 0.06, ease: 'none', scrollTrigger: { trigger: '.statement', start: 'top 78%', end: 'bottom 62%', scrub: 0.5 },
      })
      gsap.utils.toArray('.rise').forEach((node) => gsap.from(node, {
        y: 44, autoAlpha: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: node, start: 'top 88%' },
      }))
      gsap.utils.toArray('.never li').forEach((node) => gsap.fromTo(node.querySelector('.strike'), { scaleX: 0 }, {
        scaleX: 1, ease: 'none', scrollTrigger: { trigger: node, start: 'top 80%', end: 'top 52%', scrub: 0.4 },
      }))
      // The doctor drifts up a little slower than the page as the hero scrolls away.
      gsap.to('.hero-doctor', { yPercent: 9, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } })
      gsap.from('.history-card dl > div', {
        x: 28, autoAlpha: 0, stagger: 0.1, duration: 0.7, ease: 'power3.out', scrollTrigger: { trigger: '.history-card', start: 'top 78%' },
      })
      gsap.from('.history-note', {
        scale: 0.9, y: 16, autoAlpha: 0, duration: 0.8, ease: 'back.out(1.6)', scrollTrigger: { trigger: '.history-note', start: 'top 90%' },
      })
      gsap.utils.toArray('.team li, .faq details').forEach((node, i) => gsap.from(node, {
        y: 26, autoAlpha: 0, duration: 0.7, delay: (i % 5) * 0.06, ease: 'power3.out', scrollTrigger: { trigger: node, start: 'top 92%' },
      }))
      gsap.fromTo('.last', { scale: 0.9 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.last', start: 'top 98%', end: 'top 50%', scrub: 0.5 } })
    })
    // Phones: each step and its example come in as they are reached.
    media.add('(max-width: 860px) and (prefers-reduced-motion: no-preference)', () => {
      gsap.utils.toArray('.step').forEach((node, i) => {
        const example = node.querySelector('.step-example')
        gsap.from(node.querySelectorAll('.step-no, h3, .lead'), {
          y: 30, autoAlpha: 0, stagger: 0.08, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: node, start: 'top 86%' },
        })
        gsap.from(example, {
          y: 70, rotate: i % 2 ? 2.5 : -2.5, autoAlpha: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: example, start: 'top 94%' },
        })
        gsap.from(example.querySelectorAll('.scene > *'), {
          y: 16, autoAlpha: 0, stagger: 0.14, duration: 0.6, ease: 'power2.out', scrollTrigger: { trigger: example, start: 'top 72%' },
        })
      })
    })
    document.fonts?.ready.then(() => ScrollTrigger.refresh())
  }, { scope: root })

  return (
    <div ref={root} className="landing">
      <SiteHeader>
        <a className="wide-only" href="#how">How it works</a>
        <a className="wide-only" href="#safety">Safety</a>
        <Link className="wide-only" to="/diet-and-lifestyle">Diet and lifestyle</Link>
        <Link className="wide-only" to="/help">Urgent help</Link>
        <Link className="btn" to={known ? '/app' : '/sign-in'}>{known ? 'Open Pulse' : 'Sign in'}</Link>
      </SiteHeader>

      <main id="main">
        <section className="hero wrap">
          <div className="hero-type">
            <h1 className="display">Not feeling right? <em>Talk it through.</em></h1>
            <p className="lead">Pulse asks careful questions about your symptoms, explains what they could mean, and gets you ready to see a doctor.</p>
            <form className="ask" onSubmit={begin}>
              <label className="sr" htmlFor="ask">What’s bothering you?</label>
              <input id="ask" value={text} maxLength={500} autoComplete="off" placeholder="What’s bothering you?"
                onChange={(e) => { setText(e.target.value); setMood('listening') }} onBlur={() => setMood('idle')} />
              <button className="btn">Start <ArrowRight size={19} aria-hidden /></button>
            </form>
            <p className="small muted"><Link className="link" to="/help">In an emergency, call for help now.</Link> For adults. Information, not a diagnosis.</p>
          </div>
          <div className="hero-doctor"><Doctor mood={mood} /></div>
        </section>

        <div className="phrases" aria-label="Pulse understands many languages">
          <div>{[0, 1].map((n) => <ul key={n} aria-hidden={n === 1}>{PHRASES.map((p) => <li key={p}>{p}</li>)}</ul>)}</div>
        </div>

        <section className="statement wrap">
          <p className="h1"><Words>{"Searching symptoms at 2 a.m. mostly leaves you [worried.] Pulse does what a good doctor does first: it *listens,* asks, and only then explains. You leave with something *useful* to take to a real one."}</Words></p>
        </section>

        <section className="how wrap" id="how">
          <h2 className="h1 rise">From a feeling <em>to a plan</em></h2>
          <div className="steps">
            <ol>
              {STEPS.map((s, i) => (
                <li key={s.tab} className={`step ${step === i ? 'on' : ''}`}>
                  <p className="step-no label">{String(i + 1).padStart(2, '0')} · {s.tab}</p>
                  <h3 className="h2">{s.title}</h3>
                  <p className="lead">{s.text}</p>
                  <div className={`step-example s${i}`}><Example only={i} /></div>
                </li>
              ))}
            </ol>
            <div className={`stage s${step}`}><Example step={step} /></div>
          </div>
        </section>

        <section className="history wrap">
          <div className="stack rise" style={{ '--gap': '1.4rem' }}>
            <h2 className="h1">It helps more when it <em>knows you</em></h2>
            <p className="lead">The same headache can mean different things for different people. Add your medicines, allergies, past conditions and family history once, and every check takes them into account.</p>
            <p className="muted">It’s optional, private to your account, and you can delete it whenever you like.</p>
            <Link className="btn" to={known ? '/app/profile' : '/sign-in?new=1&next=/app/profile'}>Complete your profile <ArrowRight size={19} aria-hidden /></Link>
          </div>
          <div className="history-card rise" aria-hidden>
            <p className="label">Example profile</p>
            <dl>
              <div><dt>Medicines</dt><dd>Birth control pill</dd></div>
              <div><dt>Allergies</dt><dd>Penicillin</dd></div>
              <div><dt>Family history</dt><dd>Stroke</dd></div>
            </dl>
            <p className="history-note"><strong>What Pulse adds</strong>Zigzag lights with a headache matter more on this pill. Tell your doctor about both, soon.</p>
          </div>
        </section>

        <section className="never" id="safety">
          <div className="wrap">
            <h2 className="h2 rise">Five things Pulse will never do</h2>
            <ul>
              {NEVER.map(([what, why]) => (
                <li key={what}><p className="display"><span>{what}<i className="strike" /></span></p><p>{why}</p></li>
              ))}
            </ul>
          </div>
        </section>

        <section className="team wrap" id="team">
          <h2 className="h1 rise">Made by <em>two people</em></h2>
          <ul>
            {TEAM.map((person) => (
              <li key={person.name} className="rise">
                <h3 className="h2">{person.name}</h3>
                <div className="row" style={{ '--gap': '.4rem 1.2rem' }}>
                  {person.links.map(([label, href]) => (
                    <a key={label} href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className="link">
                      {label} <ArrowUpRight size={15} aria-hidden />
                    </a>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="faq wrap" id="questions">
          <h2 className="h1 rise">Fair <em>questions</em></h2>
          <div>
            {FAQ.map(([q, a]) => <details key={q}><summary className="h3">{q}</summary><p className="muted">{a}</p></details>)}
          </div>
        </section>

        <section className="wrap">
          <div className="last rise">
            <h2 className="h1">How are you <em>feeling today?</em></h2>
            <Link className="btn big" to={go}>{known ? 'Open Pulse' : 'Start free'} <ArrowRight size={20} aria-hidden /></Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
