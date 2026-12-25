/** Voice uses only what the browser already has. Nothing is recorded or kept by Pulse. */
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
export const canListen = !!Recognition
export const canSpeak = 'speechSynthesis' in window

const SCRIPTS = [[/[\u0900-\u097F]/, 'hi-IN'], [/[\u0A80-\u0AFF]/, 'gu-IN'], [/[\u0600-\u06FF]/, 'ar'], [/[\u4E00-\u9FFF]/, 'zh-CN']]
const languageOf = (text) => SCRIPTS.find(([script]) => script.test(text))?.[1] || navigator.language

export function speak(text, onEnd) {
  speechSynthesis.cancel()
  const line = new SpeechSynthesisUtterance(text)
  line.lang = languageOf(text)
  line.rate = 0.96
  line.onend = line.onerror = onEnd
  speechSynthesis.speak(line)
}
export const hush = () => canSpeak && speechSynthesis.cancel()

/**
 * Starts listening and returns a function that stops it.
 * stop() drops anything still on its way: after a stop() the browser delivers the last phrase it heard,
 * which used to land in the box again just after the answer was sent and the box cleared.
 */
export function listen({ onText, onEnd, onError }) {
  const session = new Recognition()
  let open = true
  session.lang = navigator.language
  session.interimResults = true
  session.continuous = true
  session.onresult = (event) => { if (open) onText([...event.results].map((r) => r[0].transcript).join(' ').trim()) }
  session.onerror = (event) => {
    if (!open) return
    if (event.error === 'not-allowed') onError('Your browser is blocking the microphone for this site.')
    else if (event.error !== 'aborted' && event.error !== 'no-speech') onError("We couldn't hear you. You can type instead.")
  }
  session.onend = () => { if (open) { open = false; onEnd() } }
  session.start()
  return () => {
    if (!open) return
    open = false
    session.abort()
    onEnd()
  }
}
