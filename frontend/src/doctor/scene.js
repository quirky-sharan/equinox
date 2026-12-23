import {
  ACESFilmicToneMapping, CapsuleGeometry, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, HemisphereLight,
  LatheGeometry, MathUtils, Mesh, MeshStandardMaterial, PCFSoftShadowMap, PerspectiveCamera, Scene, Shape,
  SphereGeometry, TorusGeometry, Vector2, WebGLRenderer,
} from 'three'

/* How each mood holds itself. Everything glides between these, so moods can change mid-movement. */
const REST = { tilt: 0, nod: 0, turn: 0, brow: 0, browIn: 0, smile: 1, lean: 0, wave: 0, note: 0, eyes: 1 }
const MOODS = {
  idle: REST,
  greet: { ...REST, tilt: -0.1, brow: 0.05, wave: 1, smile: 1.15 },
  listening: { ...REST, tilt: 0.13, nod: 0.05, brow: 0.045, lean: 0.07, note: 0.5 },
  thinking: { ...REST, tilt: -0.09, nod: -0.13, turn: 0.25, brow: 0.05, smile: 0.5, note: 1 },
  speaking: { ...REST, brow: 0.03, lean: 0.03 },
  concerned: { ...REST, tilt: 0.08, nod: 0.07, browIn: 0.34, smile: 0.12, lean: 0.12, eyes: 1.08 },
}

const clay = (color, roughness = 0.78) => new MeshStandardMaterial({ color, roughness })

export function createDoctor(canvas, firstMood = 'idle') {
  let renderer
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  } catch { return null }
  const phone = matchMedia('(max-width: 860px)').matches
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  renderer.setPixelRatio(Math.min(devicePixelRatio, phone ? 1.5 : 2))
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12
  renderer.shadowMap.enabled = !phone
  renderer.shadowMap.type = PCFSoftShadowMap

  const scene = new Scene()
  const camera = new PerspectiveCamera(27, 1, 0.1, 50)
  camera.position.set(0, 0.55, 11)
  camera.lookAt(0, 0.12, 0)

  scene.add(new HemisphereLight('#fff4e4', '#b9a9d4', 2.1))
  const key = new DirectionalLight('#fff0dc', 2.7)
  key.position.set(-3.5, 5, 6)
  key.castShadow = !phone
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.radius = 7
  key.shadow.bias = -0.0006
  key.shadow.normalBias = 0.03
  Object.assign(key.shadow.camera, { left: -3.5, right: 3.5, top: 3.5, bottom: -3.5 })
  const rim = new DirectionalLight('#c9b8ff', 1.5)
  rim.position.set(4, 3, -4)
  scene.add(key, rim)

  const m = {
    skin: clay('#dba27c'), coat: clay('#f7f0e4'), scrub: clay('#5a6796'), hair: clay('#33262a', 0.62), dark: clay('#231f27', 0.35),
    glass: clay('#a34c2d', 0.45), white: clay('#ffffff', 0.3), blush: clay('#e08a6d'), mouth: clay('#7e2f2b'),
    board: clay('#b9704e'), paper: clay('#fffaf0'), gold: clay('#e8b75c', 0.5),
  }
  const add = (parent, geometry, material, at = [0, 0, 0], scale = 1, turn = [0, 0, 0]) => {
    const mesh = new Mesh(geometry, material)
    mesh.position.set(...at)
    Array.isArray(scale) ? mesh.scale.set(...scale) : mesh.scale.setScalar(scale)
    mesh.rotation.set(...turn)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  const ball = new SphereGeometry(1, 48, 36)
  const smallBall = new SphereGeometry(1, 20, 16)
  const group = (parent, x = 0, y = 0, z = 0) => {
    const g = new Group()
    g.position.set(x, y, z)
    parent.add(g)
    return g
  }

  /* body */
  const doctor = group(scene, 0, -0.62)
  const body = group(doctor)
  const outline = (points) => new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), 56)
  add(body, outline([[1.34, -2.6], [1.33, -1.8], [1.25, -1], [1.14, -0.4], [0.95, 0.0], [0.66, 0.22], [0.36, 0.32], [0, 0.34]]),
    m.coat, [0, 0, 0], [1, 1, 0.76])
  // The scrubs show through the open coat.
  const v = new Shape()
  v.moveTo(-0.4, 0.3); v.quadraticCurveTo(-0.28, -0.7, 0, -1.25); v.quadraticCurveTo(0.28, -0.7, 0.4, 0.3)
  v.quadraticCurveTo(0, 0.12, -0.4, 0.3)
  add(body, new ExtrudeGeometry(v, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 20 }),
    m.scrub, [0, 0.0, 0.62], 1, [-0.3, 0, 0])
  for (const side of [-1, 1]) {
    add(body, new CapsuleGeometry(0.115, 0.92, 8, 16), m.coat, [side * 0.31, -0.33, 0.86], [1, 1, 0.55], [-0.27, 0, side * 0.36])
    add(body, smallBall, m.gold, [0.13, -1.45 - (side + 1) * 0.24, 1.0], [0.055, 0.055, 0.03])
  }
  add(body, new CylinderGeometry(0.27, 0.32, 0.5, 28), m.skin, [0, 0.42, 0])
  const pen = group(body, 0.66, -0.68, 0.79)
  pen.rotation.set(-0.12, 0.5, 0.05)
  add(pen, new CapsuleGeometry(0.04, 0.2, 4, 10), m.scrub, [0.06, 0.1, 0.03])
  add(pen, new CapsuleGeometry(0.04, 0.2, 4, 10), m.glass, [-0.06, 0.08, 0.03])
  add(pen, new CapsuleGeometry(0.17, 0.1, 6, 16), m.coat, [0, -0.12, 0.03], [1, 0.85, 0.28])

  /* arms: shoulder > elbow > hand */
  const arm = (side) => {
    const shoulder = group(body, side * 0.98, -0.2, 0.05)
    add(shoulder, new CapsuleGeometry(0.29, 0.62, 10, 24), m.coat, [0, -0.36, 0])
    const elbow = group(shoulder, 0, -0.78, 0)
    add(elbow, new CapsuleGeometry(0.255, 0.55, 10, 24), m.coat, [0, -0.33, 0])
    const hand = group(elbow, 0, -0.84, 0)
    add(hand, ball, m.skin, [0, 0, 0], [0.24, 0.24, 0.15])
    for (const [i, reach] of [0.17, 0.21, 0.21, 0.16].entries()) {
      add(hand, new CapsuleGeometry(0.062, 0.16, 6, 12), m.skin, [side * (0.165 - i * 0.11), -reach, 0], 1, [0, 0, side * (0.2 - i * 0.13)])
    }
    add(hand, new CapsuleGeometry(0.075, 0.14, 6, 12), m.skin, [side * -0.2, 0.06, 0.05], 1, [0, 0, side * -0.7])
    return { shoulder, elbow, hand }
  }
  const right = arm(-1)
  const left = arm(1)
  const card = (w, h, r) => {
    const c = new Shape()
    c.moveTo(-w + r, -h); c.lineTo(w - r, -h); c.quadraticCurveTo(w, -h, w, -h + r); c.lineTo(w, h - r)
    c.quadraticCurveTo(w, h, w - r, h); c.lineTo(-w + r, h); c.quadraticCurveTo(-w, h, -w, h - r)
    c.lineTo(-w, -h + r); c.quadraticCurveTo(-w, -h, -w + r, -h)
    return new ExtrudeGeometry(c, { depth: 0.04, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3, curveSegments: 10 })
  }
  const clip = group(body, 0.12, -1.22, 1.16)
  add(clip, card(0.44, 0.56, 0.12), m.board)
  add(clip, card(0.35, 0.44, 0.06), m.paper, [0, -0.05, 0.05])
  add(clip, new CapsuleGeometry(0.055, 0.2, 6, 12), m.gold, [0, 0.52, 0.12], 1, [0, 0, Math.PI / 2])
  for (const [y, w] of [[0.2, 0.36], [0.03, 0.28], [-0.14, 0.34]]) {
    add(clip, new CapsuleGeometry(0.018, w, 4, 8), m.scrub, [(w - 0.4) / 2, y, 0.13], [1, 1, 0.5], [0, 0, Math.PI / 2]).castShadow = false
  }

  /* head */
  const neck = group(doctor, 0, 0.62, 0)
  const head = group(neck, 0, 0.92, 0.05)
  add(head, ball, m.skin, [0, 0, 0], [1, 1.02, 0.94])
  for (const side of [-1, 1]) {
    add(head, smallBall, m.skin, [side * 0.99, -0.08, 0], [0.15, 0.22, 0.14])
    add(head, smallBall, m.blush, [side * 0.55, -0.31, 0.73], [0.17, 0.1, 0.05], [0.25, side * 0.6, 0])
  }
  add(head, smallBall, m.skin, [0, -0.13, 0.97], [0.11, 0.1, 0.1])
  // Hair: a cap, then soft overlapping locks for the fringe.
  add(head, new SphereGeometry(1.06, 48, 28, 0, Math.PI * 2, 0, Math.PI * 0.53), m.hair, [0, 0.05, -0.07], [1.01, 1.03, 0.98], [-0.6, 0, 0])
  for (const [x, y, z, sx, sy, sz, rz] of [
    [-0.55, 0.78, 0.48, 0.44, 0.23, 0.26, 0.55], [-0.12, 0.94, 0.54, 0.5, 0.24, 0.26, 0.12], [0.36, 0.9, 0.48, 0.48, 0.24, 0.28, -0.3],
    [0.72, 0.6, 0.38, 0.32, 0.24, 0.28, -0.85], [-0.8, 0.45, 0.3, 0.24, 0.32, 0.28, 0.25], [0.12, 1.12, 0.12, 0.52, 0.24, 0.44, -0.2],
    [0.88, 0.25, 0.2, 0.14, 0.32, 0.22, 0], [-0.88, 0.2, 0.2, 0.14, 0.3, 0.22, 0],
  ]) add(head, ball, m.hair, [x, y, z], [sx, sy, sz], [0, 0, rz])

  const eyes = group(head)
  const brows = []
  for (const side of [-1, 1]) {
    const eye = group(eyes, side * 0.35, 0.03, 0.87)
    add(eye, smallBall, m.dark, [0, 0, 0], [0.088, 0.118, 0.05])
    add(eye, smallBall, m.white, [0.03, 0.045, 0.045], 0.026).castShadow = false
    add(head, new TorusGeometry(0.255, 0.028, 12, 44), m.glass, [side * 0.35, 0.01, 0.93], [1, 1, 1], [0, side * 0.2, 0])
    const brow = add(head, new CapsuleGeometry(0.036, 0.2, 6, 12), m.hair, [side * 0.36, 0.38, 0.87], 1, [0, 0, Math.PI / 2 + side * -0.12])
    brows.push({ brow, side })
  }
  add(head, new TorusGeometry(0.1, 0.026, 10, 20, Math.PI), m.glass, [0, 0.0, 0.985])
  const smile = add(head, new TorusGeometry(0.2, 0.03, 12, 30, Math.PI * 0.74), m.mouth, [0, -0.3, 0.87], 1, [0.24, 0, Math.PI * 1.13])
  const line = add(head, new CapsuleGeometry(0.03, 0.17, 6, 12), m.mouth, [0, -0.44, 0.86], 1, [0.24, 0, Math.PI / 2])
  const lips = add(head, smallBall, m.mouth, [0, -0.45, 0.82], [0.12, 0.001, 0.05], [0.3, 0, 0])

  /* movement */
  const now = { ...MOODS[firstMood], gazeX: 0, gazeY: 0, open: 0 }
  let mood = firstMood
  let since = 0
  let blinkAt = 2
  let pointer = { x: 0, y: 0 }
  const onMove = (event) => {
    const box = canvas.getBoundingClientRect()
    pointer = {
      x: MathUtils.clamp((event.clientX - box.left - box.width / 2) / innerWidth, -0.6, 0.6),
      y: MathUtils.clamp((event.clientY - box.top - box.height * 0.35) / innerHeight, -0.6, 0.6),
    }
  }

  function pose(time, step) {
    since += step
    if (mood === 'greet' && since > 3) { mood = 'idle'; since = 0 }
    const goal = MOODS[mood] || REST
    for (const part in REST) now[part] = MathUtils.damp(now[part], goal[part], 5, step)
    const free = mood === 'thinking' ? 0.25 : 1
    now.gazeX = MathUtils.damp(now.gazeX, pointer.x * free, 4, step)
    now.gazeY = MathUtils.damp(now.gazeY, pointer.y * free, 4, step)
    const talk = mood === 'speaking' ? Math.max(0, Math.sin(time * 11) * 0.55 + Math.sin(time * 17.3) * 0.45 + 0.25) : 0
    now.open = MathUtils.damp(now.open, talk, 18, step)

    const breath = Math.sin(time * 1.7)
    body.scale.y = 1 + breath * 0.006
    doctor.rotation.x = now.lean
    doctor.rotation.y = now.gazeX * 0.18
    neck.position.y = 0.62 + breath * 0.012
    const nods = mood === 'listening' ? Math.max(0, Math.sin(time * 1.25)) ** 6 * 0.1 : mood === 'speaking' ? Math.sin(time * 3.1) * 0.025 : 0
    neck.rotation.set(now.nod + now.gazeY * 0.35 + nods, now.turn + now.gazeX * 0.75, now.tilt + Math.sin(time * 0.8) * 0.012)
    eyes.position.set(now.gazeX * 0.07 + now.turn * 0.1, -now.gazeY * 0.05 - now.nod * 0.2, 0)

    if (time > blinkAt + 0.16) blinkAt = time + 2.2 + Math.random() * 3.2
    const lid = time > blinkAt ? Math.abs((time - blinkAt) / 0.08 - 1) : 1
    eyes.children.forEach((eye) => { eye.scale.y = Math.max(0.07, lid * now.eyes) })
    brows.forEach(({ brow, side }) => {
      brow.position.y = 0.38 + now.brow + (mood === 'thinking' && side > 0 ? 0.05 : 0)
      brow.rotation.z = Math.PI / 2 + side * (-0.12 - now.browIn)
    })
    smile.visible = now.smile > 0.3
    line.visible = !smile.visible
    smile.scale.set(1, now.smile * (1 - now.open * 0.5), 1)
    smile.position.y = -0.45 + 0.15 * Math.min(1, now.smile)
    lips.scale.y = 0.001 + now.open * 0.105

    // Right arm: rests, or lifts from the side and waves.
    const sway = Math.sin(time * 9) * 0.3 * now.wave
    right.shoulder.rotation.set(-0.12 * now.wave, 0, MathUtils.lerp(-0.2, -0.95, now.wave))
    right.elbow.rotation.set(MathUtils.lerp(-0.3, 0, now.wave), 0, MathUtils.lerp(0.12, -1.85, now.wave) + sway)
    right.hand.rotation.z = sway * 0.5
    // Left arm: always holds the clipboard, raised to write.
    left.shoulder.rotation.set(-0.5, 0, 0.12)
    left.elbow.rotation.set(-0.95 - now.note * 0.1, 0, -0.55)
    clip.position.y = -1.22 + now.note * 0.12
    clip.rotation.set(-0.12 - now.note * 0.18, 0.12, 0.1 + now.note * 0.04)
  }

  const resize = () => {
    const size = canvas.clientWidth
    if (!size) return
    renderer.setSize(size, canvas.clientHeight || size, false)
    if (still) draw()
  }
  const draw = () => renderer.render(scene, camera)

  let frame = 0
  let last = 0
  let clock = 0
  let visible = false
  const loop = (stamp) => {
    frame = requestAnimationFrame(loop)
    const step = Math.min((stamp - last) / 1000, 0.05)
    last = stamp
    clock += step
    pose(clock, step)
    draw()
  }
  const run = () => {
    const should = visible && !document.hidden && !still
    if (should && !frame) { last = performance.now(); frame = requestAnimationFrame(loop) }
    if (!should && frame) { cancelAnimationFrame(frame); frame = 0 }
  }
  const settle = () => { pose(0, 10); draw() } // reduced motion: jump straight to the pose
  const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run() })
  const sized = new ResizeObserver(resize)
  seen.observe(canvas)
  sized.observe(canvas)
  document.addEventListener('visibilitychange', run)
  if (!still && matchMedia('(pointer: fine)').matches) addEventListener('pointermove', onMove, { passive: true })
  pose(0, 0.001)
  if (still) settle()

  return {
    setMood(next) {
      if (next === mood) return
      mood = next
      since = 0
      if (still) settle()
    },
    dispose() {
      cancelAnimationFrame(frame)
      seen.disconnect()
      sized.disconnect()
      document.removeEventListener('visibilitychange', run)
      removeEventListener('pointermove', onMove)
      scene.traverse((node) => node.geometry?.dispose())
      Object.values(m).forEach((material) => material.dispose())
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
