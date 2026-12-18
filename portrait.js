// Re-render only the game canvas. Never record the tab, microphone, chat or UI.
import { sample, duration } from './replay.js'
import { berth } from './franchise.js'
import { position } from './swindle.js'
export const seconds = 12
export function compose(cut, people, src, draw, out) {
  const ctx = out.getContext('2d')
  const a = people[cut.captain].name,
    r = people[cut.rescue].name
  const cards = cut.branch
    ? [
        [
          'THE FLOATING FRANCHISE',
          a + (cut.poached ? ' poached ' : ' hired ') + r + '.',
          'One coin per shift.',
        ],
        ['PAYDAY', a + ' kept the coin.', r + ' went on strike.'],
        ['THE INSPECTOR', 'Guess who inspected', a + '’s bakery?'],
        ['SIGNED BY ' + a.toUpperCase(), a + '. Five stars.', r + ' got paid.'],
      ]
    : [
        ['PUBLIC CARGO  /  #' + cut.id, 'Two loaves.', 'One small problem.'],
        ['THE DIVERSION', a + ' took the bread.', r + ' went after it.'],
        ['THE FLOATING LOAF', a + ' opened', 'a floating bakery.'],
        ['RESCUE RECEIPT  /  1 COIN', r + ' bought the evidence.', 'As a sandwich.'],
      ]
  const ink = '#241935',
    butter = '#ffda59'
  function pill(x, y, width, height, color) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(x, y, width, height, 25)
    ctx.fill()
  }
  function line(text, y, size, color) {
    ctx.font = size + 'px Fred'
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.fillText(text, 344, y, 570)
  }
  return (time) => {
    const k = Math.min(3, Math.floor(time / 3)),
      u = time / 3 - k
    const scene = cut.scenes[Math.min(k, 2)]
    const state = sample(scene, duration(scene) * (k < 2 ? u : (k - 2 + u) / 2))
    const target = cut.branch
      ? berth(state.seed)
      : position(state.harbor.barge, state.t, state.seed)
    const aspect = src.width / src.height
    const zoom = cut.branch
      ? [2.32, 2.64, 2.07, 2.83][k] + 0.15 * u
      : [2.4, 2.37, 2.5, 2.87][k] + 0.22 * u
    draw(0.04, null, state, {
      x: target.x - (cut.branch ? 0 : k ? 0.57 : 0),
      z: target.z,
      y: cut.branch ? 1.53 : k >= 2 ? 1.05 : 0.68,
      yaw: cut.branch
        ? [0.36, 0.18, 0.45, 0.1][k] + u * 0.18
        : [-0.72, -0.42, -0.4, -0.42][k] + u * 0.35,
      tilt: cut.branch ? 0.44 : k < 2 ? 0.78 : 0.41,
      zoom: zoom * (aspect < 1 ? 1.28 : 1) * Math.min(1, (aspect * 16) / 9),
    })
    const width = Math.min(src.width, (src.height * 9) / 16),
      height = (width * 16) / 9
    ctx.drawImage(
      src,
      (src.width - width) / 2,
      (src.height - height) / 2,
      width,
      height,
      0,
      0,
      720,
      1280,
    )
    pill(88, 123, 512, 62, ink)
    line(
      cut.branch ? 'PETRI DISH   /   LOAF & CO.' : 'PETRI DISH   /   THE RIVER SWINDLE',
      164,
      27,
      'white',
    )
    ctx.save()
    ctx.translate(0, 19 * Math.max(0, 1 - u * 7) ** 2)
    pill(36, 822, 616, 195, ink)
    pill(74, 792, 540, 55, butter)
    line(cards[k][0], 830, 27, ink)
    line(cards[k][1], 907, 50, 'white')
    line(cards[k][2], 969, 53, butter)
    ctx.restore()
    for (let i = 0; i < 4; i++) pill(98 + i * 125, 1040, 116, 7, i <= k ? butter : ink)
  }
}
export function preview(cut, people, src, draw, dialog, restore) {
  const out = dialog.querySelector('#printFilm'),
    status = dialog.querySelector('#printStatus'),
    link = dialog.querySelector('#saveFilm')
  const render = compose(cut, people, src, draw, out)
  let url,
    rec,
    stream,
    frame,
    closed = false
  function cleanup() {
    closed = true
    cancelAnimationFrame(frame)
    if (rec?.state === 'recording') rec.stop()
    stream?.getTracks().forEach((track) => track.stop())
    if (url) URL.revokeObjectURL(url)
    restore()
  }
  dialog.addEventListener('close', cleanup, { once: true })
  const chunks = []
  try {
    const mime = ['video/mp4;codecs=avc1.42E01F', 'video/webm;codecs=vp8', 'video/webm'].find((m) =>
      MediaRecorder.isTypeSupported(m),
    )
    if (!mime) throw Error()
    stream = out.captureStream(24)
    rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4500000 })
    rec.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data)
    }
    rec.onstop = () => {
      stream.getTracks().forEach((track) => track.stop())
      if (closed) return
      if (!chunks.length) {
        status.textContent = 'Recording unavailable. Preview only.'
        return
      }
      url = URL.createObjectURL(new Blob(chunks, { type: mime }))
      link.href = url
      link.download =
        (cut.branch ? 'loaf-' : 'river-swindle-') +
        cut.id +
        (mime.startsWith('video/mp4') ? '.mp4' : '.webm')
      link.hidden = false
      status.textContent = 'Ready · 720 × 1280 · Private'
      const video = document.createElement('video')
      video.id = 'printVideo'
      video.muted = true
      video.playsInline = true
      video.loop = true
      video.controls = true
      video.oncanplay = () => {
        if (closed || !out.isConnected) return
        cancelAnimationFrame(frame)
        out.replaceWith(video)
        video.play().catch(() => {})
      }
      video.src = url
    }
    rec.start()
  } catch {
    status.textContent = 'Preview only · Video recording unavailable in this browser.'
  }
  const start = performance.now()
  function play(now) {
    if (closed || !dialog.open || !out.isConnected) return
    const elapsed = Math.max(0, (now - start) / 1000)
    render(elapsed % seconds)
    if (elapsed >= seconds && rec?.state === 'recording') rec.stop()
    frame = requestAnimationFrame(play)
  }
  play(start)
}
