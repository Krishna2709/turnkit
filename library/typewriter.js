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
    function contact(offset, hz, gain, decay) {
      const start = Math.round(offset * rate)
      let low = 0, mid = 0
      for (let i = start; i < Math.min(data.length, start + 7 * decay * rate); i++) {
        const t = (i - start) / rate
        const phase = tau * hz * pitch * t
        low += (noise() - low) * (1 - Math.exp(-tau * 5300 / rate))
        mid += (low - mid) * (1 - Math.exp(-tau * 720 / rate))
        const body = Math.sin(phase) + 0.55 * Math.sin(phase * 2.69)
        const snap = (low - mid) * 3.8 + 0.68 * Math.sin(phase * 5.72)
        data[i] += gain * Math.min(1, t * 4800) *
          (body * Math.exp(-t / decay) + snap * Math.exp(-t * 3 / decay))
      }
    }
    contact(0, 780, 0.064, 0.005)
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
      contact(0.009, 143, 0.13, 0.019)
      contact(0.044, 295, 0.054, 0.014)
    } else if (kind === 'backspace') {
      contact(0.007, 595, 0.087, 0.009)
      contact(0.026, 367, 0.09, 0.012)
    } else {
      contact(0.011 + variant * 0.001, 312, 0.127, 0.013)
      contact(0.017, 928, 0.043, 0.008)
      contact(0.041, 442, 0.041, 0.01)
    }
    return buffer
  }

  function strike(ctx, kind = 'key', at = ctx.currentTime, destination = ctx.destination) {
    if (!['key', 'space', 'return', 'backspace'].includes(kind)) throw new TypeError('Unknown strike')
    if (!banks.has(ctx)) banks.set(ctx, { next: 0, sounds: new Map() })
    const bank = banks.get(ctx)
    const variant = kind === 'return' ? 0 : bank.next++ % 4
    const id = kind + variant
    if (!bank.sounds.has(id)) bank.sounds.set(id, render(ctx, kind, variant))
    const source = ctx.createBufferSource()
    source.buffer = bank.sounds.get(id)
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
  globalThis.TurnKeys = Object.freeze({ strike, bind })
})()
