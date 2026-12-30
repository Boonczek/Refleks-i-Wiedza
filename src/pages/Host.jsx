import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  Apple,
  BadgeCheck,
  Brain,
  Building2,
  Clapperboard,
  Dumbbell,
  HardHat,
  Landmark,
  Medal,
  Microscope,
  Music,
  PawPrint,
  Refrigerator,
  Utensils,
  Check,
  Flag,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Smile,
  Sparkles,
  Tv,
  Undo2,
} from 'lucide-react'
import PromptVisual from '../components/PromptVisual.jsx'
import { categories, filterCategories, getCategory } from '../data/index.js'
import { useLiveTimes } from '../hooks/useLiveTimes.js'
import { usePoolStats } from '../hooks/usePoolStats.js'
import { useRoom } from '../hooks/useRoom.js'
import {
  TIMER_OPTIONS,
  applyCorrect,
  applyLobbyPatch,
  applyPass,
  applyPause,
  applyPlayAgain,
  applyResume,
  applyStart,
  applyTimeout,
  applyUndo,
  formatClock,
  getCountdownLabel,
  isCountdownActive,
} from '../lib/game.js'
import { FIREBASE_MISSING_MESSAGE, isFirebaseConfigured } from '../firebase.js'
import { ensureRoom, isValidRoomCode, updateRoom } from '../services/syncService.js'

const CATEGORY_ICONS = {
  Apple,
  BadgeCheck,
  Brain,
  Building2,
  Clapperboard,
  Dumbbell,
  Flag,
  HardHat,
  Landmark,
  Medal,
  Microscope,
  Music,
  PawPrint,
  Refrigerator,
  Smile,
  Sparkles,
  Utensils,
}

function CategoryRow({ category, selected, onSelect }) {
  const { remaining, total, reset, refresh } = usePoolStats(category.id)
  const Icon = CATEGORY_ICONS[category.icon] || Sparkles

  useEffect(() => {
    refresh()
  }, [refresh, selected])

  return (
    <div
      className={`rounded-2xl border p-3 ${
        selected ? 'border-gold bg-gold/10' : 'border-white/10 bg-white/5'
      }`}
    >
      <button type="button" onClick={onSelect} className="flex w-full items-start gap-3 text-left">
        <span className="mt-0.5 rounded-xl bg-white/10 p-2 text-gold">
          <Icon size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-bold">{category.name}</span>
          <span className="block text-sm text-white/55">{category.description}</span>
          <span className="mt-1 block text-sm font-semibold text-gold">
            {remaining}/{total}
          </span>
        </span>
      </button>
      <button
        type="button"
        onClick={reset}
        className="mt-3 inline-flex items-center gap-1 rounded-full border border-white/15 px-3 py-1 text-xs font-semibold text-white/80"
      >
        <RotateCcw size={12} />
        Resetuj pulę
      </button>
    </div>
  )
}

function HostLobby({ room, code }) {
  const categoryId = room.categoryId || categories[0]?.id
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState('all')
  const visibleCategories = filterCategories(categories, { query, kind })

  function patch(partial) {
    updateRoom(code, (prev) => applyLobbyPatch(prev, partial))
  }

  function setPlayerName(index, name) {
    const players = room.players.map((player, playerIndex) =>
      playerIndex === index ? { ...player, name } : player,
    )
    patch({ players })
  }

  function startGame() {
    updateRoom(code, (prev) => applyStart({ ...prev, categoryId }))
  }

  return (
    <div className="flex flex-1 flex-col gap-5 px-4 pb-8 pt-4">
      <section className="rounded-3xl border border-white/10 bg-panel p-4">
        <p className="text-sm uppercase tracking-[0.2em] text-white/45">Kod pokoju</p>
        <p className="font-display text-7xl leading-none text-gold">{code}</p>
        <Link
          to={`/tv/${code}`}
          target="_blank"
          className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-ice"
        >
          <Tv size={16} />
          Otwórz ekran TV
        </Link>
      </section>

      <section className="grid gap-3">
        {room.players.map((player, index) => (
          <label key={player.id} className="block">
            <span className="mb-1 block text-sm text-white/55">Gracz {index + 1}</span>
            <input
              value={player.name}
              onChange={(event) => setPlayerName(index, event.target.value)}
              className="h-14 w-full rounded-2xl border border-white/10 bg-white/5 px-4 text-lg font-semibold outline-none focus:border-gold"
            />
          </label>
        ))}
      </section>

      <section>
        <p className="mb-2 text-sm text-white/55">Czas na gracza</p>
        <div className="grid grid-cols-3 gap-2">
          {TIMER_OPTIONS.map((seconds) => (
            <button
              key={seconds}
              type="button"
              onClick={() => patch({ timerDuration: seconds })}
              className={`h-14 rounded-2xl text-lg font-extrabold ${
                room.timerDuration === seconds ? 'bg-gold text-stage' : 'bg-white/8 text-white'
              }`}
            >
              {seconds}s
            </button>
          ))}
        </div>
      </section>

      <section className="grid gap-3">
        <p className="text-sm text-white/55">Kategoria</p>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Szukaj kategorii"
          className="h-12 w-full rounded-2xl border border-white/10 bg-white/5 px-4 text-base outline-none focus:border-gold"
        />
        <div className="grid grid-cols-3 gap-2">
          {[
            ['all', 'Wszystkie'],
            ['image', 'Obrazkowe'],
            ['text', 'Tekstowe'],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setKind(value)}
              className={`h-11 rounded-2xl text-sm font-extrabold ${
                kind === value ? 'bg-gold text-stage' : 'bg-white/8 text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="grid max-h-[42vh] gap-3 overflow-y-auto pr-1">
          {visibleCategories.length === 0 ? (
            <p className="rounded-2xl bg-white/5 px-4 py-6 text-center text-sm text-white/50">
              Brak kategorii dla tego filtra.
            </p>
          ) : (
            visibleCategories.map((category) => (
              <CategoryRow
                key={category.id}
                category={category}
                selected={category.id === categoryId}
                onSelect={() => patch({ categoryId: category.id })}
              />
            ))
          )}
        </div>
      </section>

      <button
        type="button"
        onClick={startGame}
        className="mt-auto flex min-h-16 items-center justify-center rounded-3xl bg-hot text-2xl font-extrabold text-white"
      >
        Start gry
      </button>
    </div>
  )
}

function ClockCard({ name, score, time, active, paused }) {
  return (
    <div
      className={`rounded-2xl border px-3 py-3 ${
        active ? 'border-gold bg-gold/10' : 'border-white/10 bg-white/5'
      }`}
    >
      <p className="truncate text-sm font-semibold text-white/70">{name}</p>
      <p className="font-display text-5xl leading-none text-white">{formatClock(time)}</p>
      <p className="mt-1 text-sm text-gold">Punkty: {score}</p>
      {active ? (
        <p className="text-xs font-bold uppercase tracking-wider text-gold">
          {paused ? 'Pauza' : 'Tura'}
        </p>
      ) : null}
    </div>
  )
}

function isTypingTarget(target) {
  if (!target) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable
}

function HostPlay({ room, code, times, now }) {
  const [locked, setLocked] = useState(false)
  const prompt = room.currentPrompt
  const category = getCategory(room.categoryId)
  const paused = room.phase === 'paused'
  const countingDown = isCountdownActive(room, now)
  const countdown = getCountdownLabel(room, now)
  const canUndo = (room.history ?? []).length > 0

  function lockFor(ms) {
    setLocked(true)
    window.setTimeout(() => setLocked(false), ms)
  }

  function run(action) {
    if (locked && action !== 'undo' && action !== 'pause' && action !== 'resume') return
    if (countingDown && (action === 'correct' || action === 'pass')) return
    updateRoom(code, (prev) => {
      if (action === 'correct') return applyCorrect(prev)
      if (action === 'pass') return applyPass(prev)
      if (action === 'pause') return applyPause(prev)
      if (action === 'resume') return applyResume(prev)
      if (action === 'undo') return applyUndo(prev)
      return prev
    })
    if (action === 'pass') lockFor((room.passPenalty || 3) * 1000)
    else if (action === 'correct') lockFor(250)
  }

  useEffect(() => {
    function onKeyDown(event) {
      if (isTypingTarget(event.target)) return
      if (event.repeat) return

      if (event.code === 'Space' || event.key === 'ArrowUp') {
        event.preventDefault()
        if (!paused) run('correct')
        return
      }
      if (event.key === 'p' || event.key === 'P' || event.key === 'ArrowDown') {
        event.preventDefault()
        if (!paused) run('pass')
        return
      }
      if (event.key === 'Escape') {
        event.preventDefault()
        run(paused ? 'resume' : 'pause')
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  return (
    <div className="flex flex-1 flex-col gap-3 px-4 pb-5 pt-3">
      {countdown ? (
        <p className="rounded-2xl bg-gold/15 px-3 py-2 text-center font-display text-4xl text-gold">{countdown}</p>
      ) : null}
      <div className="flex items-center justify-between text-sm text-white/50">
        <span>Pokój {code}</span>
        <span>{category?.name}</span>
      </div>

      <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-panel p-3">
        <div className={`flex shrink-0 items-center justify-center rounded-xl bg-black/40 ${
          prompt?.type === 'text'
            ? 'min-h-36 w-52 overflow-visible p-1'
            : 'h-20 w-28 overflow-hidden'
        }`}>
          <PromptVisual
            prompt={prompt}
            alt=""
            category={category}
            compact
            className="h-full w-full object-contain"
          />
        </div>
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-[0.18em] text-white/40">Podgląd hasła</p>
          {prompt?.title ? (
            <p className="mt-1 truncate font-display text-2xl leading-tight text-gold">{prompt.title}</p>
          ) : null}
          {prompt?.type === 'text' && prompt?.hint ? (
            <p className="mt-1 whitespace-pre-line text-sm leading-snug text-white/80">{prompt.hint}</p>
          ) : null}
        </div>
      </div>

      <div className="rounded-3xl bg-white px-4 py-5 text-center text-stage">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-stage/45">Poprawna odpowiedź</p>
        <p className="mt-1 break-words font-display text-6xl leading-none">{prompt?.answer ?? '—'}</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {room.players.map((player, index) => (
          <ClockCard
            key={player.id}
            name={player.name}
            score={player.score}
            time={times[index]}
            active={room.activePlayerIndex === index}
            paused={paused}
          />
        ))}
      </div>

      <button
        type="button"
        disabled={paused || locked || countingDown}
        onClick={() => run('correct')}
        className="flex min-h-24 items-center justify-center gap-3 rounded-3xl bg-emerald-500 text-4xl font-black text-white disabled:opacity-40"
      >
        <Check size={36} />
        POPRAWNA
      </button>

      <button
        type="button"
        disabled={paused || locked || countingDown}
        onClick={() => run('pass')}
        className="flex min-h-16 items-center justify-center gap-2 rounded-3xl bg-orange-400 text-2xl font-black text-stage disabled:opacity-40"
      >
        <SkipForward size={26} />
        PAS
      </button>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => run(paused ? 'resume' : 'pause')}
          className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-white/10 text-lg font-bold"
        >
          {paused ? <Play size={20} /> : <Pause size={20} />}
          {paused ? 'WZNÓW' : 'PAUZA'}
        </button>
        <button
          type="button"
          disabled={!canUndo}
          onClick={() => run('undo')}
          className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-white/10 text-lg font-bold disabled:opacity-35"
        >
          <Undo2 size={20} />
          COFNIJ
        </button>
      </div>
    </div>
  )
}

function HostFinished({ room, code }) {
  const winner = room.players[room.winnerIndex] ?? room.players[0]

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 px-5 text-center">
      <p className="text-sm uppercase tracking-[0.25em] text-gold">Koniec gry</p>
      <h2 className="font-display text-6xl text-white">{winner.name} wygrywa</h2>
      <div className="grid w-full grid-cols-2 gap-3">
        {room.players.map((player) => (
          <div key={player.id} className="rounded-2xl bg-white/8 p-4">
            <p className="text-white/60">{player.name}</p>
            <p className="font-display text-5xl text-gold">{player.score}</p>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => updateRoom(code, (prev) => applyPlayAgain(prev))}
        className="min-h-16 w-full rounded-3xl bg-gold text-2xl font-extrabold text-stage"
      >
        Zagraj ponownie
      </button>
      <button
        type="button"
        disabled={(room.history ?? []).length === 0}
        onClick={() => updateRoom(code, (prev) => applyUndo(prev))}
        className="text-sm font-semibold text-white/60 disabled:opacity-30"
      >
        COFNIJ ostatni ruch
      </button>
    </div>
  )
}

export default function Host() {
  const { kod } = useParams()
  const valid = isValidRoomCode(kod)
  const { room, ready } = useRoom(valid ? kod : null)
  const { now, times } = useLiveTimes(room)

  useEffect(() => {
    if (!valid || !isFirebaseConfigured()) return undefined
    ensureRoom(kod).catch(() => {})
    return undefined
  }, [kod, valid])

  useEffect(() => {
    if (!valid || room?.phase !== 'lobby' || room.categoryId || !categories[0]) return
    updateRoom(kod, (prev) =>
      prev.phase === 'lobby' && !prev.categoryId
        ? applyLobbyPatch(prev, { categoryId: categories[0].id })
        : prev,
    )
  }, [kod, room?.phase, room?.categoryId, valid])

  useEffect(() => {
    if (!room || room.phase !== 'playing') return
    if (isCountdownActive(room, now)) return
    if (times[room.activePlayerIndex] <= 0) {
      updateRoom(kod, (prev) => applyTimeout(prev))
    }
  }, [kod, room, times, now])

  const title = useMemo(() => {
    if (!valid) return 'Nieprawidłowy kod'
    if (!ready) return 'Łączenie…'
    return 'Panel prowadzącego'
  }, [ready, valid])

  if (!valid) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-stage px-6 text-center text-white">
        <div>
          <p className="text-xl">Kod pokoju musi mieć 4 cyfry.</p>
          <Link to="/" className="mt-4 inline-block text-gold">
            Wróć na start
          </Link>
        </div>
      </main>
    )
  }

  if (!isFirebaseConfigured()) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-stage px-6 text-center text-white">
        <div className="max-w-md">
          <p className="text-lg leading-relaxed">{FIREBASE_MISSING_MESSAGE}</p>
          <Link to="/" className="mt-4 inline-block text-gold">
            Wróć na start
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-stage text-white">
      <header className="flex items-center justify-between px-4 pt-4">
        <Link to="/" className="font-display text-2xl leading-none text-gold sm:text-3xl">
          Domówka Show
        </Link>
        <span className="text-sm text-white/45">{title}</span>
      </header>

      {!room ? (
        <p className="px-4 py-10 text-white/60">Tworzenie pokoju…</p>
      ) : room.phase === 'lobby' ? (
        <HostLobby room={room} code={kod} />
      ) : room.phase === 'finished' ? (
        <HostFinished room={room} code={kod} />
      ) : (
        <HostPlay room={room} code={kod} times={times} now={now} />
      )}
    </main>
  )
}
