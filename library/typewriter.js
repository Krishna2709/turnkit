// TurnKeys • mechanical action synthesized locally, without samples or network access.
;(() => {
  'use strict'
  const banks = new WeakMap()
  const tau = 2 * Math.PI

  function render(ctx, kind, variant) {
    const rate = ctx.sampleRate
    const carriage = kind === 'return'
    const pitch = [0.962, 1.012, 0.989, 1.043][variant]
    const buffer = ctx.createBuffer(1, Math.ceil(rate * (carriage ? 0.72 : 0.15)), rate)
    const data = buffer.getChannelData(0)
    let seed = 5839 + variant * 211
    function noise() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      return seed / 2147483648 - 1
    }

    // Each contact excites a short woody body resonance, a brighter metal
    // overtone, and a band of friction noise with a much faster decay.
    function contact(offset, hz, gain, decay, brightness = 1, drop = 0) {
      const start = Math.round(offset * rate)
      let low = 0, mid = 0
      for (let i = start; i < Math.min(data.length, start + 7 * decay * rate); i++) {
        const t = (i - start) / rate
        const phase = tau * hz * pitch * (t + drop * 0.003 * (1 - Math.exp(-t / 0.003)))
        low += (noise() - low) * (1 - Math.exp(-tau * 5300 / rate))
        mid += (low - mid) * (1 - Math.exp(-tau * 720 / rate))
        const body = Math.sin(phase) + 0.55 * Math.sin(phase * 2.69)
        const snap = (low - mid) * 3.8 + 0.68 * Math.sin(phase * 5.72)
        data[i] += gain * Math.min(1, t * 4800) *
          (body * Math.exp(-t / decay) + brightness * snap * Math.exp(-t * 3 / decay))
      }
    }
    // Seat the switch immediately, then let the plate settle a few ms later.
    // The short pitch fall gives the impact weight on small speakers.
    contact(0, 680, 0.076, 0.004, 0.84)
    contact(0, 235, 0.105, 0.009, 0.27, 0.55)
    if (carriage) {
      for (let i = 0; i < 14; i++) contact(0.03 + i * 0.009, 480 + i * 11, 0.038, 0.006)
      contact(0.165, 155, 0.135, 0.021)
      // Two close modes beat against each other as the carriage bell fades.
      for (let i = 0; i < data.length; i++) {
        const t = i / rate
        const p = tau * 1320 * t
        data[i] += 0.058 * Math.min(1, t * 800) * Math.exp(-t * 9) *
          (Math.sin(p) + 0.54 * Math.sin(p * 1.005) + 0.36 * Math.sin(p * 2.32))
      }
    } else if (kind === 'space') {
      contact(0.003, 169, 0.119, 0.016, 0.55, 0.25)
      contact(0.036, 295, 0.036, 0.009, 0.48)
    } else if (kind === 'backspace') {
      contact(0.003, 595, 0.077, 0.008, 0.68)
      contact(0.021, 367, 0.061, 0.009, 0.6)
    } else {
      contact(0.0025 + variant * 0.00023, 337, 0.115, 0.011, 0.68, 0.17)
      contact(0.005, 1050, 0.033, 0.004, 0.52)
      contact(0.032 + variant * 0.001, 442, 0.03, 0.007, 0.5)
    }
    return buffer
  }

  // Each note has an onset, duration (seconds), pitch (Hz) and peak level.
  const cues = {
    cat: [[0, .038, 784, .056], [.035, .062, 988, .045]],
    dog: [[0, .046, 494, .065], [.038, .078, 392, .061]],
    tick: [[0, .021, 660, .024]],
    done: [[0, .185, 440, .066], [.097, .275, 659.25, .059]]
  }

  function renderCue(ctx, kind) {
    const notes = cues[kind]
    const rate = ctx.sampleRate
    const end = Math.max(...notes.map(([at, length]) => at + length))
    const buffer = ctx.createBuffer(1, Math.ceil(rate * end), rate)
    const data = buffer.getChannelData(0)
    const edge = kind === 'done' ? .045 : .19
    for (const [at, length, hz, gain] of notes) {
      const start = Math.round(at * rate)
      const count = Math.floor(length * rate)
      for (let i = 0; i < count; i++) {
        const t = i / rate
        const phase = tau * hz * t
        const fade = 1 - i / count
        const env = Math.min(1, t * (kind === 'done' ? 155 : 640)) * fade * fade
        data[start + i] += gain * env * (Math.sin(phase) + edge * Math.sin(3 * phase))
      }
    }
    return buffer
  }

  function bankFor(ctx) {
    if (!banks.has(ctx)) banks.set(ctx, { next: 0, sounds: new Map() })
    return banks.get(ctx)
  }

  function cue(ctx, kind, at = ctx.currentTime, destination = ctx.destination) {
    if (!Object.hasOwn(cues, kind)) throw new TypeError('Unknown cue')
    const { sounds } = bankFor(ctx)
    if (!sounds.has(kind)) sounds.set(kind, renderCue(ctx, kind))
    return play(ctx, sounds.get(kind), at, destination)
  }

  function strike(ctx, kind = 'key', at = ctx.currentTime, destination = ctx.destination) {
    if (!['key', 'space', 'return', 'backspace'].includes(kind)) throw new TypeError('Unknown strike')
    const bank = bankFor(ctx)
    const variant = kind === 'return' ? 0 : bank.next++ % 4
    const id = kind + variant
    if (!bank.sounds.has(id)) bank.sounds.set(id, render(ctx, kind, variant))
    return play(ctx, bank.sounds.get(id), at, destination)
  }

  function play(ctx, buffer, at, destination) {
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(destination)
    source.start(at)
    return source
  }

  function bind(element) {
    let ctx
    function down(event) {
      const field = event.target
      if (event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey ||
          event.altKey || field.disabled || field.readOnly) return
      if (!field.isContentEditable && field.tagName !== 'TEXTAREA' &&
          !(field.tagName === 'INPUT' && ['text','search','url','email','tel','number'].includes(field.type))) return
      const kind = event.key === 'Enter' ? 'return' : event.key === 'Backspace' ? 'backspace' :
        event.key === ' ' ? 'space' : event.key?.length === 1 ? 'key' : null
      if (!kind || (event.repeat && kind === 'return') || !globalThis.AudioContext) return
      ctx ??= new AudioContext({ latencyHint: 'interactive' })
      if (ctx.state === 'suspended') ctx.resume().catch(() => {})
      strike(ctx, kind)
    }
    element.addEventListener('keydown', down, true)
    return () => {
      element.removeEventListener('keydown', down, true)
      if (ctx) ctx.close().catch(() => {})
      ctx = null
    }
  }
  globalThis.TurnKeys = Object.freeze({ strike, bind, cue })
})()
