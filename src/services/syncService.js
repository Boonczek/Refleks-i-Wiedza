/**
 * Domówka Show sync service — public API
 *
 * Live room state is stored in Firebase Realtime Database at `rooms/{kod}`.
 * Callers keep using these functions; they should not talk to Firebase directly.
 *
 * generateRoomCode()
 *   Returns a random 4-digit string, e.g. "0427".
 *
 * isValidRoomCode(code)
 *   True when `code` is exactly four digits.
 *
 * createRoom(code?)
 *   Creates a lobby room in Firebase. If `code` is omitted, a free 4-digit
 *   code is chosen. Returns the room state. Throws if the code is taken,
 *   invalid, or Firebase is not configured.
 *
 * ensureRoom(code)
 *   Returns the existing room or creates a new lobby for that code.
 *
 * getRoom(code)
 *   Returns the current room state or null.
 *
 * updateRoom(code, updater)
 *   `updater` is `(prevState) => nextState` or a partial object merged into
 *   the previous state. Writes the result to Firebase.
 *   Returns the next state. Throws if the room does not exist.
 *
 * subscribe(code, callback)
 *   Listens with onValue() and invokes `callback(state)` on every change
 *   (state may be null). Returns an unsubscribe function.
 *
 * Time is never ticked through this service: clients count down locally from
 * `turnStartedAt` and `timeLeft`.
 */

import { get, onValue, ref, runTransaction, set } from 'firebase/database'
import {
  FIREBASE_MISSING_MESSAGE,
  getFirebaseDb,
  isFirebaseConfigured,
} from '../firebase.js'

const listeners = new Map()
const cache = new Map()

function clone(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value))
}

function requireDb() {
  const db = getFirebaseDb()
  if (!isFirebaseConfigured() || !db) {
    throw new Error(FIREBASE_MISSING_MESSAGE)
  }
  return db
}

function roomRef(code) {
  return ref(requireDb(), `rooms/${code}`)
}

function asArray(value) {
  if (Array.isArray(value)) return value
  if (value && typeof value === 'object') return Object.values(value)
  return []
}

function normalizeRoom(code, value) {
  if (!value || typeof value !== 'object') return null
  const base = defaultRoomState(code)
  return {
    ...base,
    ...value,
    code,
    players: asArray(value.players).map((player, index) => ({
      ...base.players[index],
      ...player,
    })),
    history: asArray(value.history),
    promptQueue: asArray(value.promptQueue),
    currentPrompt: value.currentPrompt ?? null,
    reveal: value.reveal ?? null,
    turnStartedAt: value.turnStartedAt ?? null,
    countdownEndsAt: value.countdownEndsAt ?? null,
    winnerIndex: value.winnerIndex ?? null,
    categoryId: value.categoryId ?? null,
  }
}

function sanitize(state) {
  return JSON.parse(JSON.stringify(state))
}

function emitLocal(code, state) {
  cache.set(code, state)
  const setListeners = listeners.get(code)
  if (!setListeners) return
  const snapshot = clone(state)
  setListeners.forEach((callback) => {
    callback(snapshot)
  })
}

export function isValidRoomCode(code) {
  return typeof code === 'string' && /^\d{4}$/.test(code)
}

export function generateRoomCode() {
  return String(Math.floor(Math.random() * 10000)).padStart(4, '0')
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
    promptQueue: [],
    reveal: null,
    activePlayerIndex: 0,
    turnStartedAt: null,
    countdownEndsAt: null,
    winnerIndex: null,
    history: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  }
}

export async function getRoom(code) {
  if (!isValidRoomCode(code)) return null
  if (!isFirebaseConfigured()) return null
  const snapshot = await get(roomRef(code))
  if (!snapshot.exists()) return null
  return normalizeRoom(code, snapshot.val())
}

async function generateFreeRoomCode() {
  for (let i = 0; i < 40; i += 1) {
    const code = generateRoomCode()
    const existing = await getRoom(code)
    if (!existing) return code
  }
  throw new Error('Nie udało się wygenerować wolnego kodu pokoju.')
}

export async function createRoom(code) {
  requireDb()
  const roomCode = code ?? (await generateFreeRoomCode())
  if (!isValidRoomCode(roomCode)) {
    throw new Error('Kod pokoju musi składać się z 4 cyfr.')
  }

  const state = defaultRoomState(roomCode)
  const result = await runTransaction(roomRef(roomCode), (current) => {
    if (current) return
    return sanitize(state)
  })

  if (!result.committed) {
    throw new Error('Ten kod pokoju jest już zajęty.')
  }

  const created = normalizeRoom(roomCode, result.snapshot.val())
  emitLocal(roomCode, created)
  return clone(created)
}

export async function ensureRoom(code) {
  if (!isValidRoomCode(code)) {
    throw new Error('Kod pokoju musi składać się z 4 cyfr.')
  }
  return (await getRoom(code)) ?? createRoom(code)
}

export async function updateRoom(code, updater) {
  requireDb()
  const prev = cache.get(code) ?? (await getRoom(code))
  if (!prev) {
    throw new Error('Pokój nie istnieje.')
  }

  const nextRaw = typeof updater === 'function' ? updater(clone(prev)) : { ...prev, ...updater }
  if (!nextRaw || typeof nextRaw !== 'object') {
    throw new Error('Aktualizacja pokoju musi zwrócić stan.')
  }

  const next = normalizeRoom(code, { ...nextRaw, updatedAt: Date.now() })
  emitLocal(code, next)
  await set(roomRef(code), sanitize(next))
  return clone(next)
}

export function subscribe(code, callback) {
  if (!listeners.has(code)) listeners.set(code, new Set())
  listeners.get(code).add(callback)

  if (!isValidRoomCode(code) || !isFirebaseConfigured()) {
    callback(null)
    return () => {
      listeners.get(code)?.delete(callback)
    }
  }

  const unsubscribeFirebase = onValue(
    roomRef(code),
    (snapshot) => {
      const state = snapshot.exists() ? normalizeRoom(code, snapshot.val()) : null
      cache.set(code, state)
      callback(clone(state))
    },
    () => {
      callback(null)
    },
  )

  return () => {
    unsubscribeFirebase()
    const setListeners = listeners.get(code)
    if (!setListeners) return
    setListeners.delete(callback)
    if (setListeners.size === 0) listeners.delete(code)
  }
}
