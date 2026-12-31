// Runs before the page paints, so the right theme shows from the first frame.
(function () {
  var saved = null
  try { saved = sessionStorage.getItem('pulse.theme') || localStorage.getItem('pulse.theme') } catch { /* storage blocked */ }
  document.documentElement.dataset.theme =
    saved || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  if (/^\/app(\/|$)/.test(location.pathname)) document.documentElement.dataset.place = 'app' // see BootShell in ui.jsx
})()
