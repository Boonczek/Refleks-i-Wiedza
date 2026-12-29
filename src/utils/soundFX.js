/**
 * Domówka Show sound effects — Web Audio API only, no audio files.
 *
 * unlockAudio() must run from a user gesture (TV button) so the browser
 * allows playback. setMuted / isMuted control a master mute flag.
 */

const MUTE_KEY = 'partyshow:muted'

let audioContext = null
let muted = false

try {
  muted = localStorage.getItem(MUTE_KEY) === '1'
} catch {
  muted = false
}

function getContext() {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext || window.webkitAudioContext
  if (!Ctor) return null
  if (!audioContext) audioContext = new Ctor()
  return audioContext
}

function canPlay() {
  return !muted && Boolean(getContext())
}

function tone({
  frequency,
  duration = 0.18,
  type = 'sine',
  gain = 0.12,
  attack = 0.01,
  decay = duration,
  slideTo = null,
  delay = 0,
}) {
  const ctx = getContext()
  if (!ctx || muted) return

  const start = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const amp = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(frequency, start)
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration)

  amp.gain.setValueAtTime(0.0001, start)
  amp.gain.exponentialRampToValueAtTime(gain, start + attack)
  amp.gain.exponentialRampToValueAtTime(0.0001, start + decay)

  osc.connect(amp)
  amp.connect(ctx.destination)
  osc.start(start)
  osc.stop(start + duration + 0.02)
}

export function isMuted() {
  return muted
}

export function setMuted(next) {
  muted = Boolean(next)
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0')
  } catch {
    // Ignore storage failures; mute still works for this session.
  }
  return muted
}

export function toggleMuted() {
  return setMuted(!muted)
}

export async function unlockAudio() {
  const ctx = getContext()
  if (!ctx) return false
  if (ctx.state === 'suspended') {
    await ctx.resume()
  }
  const buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.connect(ctx.destination)
  source.start(0)
  return ctx.state === 'running'
}

export function playCorrect() {
  if (!canPlay()) return
  tone({ frequency: 523.25, duration: 0.16, type: 'triangle', gain: 0.11 })
  tone({ frequency: 659.25, duration: 0.18, type: 'triangle', gain: 0.1, delay: 0.08 })
  tone({ frequency: 783.99, duration: 0.28, type: 'triangle', gain: 0.12, delay: 0.16 })
}

export function playPass() {
  if (!canPlay()) return
  tone({ frequency: 220, duration: 0.22, type: 'square', gain: 0.06, slideTo: 146 })
  tone({ frequency: 174, duration: 0.2, type: 'sawtooth', gain: 0.04, delay: 0.1 })
}

export function playTick() {
  if (!canPlay()) return
  tone({ frequency: 920, duration: 0.05, type: 'square', gain: 0.035, attack: 0.004, decay: 0.05 })
}

export function playBuzzer() {
  if (!canPlay()) return
  tone({ frequency: 140, duration: 0.7, type: 'sawtooth', gain: 0.14, slideTo: 70, decay: 0.7 })
  tone({ frequency: 90, duration: 0.85, type: 'square', gain: 0.08, delay: 0.04, decay: 0.85 })
}

export function playCountdown(step = 'start') {
  if (!canPlay()) return
  if (step === 'start' || step === 'START!' || step === 0) {
    tone({ frequency: 880, duration: 0.28, type: 'triangle', gain: 0.14 })
    tone({ frequency: 1174.66, duration: 0.32, type: 'triangle', gain: 0.1, delay: 0.06 })
    return
  }
  tone({ frequency: 520, duration: 0.14, type: 'square', gain: 0.08 })
}
