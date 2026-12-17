// This file is both a classic renderer script and an isolated AudioWorklet module.
(() => {
  'use strict'
  const rate = 16000
  const name = 'craft-voice-input'
  if (typeof window === 'undefined') {
    registerProcessor(name, class extends AudioWorkletProcessor {
      constructor() {
        super()
        this.frame = new Float32Array(512)
        this.offset = 0
      }
      process(inputs) {
        const samples = inputs[0]?.[0]
        // No output is written. The mic must never feed the speakers.
        if (!samples) return true
        for (const sample of samples) {
          this.frame[this.offset++] = sample
          if (this.offset === this.frame.length) {
            this.port.postMessage(this.frame, [this.frame.buffer])
            this.frame = new Float32Array(512)
            this.offset = 0
          }
        }
        return true
      }
    })
    return
  }

  const moduleURL = document.currentScript?.src || new URL('./audio.js', location.href).href
  let current = null

  function encode(samples) {
    const bytes = new Uint8Array(44 + samples.length * 2)
    const view = new DataView(bytes.buffer)
    const tag = (offset, text) => bytes.set(new TextEncoder().encode(text), offset)
    tag(0, 'RIFF')
    view.setUint32(4, bytes.length - 8, true)
    tag(8, 'WAVEfmt ')
    view.setUint32(16, 16, true)
    view.setUint16(20, 1, true)
    view.setUint16(22, 1, true)
    view.setUint32(24, rate, true)
    view.setUint32(28, rate * 2, true)
    view.setUint16(32, 2, true)
    view.setUint16(34, 16, true)
    tag(36, 'data')
    view.setUint32(40, bytes.length - 44, true)
    for (let i = 0; i < samples.length; i++) {
      const value = Math.round(samples[i] * 32768)
      view.setInt16(44 + 2*i, Math.max(-32768, Math.min(32767, value)), true)
    }
    let binary = ''
    for (let i = 0; i < bytes.length; i += 8192) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
    }
    return btoa(binary)
  }

  function release(s) {
    if (!s || current !== s) return false
    current = null
    clearTimeout(s.timer)
    if (s.node) {
      s.node.port.onmessage = null
      s.node.port.close()
      s.node.disconnect()
    }
    s.source?.disconnect()
    s.stream?.getTracks().forEach(track => track.stop())
    s.ctx?.close().catch(() => {})
    return true
  }

  function fail(s, reason) {
    if (release(s)) s.onError(reason)
  }

  function finish(s = current, limit=false) {
    if (!s) return
    if (s.monitoring) return release(s)
    if (s.thinking) {
      if (release(s)) s.onEnd(s.heard ? encode(s.samples.subarray(0,s.count)) : '', limit)
      return
    }
    if (!s.heard) return fail(s, 'No speech detected. Check your microphone and try again.')
    // Keep a short tail for the recognizer without decoding five seconds of silence.
    const tail=Math.min(s.count,s.last+rate/2)
    if (release(s)) s.onEnd(encode(s.samples.subarray(0,tail)),limit)
  }

  function receive(s, frame) {
    if (current !== s) return
    let power = 0
    for (const value of frame) power += value * value
    const rms = Math.sqrt(power / frame.length)
    if (s.monitoring) {
      // Keep <1s in memory. Echo cancellation reduces but cannot eliminate speaker bleed.
      s.recent.push(frame)
      if (s.recent.length > 30) s.recent.shift()
      if (s.triggered) return
      s.active = rms > 0.024 ? s.active + frame.length : Math.max(0, s.active - 2 * frame.length)
      if (s.active >= 0.32 * rate) {
        s.triggered = true
        clearTimeout(s.timer)
        s.timer = setTimeout(() => release(s), 5000)
        s.onInterrupt()
      }
      return
    }
    const length = Math.min(s.samples.length - s.count, frame.length)
    s.samples.set(frame.subarray(0,length), s.count)
    s.count += length
    s.total += length
    // Require sustained energy to reject isolated clicks. Recognition still
    // has to return nonempty text before the caller can submit anything.
    if (rms >= 0.009) {
      s.active += length
      s.last = s.count
      if (s.active >= 0.12 * rate) s.heard = true
    } else {
      s.active = Math.max(0, s.active - length)
    }
    // Flush at natural pauses for long thoughts, without ending the recording.
    if (s.thinking && s.total>=600*rate) return finish(s,true)
    if (s.thinking && s.heard && s.count-s.last>=2*rate) {
      const audio=encode(s.samples.subarray(0, Math.min(s.count,s.last+rate/2)))
      s.count=s.last=s.active=0
      s.heard=false
      s.onSegment(audio)
      return
    }
    if (s.count === s.samples.length) {
      if (!s.thinking || s.total >= 600 * rate) return finish(s,true)
      const audio = s.heard ? encode(s.samples) : ''
      s.count = s.last = s.active = 0
      s.heard = false
      if (audio) s.onSegment(audio)
      if (length < frame.length) receive(s, frame.subarray(length))
      return
    }
    if (s.auto && (s.heard ? s.count - s.last >= 5 * rate : s.count >= 12 * rate)) {
      return finish(s)
    }
    s.onLevel?.(Math.min(1, rms * 10))
  }

  function arm(s) {
    clearTimeout(s.timer)
    if (s.monitoring) {
      s.timer = setTimeout(() => fail(s, 'Voice interruption monitor timed out.'), 600000)
      return
    }
    s.samples = new Float32Array((s.thinking ? 30 : 60) * rate)
    s.timer = setTimeout(() => finish(s,true), s.thinking ? 600000 : 60000)
  }

  function monitor(onInterrupt, onUnavailable) {
    if (current && !current.monitoring) {
      onUnavailable('Microphone is already recording.')
      return Promise.resolve(false)
    }
    release(current)
    return start(current = {monitoring:true, active:0, recent:[], onInterrupt, onError:onUnavailable})
  }

  async function record(mode, onEnd, onError, onLevel, onSegment) {
    const options = { monitoring:false, auto:mode === true, thinking:mode === 'thinking',
      onEnd, onError, onLevel, onSegment, count:0, total:0, active:0, last:0 }
    if (current?.monitoring && current.triggered) {
      // Transfer ownership without a gap while the device reopens.
      const s = current
      Object.assign(s, options)
      arm(s)
      for (const frame of s.recent) receive(s, frame)
      s.recent = []
      return current === s
    }
    release(current)
    return start(current = options)
  }

  async function start(s) {
    s.timer = setTimeout(() => fail(s, 'Microphone setup timed out. Please try again.'), 30000)
    try {
      // Chromium resamples the mic track to the context rate before the worklet.
      s.ctx = new AudioContext({ sampleRate: rate })
      if (s.ctx.sampleRate !== rate) throw new Error('Unsupported microphone sample rate')
      await Promise.all([s.ctx.resume(), s.ctx.audioWorklet.addModule(moduleURL)])
      if (current !== s) return false
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: s.monitoring ? {exact:true} : true, noiseSuppression: true, autoGainControl: true },
        video: false
      })
      if (current !== s) {
        stream.getTracks().forEach(track => track.stop())
        return false
      }
      s.stream = stream
      arm(s)
      const track = stream.getAudioTracks()[0]
      track.onended = () => fail(s, 'Microphone disconnected.')
      s.source = s.ctx.createMediaStreamSource(stream)
      s.node = new AudioWorkletNode(s.ctx, name, { channelCount: 1, channelCountMode: 'explicit' })
      s.node.onprocessorerror = () => fail(s, 'Microphone processing failed.')
      s.node.port.onmessage = event => receive(s, event.data)
      s.source.connect(s.node).connect(s.ctx.destination)
      return true
    } catch (err) {
      fail(s, err.name === 'NotAllowedError'
        ? 'Allow microphone access in System Settings → Privacy & Security → Microphone, then reopen Craft.'
        : 'Cannot start microphone. ' + err.message)
      return false
    }
  }

  window.voiceAudio = Object.freeze({ record, monitor, stopMonitor: () => current?.monitoring && release(current), finish: () => finish(), cancel: () => release(current) })
  window.addEventListener('pagehide', () => release(current))
})()
