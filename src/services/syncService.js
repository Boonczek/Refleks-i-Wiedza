/**
 * Domówka Show sync service — public API
 *
 * Callers (React pages, hooks) must use only these functions. Internals today
 * are BroadcastChannel + localStorage so two tabs on the same origin can play.
 * Swap the internals for Firebase Realtime Database later without changing
 * callers: keep the same function names, arguments, and room-state shape.
 *
 * generateRoomCode()
 *   Returns a random 4-digit string, e.g. "0427".
 *
 * isValidRoomCode(code)
 *   True when `code` is exactly four digits.
 *
 * createRoom(code?)
 *   Creates a lobby room. If `code` is omitted, a free 4-digit code is chosen.
 *   Returns the room state. Throws if the code is taken or invalid.
 *
 * ensureRoom(code)
 *   Returns the existing room or creates a new lobby for that code.
 *
 * getRoom(code)
 *   Returns the current room state or null.
 *
 * updateRoom(code, updater)
 *   `updater` is `(prevState) => nextState` or a partial object merged into
 *   the previous state. Writes the result and notifies subscribers.
 *   Returns the next state. Throws if the room does not exist.
 *
 * subscribe(code, callback)
 *   Invokes `callback(state)` immediately (state may be null) and on every
 *   later change. Returns an unsubscribe function.
 *
 * Room state is a plain JSON object. Time is never ticked through this
 * service: clients count down locally from `turnStartedAt` and `timeLeft`.
 */

const CHANNEL_NAME = 'partyshow-sync'
const ROOM_PREFIX = 'partyshow:room:'

const listeners = new Map()
const channel =
  typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null

function roomKey(code) {
  return `${ROOM_PREFIX}${code}`
}

function clone(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value))
}

function readRoom(code) {
  try {
    const raw = localStorage.getItem(roomKey(code))
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function emitLocal(code, state) {
  const set = listeners.get(code)
  if (!set) return
  const snapshot = clone(state)
  set.forEach((callback) => {
    callback(snapshot)
  })
}

function writeRoom(code, state) {
  const next = { ...state, updatedAt: Date.now() }
  localStorage.setItem(roomKey(code), JSON.stringify(next))
  channel?.postMessage({ type: 'room', code, state: next })
  emitLocal(code, next)
  return clone(next)
}

function handleRemote(code, state) {
  emitLocal(code, state)
}

if (channel) {
  channel.addEventListener('message', (event) => {
    const payload = event.data
    if (payload?.type === 'room' && payload.code) {
      handleRemote(payload.code, payload.state ?? readRoom(payload.code))
    }
  })
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (!event.key || !event.key.startsWith(ROOM_PREFIX)) return
    const code = event.key.slice(ROOM_PREFIX.length)
    handleRemote(code, event.newValue ? JSON.parse(event.newValue) : null)
  })
}

export function isValidRoomCode(code) {
  return typeof code === 'string' && /^\d{4}$/.test(code)
}

export function generateRoomCode() {
  return String(Math.floor(Math.random() * 10000)).padStart(4, '0')
}

function generateFreeRoomCode() {
  for (let i = 0; i < 40; i += 1) {
    const code = generateRoomCode()
    if (!readRoom(code)) return code
  }
  throw new Error('Nie udało się wygenerować wolnego kodu pokoju.')
}

export function defaultRoomState(code) {
  return {
    code,
    phase: 'lobby',
    players: [
      { id: 1, name: 'Gracz 1', score: 0, timeLeft: 45 },
      { id: 2, name: 'Gracz 2', score: 0, timeLeft: 45 },
    ],
    timerDuration: 45,
    passPenalty: 3,
    categoryId: null,
    currentPrompt: null,
    activePlayerIndex: 0,
    turnStartedAt: null,
    reveal: null,
    winnerIndex: null,
    history: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  }
}

export function createRoom(code) {
  const roomCode = code ?? generateFreeRoomCode()
  if (!isValidRoomCode(roomCode)) {
    throw new Error('Kod pokoju musi składać się z 4 cyfr.')
  }
  if (readRoom(roomCode)) {
    throw new Error('Ten kod pokoju jest już zajęty.')
  }
  return writeRoom(roomCode, defaultRoomState(roomCode))
}

export function getRoom(code) {
  if (!isValidRoomCode(code)) return null
  return clone(readRoom(code))
}

export function ensureRoom(code) {
  if (!isValidRoomCode(code)) {
    throw new Error('Kod pokoju musi składać się z 4 cyfr.')
  }
  return getRoom(code) ?? writeRoom(code, defaultRoomState(code))
}

export function updateRoom(code, updater) {
  const prev = readRoom(code)
  if (!prev) {
    throw new Error('Pokój nie istnieje.')
  }
  const next = typeof updater === 'function' ? updater(clone(prev)) : { ...prev, ...updater }
  if (!next || typeof next !== 'object') {
    throw new Error('Aktualizacja pokoju musi zwrócić stan.')
  }
  return writeRoom(code, next)
}

export function subscribe(code, callback) {
  if (!listeners.has(code)) listeners.set(code, new Set())
  listeners.get(code).add(callback)
  callback(getRoom(code))
  return () => {
    const set = listeners.get(code)
    if (!set) return
    set.delete(callback)
    if (set.size === 0) listeners.delete(code)
  }
}
