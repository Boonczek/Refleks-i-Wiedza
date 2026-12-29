import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import PromptVisual from '../components/PromptVisual.jsx'
import { getCategory } from '../data/index.js'
import { useLiveTimes } from '../hooks/useLiveTimes.js'
import { useRoom } from '../hooks/useRoom.js'
import { applyPlayAgain, applyTimeout, formatClock, isRevealActive } from '../lib/game.js'
import { isValidRoomCode, updateRoom } from '../services/syncService.js'

function PlayerPanel({ player, time, score, active, paused }) {
  return (
    <div
      className={`rounded-[2rem] border px-6 py-5 ${
        active
          ? 'border-gold bg-gold/15 shadow-[0_0_40px_rgba(245,197,66,0.18)]'
          : 'border-white/10 bg-white/5'
      }`}
    >
      <p className="truncate text-2xl font-semibold text-white/70">{player.name}</p>
      <p className={`font-display text-8xl leading-none ${active ? 'text-gold' : 'text-white'}`}>
        {formatClock(time)}
      </p>
      <p className="mt-2 text-xl text-white/60">Punkty: {score}</p>
      {active ? (
        <p className="mt-1 text-sm font-bold uppercase tracking-[0.25em] text-gold">
          {paused ? 'Pauza' : 'Tura'}
        </p>
      ) : null}
    </div>
  )
}

export default function Tv() {
  const { kod } = useParams()
  const valid = isValidRoomCode(kod)
  const { room, ready } = useRoom(valid ? kod : null)
  const { now, times } = useLiveTimes(room)
  const category = getCategory(room?.categoryId)
  const reveal = isRevealActive(room, now)

  useEffect(() => {
    if (!room || room.phase !== 'playing') return
    if (times[room.activePlayerIndex] <= 0) {
      try {
        updateRoom(kod, (prev) => applyTimeout(prev))
      } catch {
        // Host may not have created the room yet.
      }
    }
  }, [kod, room, times])

  if (!valid) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-stage text-3xl text-white">
        Nieprawidłowy kod pokoju
      </main>
    )
  }

  if (!ready || !room) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center bg-stage text-white">
        <p className="font-display text-7xl text-gold">PartyShow</p>
        <p className="mt-4 text-3xl text-white/70">Czekam na pokój {kod}…</p>
        <Link to="/" className="mt-8 text-lg text-white/40">
          Wróć
        </Link>
      </main>
    )
  }

  if (room.phase === 'lobby') {
    return (
      <main className="relative flex min-h-dvh flex-col overflow-hidden bg-stage px-10 py-8 text-white">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(245,197,66,0.16),_transparent_45%)]" />
        <div className="relative flex items-start justify-between">
          <h1 className="font-display text-7xl text-gold">PartyShow</h1>
          <div className="text-right">
            <p className="text-lg uppercase tracking-[0.3em] text-white/40">Kod pokoju</p>
            <p className="font-display text-8xl leading-none">{kod}</p>
          </div>
        </div>
        <div className="relative mt-16 grid flex-1 grid-cols-2 gap-8">
          {room.players.map((player) => (
            <div key={player.id} className="flex flex-col justify-center rounded-[2.5rem] bg-white/5 px-10">
              <p className="text-2xl text-white/45">Gracz</p>
              <p className="font-display text-8xl leading-none">{player.name}</p>
              <p className="mt-4 text-3xl text-gold">{room.timerDuration}s</p>
            </div>
          ))}
        </div>
        <p className="relative mt-8 text-center text-3xl text-white/70">
          {category ? `Kategoria: ${category.name}` : 'Prowadzący wybiera kategorię'}
        </p>
        <p className="relative mt-2 text-center text-xl text-white/40">Oczekiwanie na start…</p>
      </main>
    )
  }

  if (room.phase === 'finished') {
    const winner = room.players[room.winnerIndex] ?? room.players[0]
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center bg-stage px-8 text-center text-white">
        <p className="text-2xl uppercase tracking-[0.35em] text-gold">Zwycięzca</p>
        <h1 className="mt-3 font-display text-[8rem] leading-none">{winner.name}</h1>
        <div className="mt-10 grid w-full max-w-4xl grid-cols-2 gap-6">
          {room.players.map((player) => (
            <div key={player.id} className="rounded-[2rem] bg-white/6 px-8 py-6">
              <p className="text-2xl text-white/55">{player.name}</p>
              <p className="font-display text-8xl text-gold">{player.score}</p>
              <p className="text-xl text-white/40">punktów</p>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => updateRoom(kod, (prev) => applyPlayAgain(prev))}
          className="mt-12 rounded-full bg-gold px-12 py-5 text-3xl font-extrabold text-stage"
        >
          Zagraj ponownie
        </button>
      </main>
    )
  }

  const prompt = room.currentPrompt
  const paused = room.phase === 'paused'

  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden bg-stage px-8 py-6 text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(76,201,240,0.08),_transparent_50%)]" />
      <header className="relative flex items-center justify-between">
        <p className="font-display text-5xl text-gold">PartyShow</p>
        <p className="text-2xl text-white/50">{category?.name}</p>
        <p className="font-display text-5xl">{kod}</p>
      </header>

      <section className="relative flex flex-1 items-center justify-center py-6">
        {reveal ? (
          <div className="text-center">
            <p className="text-2xl uppercase tracking-[0.3em] text-orange-300">Pas — poprawna odpowiedź</p>
            <p className="mt-4 font-display text-[7rem] leading-none">{room.reveal.answer}</p>
          </div>
        ) : (
          <div className="flex h-full max-h-[58vh] w-full items-center justify-center">
            <PromptVisual
              image={prompt?.image}
              alt="Hasło"
              className="max-h-[58vh] max-w-full rounded-3xl object-contain shadow-2xl"
              emojiClassName="text-[14rem] leading-none"
            />
          </div>
        )}
        {paused ? (
          <div className="absolute inset-0 flex items-center justify-center bg-stage/55">
            <p className="font-display text-8xl text-gold">PAUZA</p>
          </div>
        ) : null}
      </section>

      <section className="relative grid grid-cols-2 gap-6">
        {room.players.map((player, index) => (
          <PlayerPanel
            key={player.id}
            player={player}
            time={times[index]}
            score={player.score}
            active={room.activePlayerIndex === index}
            paused={paused}
          />
        ))}
      </section>
    </main>
  )
}
