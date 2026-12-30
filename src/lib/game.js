import { getDefaultCategoryId } from '../data/index.js'
import { drawPrompt, fillPromptQueue, takeQueuedPrompt } from './prompts.js'

const HISTORY_LIMIT = 30
export const TIMER_OPTIONS = [30, 45, 60]
export const DEFAULT_PASS_PENALTY = 3
export const REVEAL_MS = 2500
export const COUNTDOWN_MS = 4000

export function getLiveTimes(room, now = Date.now()) {
  if (!room?.players) return [0, 0]
  const times = room.players.map((player) => Number(player.timeLeft) || 0)
  if (room.phase === 'playing' && room.turnStartedAt && now >= room.turnStartedAt) {
    const elapsed = Math.max(0, (now - room.turnStartedAt) / 1000)
    const index = room.activePlayerIndex ?? 0
    times[index] = Math.max(0, times[index] - elapsed)
  }
  return times
}

export function formatClock(seconds) {
  const safe = Math.max(0, seconds)
  const whole = Math.floor(safe)
  const tenths = Math.floor((safe - whole) * 10)
  return `${whole}.${tenths}`
}

function freezeRoom(room, now = Date.now()) {
  const times = getLiveTimes(room, now)
  return {
    ...room,
    players: room.players.map((player, index) => ({
      ...player,
      timeLeft: times[index],
    })),
    turnStartedAt: null,
  }
}

function snapshot(room, now = Date.now()) {
  const frozen = freezeRoom(room, now)
  return {
    phase: frozen.phase,
    players: frozen.players,
    timerDuration: frozen.timerDuration,
    passPenalty: frozen.passPenalty,
    categoryId: frozen.categoryId,
    currentPrompt: frozen.currentPrompt,
    promptQueue: frozen.promptQueue ?? [],
    activePlayerIndex: frozen.activePlayerIndex,
    reveal: frozen.reveal,
    winnerIndex: frozen.winnerIndex,
    countdownEndsAt: frozen.countdownEndsAt ?? null,
    wasPlaying: room.phase === 'playing',
  }
}

function pushHistory(room, now = Date.now()) {
  const history = [...(room.history ?? []), snapshot(room, now)]
  return history.slice(-HISTORY_LIMIT)
}

function withTurnClock(room, now = Date.now()) {
  return {
    ...room,
    phase: 'playing',
    turnStartedAt: now,
    countdownEndsAt: null,
    winnerIndex: null,
  }
}

function finishGame(room, loserIndex) {
  const winnerIndex = loserIndex === 0 ? 1 : 0
  return {
    ...room,
    phase: 'finished',
    turnStartedAt: null,
    countdownEndsAt: null,
    reveal: null,
    winnerIndex,
    players: room.players.map((player, index) => ({
      ...player,
      timeLeft: index === loserIndex ? 0 : player.timeLeft,
    })),
  }
}

export function applyLobbyPatch(room, patch) {
  if (room.phase !== 'lobby') return room
  const next = { ...room, ...patch }
  if (patch.timerDuration) {
    next.players = next.players.map((player) => ({
      ...player,
      timeLeft: patch.timerDuration,
    }))
  }
  if (patch.players) {
    next.players = patch.players
  }
  return next
}

export function applyStart(room, now = Date.now()) {
  const categoryId = room.categoryId || getDefaultCategoryId()
  const duration = TIMER_OPTIONS.includes(room.timerDuration) ? room.timerDuration : 45
  const prompt = drawPrompt(categoryId)
  const countdownEndsAt = now + COUNTDOWN_MS
  return {
    ...room,
    phase: 'playing',
    categoryId,
    timerDuration: duration,
    passPenalty: room.passPenalty || DEFAULT_PASS_PENALTY,
    currentPrompt: prompt,
    promptQueue: fillPromptQueue(categoryId),
    activePlayerIndex: 0,
    turnStartedAt: countdownEndsAt,
    countdownEndsAt,
    reveal: null,
    winnerIndex: null,
    history: [],
    players: room.players.map((player) => ({
      ...player,
      score: 0,
      timeLeft: duration,
    })),
  }
}

export function applyCorrect(room, now = Date.now()) {
  if (room.phase !== 'playing' || !room.currentPrompt) return room
  if (isCountdownActive(room, now)) return room
  const frozen = freezeRoom(room, now)
  const times = frozen.players.map((player) => player.timeLeft)
  if (times[frozen.activePlayerIndex] <= 0) {
    return finishGame(frozen, frozen.activePlayerIndex)
  }

  const scorer = frozen.activePlayerIndex
  const nextIndex = scorer === 0 ? 1 : 0
  const next = takeQueuedPrompt(frozen)

  return withTurnClock(
    {
      ...frozen,
      history: pushHistory(room, now),
      currentPrompt: next.currentPrompt,
      promptQueue: next.promptQueue,
      activePlayerIndex: nextIndex,
      reveal: null,
      players: frozen.players.map((player, index) =>
        index === scorer ? { ...player, score: player.score + 1 } : player,
      ),
    },
    now,
  )
}

export function applyPass(room, now = Date.now()) {
  if (room.phase !== 'playing' || !room.currentPrompt) return room
  if (isCountdownActive(room, now)) return room
  const frozen = freezeRoom(room, now)
  const index = frozen.activePlayerIndex
  const penalty = frozen.passPenalty || DEFAULT_PASS_PENALTY
  const remaining = Math.max(0, frozen.players[index].timeLeft - penalty)
  const passed = frozen.currentPrompt

  const penalized = {
    ...frozen,
    history: pushHistory(room, now),
    players: frozen.players.map((player, playerIndex) =>
      playerIndex === index ? { ...player, timeLeft: remaining } : player,
    ),
  }

  if (remaining <= 0) {
    return finishGame(penalized, index)
  }

  const next = takeQueuedPrompt(frozen)
  return withTurnClock(
    {
      ...penalized,
      currentPrompt: next.currentPrompt,
      promptQueue: next.promptQueue,
      reveal: {
        answer: passed.answer,
        image: passed.image,
        type: passed.type,
        hint: passed.hint,
        title: passed.title ?? '',
        id: passed.id,
        until: now + REVEAL_MS,
      },
    },
    now,
  )
}

export function applyPause(room, now = Date.now()) {
  if (room.phase !== 'playing') return room
  return {
    ...freezeRoom(room, now),
    phase: 'paused',
    countdownEndsAt: null,
    history: pushHistory(room, now),
  }
}

export function applyResume(room, now = Date.now()) {
  if (room.phase !== 'paused') return room
  return withTurnClock(
    {
      ...room,
      history: pushHistory(room, now),
    },
    now,
  )
}

export function applyUndo(room, now = Date.now()) {
  const history = [...(room.history ?? [])]
  const previous = history.pop()
  if (!previous) return room

  const restored = {
    ...room,
    phase: previous.wasPlaying ? 'playing' : previous.phase,
    players: previous.players,
    timerDuration: previous.timerDuration,
    passPenalty: previous.passPenalty,
    categoryId: previous.categoryId,
    currentPrompt: previous.currentPrompt,
    promptQueue: previous.promptQueue ?? [],
    activePlayerIndex: previous.activePlayerIndex,
    reveal: previous.reveal,
    winnerIndex: previous.winnerIndex,
    history,
    countdownEndsAt: null,
    turnStartedAt: previous.wasPlaying ? now : null,
  }

  if (previous.phase === 'paused') {
    restored.phase = 'paused'
    restored.turnStartedAt = null
  }

  if (previous.phase === 'finished') {
    restored.phase = 'finished'
    restored.turnStartedAt = null
  }

  return restored
}

export function applyTimeout(room, now = Date.now()) {
  if (room.phase !== 'playing') return room
  const times = getLiveTimes(room, now)
  const index = room.activePlayerIndex ?? 0
  if (times[index] > 0) return room
  const frozen = freezeRoom(room, now)
  return finishGame(
    {
      ...frozen,
      history: pushHistory(room, now),
    },
    index,
  )
}

export function applyPlayAgain(room) {
  const duration = room.timerDuration || 45
  return {
    ...room,
    phase: 'lobby',
    currentPrompt: null,
    promptQueue: [],
    activePlayerIndex: 0,
    turnStartedAt: null,
    countdownEndsAt: null,
    reveal: null,
    winnerIndex: null,
    history: [],
    players: room.players.map((player) => ({
      ...player,
      score: 0,
      timeLeft: duration,
    })),
  }
}

export function isRevealActive(room, now = Date.now()) {
  return Boolean(room?.reveal?.until && now < room.reveal.until)
}

export function isCountdownActive(room, now = Date.now()) {
  return Boolean(
    room?.phase === 'playing' &&
      room.countdownEndsAt &&
      now < room.countdownEndsAt,
  )
}

export function getCountdownLabel(room, now = Date.now()) {
  if (!isCountdownActive(room, now)) return null
  const remaining = room.countdownEndsAt - now
  if (remaining > 3000) return '3'
  if (remaining > 2000) return '2'
  if (remaining > 1000) return '1'
  return 'START!'
}
