import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Volume2, VolumeX } from 'lucide-react'
import PromptVisual from '../components/PromptVisual.jsx'
import { getCategory, isImageUrl } from '../data/index.js'
import { useLiveTimes } from '../hooks/useLiveTimes.js'
import { useRoom } from '../hooks/useRoom.js'
import {
  applyPlayAgain,
  applyTimeout,
  formatClock,
  getCountdownLabel,
  isCountdownActive,
  isRevealActive,
} from '../lib/game.js'
import { FIREBASE_MISSING_MESSAGE, isFirebaseConfigured } from '../firebase.js'
import { isValidRoomCode, updateRoom } from '../services/syncService.js'
import {
  isMuted,
  playBuzzer,
  playCorrect,
  playCountdown,
  playPass,
  playTick,
  toggleMuted,
  unlockAudio,
} from '../utils/soundFX.js'

function MuteButton({ muted, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={muted ? 'Włącz dźwięk' : 'Wycisz'}
      className="absolute right-4 top-4 z-40 rounded-full border border-white/15 bg-black/40 p-2 text-white/80"
    >
      {muted ? <VolumeX size={22} /> : <Volume2 size={22} />}
    </button>
  )
}

function SoundGate({ visible, onUnlock }) {
  if (!visible) return null
  return (
    <div className="absolute inset-x-0 bottom-0 z-50 flex justify-center bg-gradient-to-t from-stage via-stage/80 to-transparent px-6 pb-[4vh] pt-16">
      <button
        type="button"
        onClick={onUnlock}
        className="rounded-full bg-gold px-8 py-4 text-[clamp(1.1rem,2.6vh,1.6rem)] font-extrabold text-stage shadow-[0_12px_40px_rgba(245,197,66,0.28)]"
      >
        Włącz dźwięk i gotowy
      </button>
    </div>
  )
}

function PlayerPanel({ player, time, score, active, paused, urgent }) {
  return (
    <div
      className={`rounded-[1.6rem] border px-[2.2vw] py-[1.6vh] ${
        urgent
          ? 'clock-urgent border-red-500 bg-red-500/15'
          : active
            ? 'border-gold bg-gold/15 shadow-[0_0_40px_rgba(245,197,66,0.18)]'
            : 'border-white/10 bg-white/5'
      }`}
    >
      <p className="truncate text-[clamp(1rem,2.2vh,1.6rem)] font-semibold text-white/70">{player.name}</p>
      <p
        className={`font-display leading-none ${active ? 'text-gold' : 'text-white'}`}
        style={{ fontSize: 'clamp(2.6rem, 9vh, 6.5rem)' }}
      >
        {formatClock(time)}
      </p>
      <p className="mt-1 text-[clamp(0.9rem,2vh,1.3rem)] text-white/60">Punkty: {score}</p>
      {active ? (
        <p className="text-[clamp(0.7rem,1.5vh,0.95rem)] font-bold uppercase tracking-[0.25em] text-gold">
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
  const countdown = getCountdownLabel(room, now)
  const countingDown = isCountdownActive(room, now)
  const [audioReady, setAudioReady] = useState(false)
  const [muted, setMutedState] = useState(() => isMuted())
  const [flash, setFlash] = useState(null)
  const prevRoomRef = useRef(null)
  const lastTickSecondRef = useRef(null)
  const lastCountdownRef = useRef(null)
  const buzzerPlayedRef = useRef(false)
  const preloadRef = useRef([])

  useEffect(() => {
    document.documentElement.classList.add('tv-root')
    document.body.classList.add('tv-root')
    return () => {
      document.documentElement.classList.remove('tv-root')
      document.body.classList.remove('tv-root')
    }
  }, [])

  useEffect(() => {
    if (!room || room.phase !== 'playing' || countingDown) return
    if (times[room.activePlayerIndex] <= 0) {
      updateRoom(kod, (prev) => applyTimeout(prev)).catch(() => {
        // Host may not have created the room yet.
      })
    }
  }, [kod, room, times, countingDown])

  useEffect(() => {
    const prev = prevRoomRef.current
    prevRoomRef.current = room
    if (!room || !prev) return

    const scored =
      room.players[0].score > prev.players[0].score || room.players[1].score > prev.players[1].score
    const passed = Boolean(room.reveal?.until && room.reveal.until !== prev.reveal?.until)

    if (scored) {
      playCorrect()
      setFlash('correct')
    } else if (passed) {
      playPass()
      setFlash('pass')
    }

    if (prev.phase !== 'finished' && room.phase === 'finished' && !buzzerPlayedRef.current) {
      buzzerPlayedRef.current = true
      playBuzzer()
    }
    if (room.phase !== 'finished') buzzerPlayedRef.current = false
  }, [room])

  useEffect(() => {
    if (!flash) return undefined
    const timeout = window.setTimeout(() => setFlash(null), 550)
    return () => window.clearTimeout(timeout)
  }, [flash])

  useEffect(() => {
    if (!countdown) {
      lastCountdownRef.current = null
      return
    }
    if (lastCountdownRef.current === countdown) return
    lastCountdownRef.current = countdown
    playCountdown(countdown === 'START!' ? 'start' : countdown)
  }, [countdown])

  useEffect(() => {
    const upcoming = [room?.currentPrompt, ...(room?.promptQueue ?? [])]
      .map((prompt) => prompt?.image)
      .filter((src) => isImageUrl(src))
      .slice(0, 5)
    preloadRef.current = upcoming.map((src) => {
      const image = new Image()
      image.src = src
      return image
    })
  }, [room?.currentPrompt?.id, room?.promptQueue])

  useEffect(() => {
    if (!room || room.phase !== 'playing' || countingDown) {
      lastTickSecondRef.current = null
      return
    }
    const activeTime = times[room.activePlayerIndex] ?? 0
    if (activeTime <= 0 || activeTime >= 10) {
      lastTickSecondRef.current = null
      return
    }
    const second = Math.ceil(activeTime)
    if (lastTickSecondRef.current === second) return
    lastTickSecondRef.current = second
    playTick()
  }, [room, times, countingDown])

  async function handleUnlock() {
    await unlockAudio()
    setAudioReady(true)
  }

  function handleMute() {
    setMutedState(toggleMuted())
  }

  const chrome = (
    <>
      <MuteButton muted={muted} onToggle={handleMute} />
      <SoundGate visible={!audioReady} onUnlock={handleUnlock} />
      {flash ? <div className={`tv-flash ${flash === 'correct' ? 'tv-flash-correct' : 'tv-flash-pass'}`} /> : null}
    </>
  )

  if (!valid) {
    return (
      <main className="tv-root relative flex items-center justify-center bg-stage text-3xl text-white">
        Nieprawidłowy kod pokoju
      </main>
    )
  }

  if (!isFirebaseConfigured()) {
    return (
      <main className="tv-root relative flex items-center justify-center bg-stage px-8 text-center text-2xl text-white">
        {FIREBASE_MISSING_MESSAGE}
      </main>
    )
  }

  if (!ready || !room) {
    return (
      <main className="tv-root relative flex flex-col items-center justify-center bg-stage text-white">
        {chrome}
        <p className="font-display text-[clamp(2.5rem,8vh,5rem)] text-gold">Domówka Show</p>
        <p className="mt-4 text-[clamp(1.2rem,3vh,2rem)] text-white/70">
          {ready ? 'Nie znaleziono pokoju o podanym kodzie' : `Czekam na pokój ${kod}…`}
        </p>
        <Link to="/" className="mt-8 text-lg text-white/40">
          Wróć
        </Link>
      </main>
    )
  }

  if (room.phase === 'lobby') {
    return (
      <main className="tv-root relative flex flex-col overflow-hidden bg-stage px-[3vw] py-[3vh] text-white">
        {chrome}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(245,197,66,0.16),_transparent_45%)]" />
        <div className="relative flex items-start justify-between gap-6 pr-14">
          <h1 className="font-display text-[clamp(2.4rem,8vh,5.5rem)] leading-none text-gold">Domówka Show</h1>
          <div className="text-right">
            <p className="text-[clamp(0.8rem,1.8vh,1.1rem)] uppercase tracking-[0.3em] text-white/40">Kod pokoju</p>
            <p className="font-display text-[clamp(3rem,10vh,6.5rem)] leading-none">{kod}</p>
          </div>
        </div>
        <div className="relative mt-[3vh] grid min-h-0 flex-1 grid-cols-2 gap-[2vw]">
          {room.players.map((player) => (
            <div key={player.id} className="flex min-h-0 flex-col justify-center rounded-[2rem] bg-white/5 px-[2.5vw]">
              <p className="text-[clamp(1rem,2.2vh,1.5rem)] text-white/45">Gracz</p>
              <p className="truncate font-display text-[clamp(2.4rem,9vh,6rem)] leading-none">{player.name}</p>
              <p className="mt-3 text-[clamp(1.2rem,3vh,2rem)] text-gold">{room.timerDuration}s</p>
            </div>
          ))}
        </div>
        <p className="relative mt-[2vh] text-center text-[clamp(1.1rem,2.8vh,1.9rem)] text-white/70">
          {category ? `Kategoria: ${category.name}` : 'Prowadzący wybiera kategorię'}
        </p>
        <p className="relative mt-1 text-center text-[clamp(0.9rem,2vh,1.2rem)] text-white/40">Oczekiwanie na start…</p>
      </main>
    )
  }

  if (room.phase === 'finished') {
    const winner = room.players[room.winnerIndex] ?? room.players[0]
    return (
      <main className="tv-root relative flex flex-col items-center justify-center overflow-hidden bg-stage px-[3vw] text-center text-white">
        {chrome}
        <p className="text-[clamp(1rem,2.4vh,1.5rem)] uppercase tracking-[0.35em] text-gold">Zwycięzca</p>
        <h1 className="mt-2 font-display text-[clamp(3.5rem,14vh,8rem)] leading-none">{winner.name}</h1>
        <div className="mt-[3vh] grid w-full max-w-5xl grid-cols-2 gap-[2vw]">
          {room.players.map((player) => (
            <div key={player.id} className="rounded-[1.6rem] bg-white/6 px-[2vw] py-[2vh]">
              <p className="text-[clamp(1rem,2.2vh,1.5rem)] text-white/55">{player.name}</p>
              <p className="font-display text-[clamp(3rem,10vh,6.5rem)] text-gold">{player.score}</p>
              <p className="text-[clamp(0.9rem,2vh,1.2rem)] text-white/40">punktów</p>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => updateRoom(kod, (prev) => applyPlayAgain(prev))}
          className="mt-[3vh] rounded-full bg-gold px-10 py-4 text-[clamp(1.2rem,3vh,1.9rem)] font-extrabold text-stage"
        >
          Zagraj ponownie
        </button>
      </main>
    )
  }

  const prompt = room.currentPrompt
  const paused = room.phase === 'paused'
  const activeTime = times[room.activePlayerIndex] ?? 0
  const promptKey = reveal ? `reveal-${room.reveal.answer}` : prompt?.id ?? 'prompt'

  return (
    <main className="tv-root relative grid grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden bg-stage px-[2.4vw] py-[2vh] text-white">
      {chrome}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(76,201,240,0.08),_transparent_50%)]" />
      <header className="relative flex items-center justify-between gap-4 pr-14">
        <p className="font-display text-[clamp(1.8rem,5vh,3.4rem)] leading-none text-gold">Domówka Show</p>
        <p className="truncate text-[clamp(0.95rem,2.2vh,1.5rem)] text-white/50">{category?.name}</p>
        <p className="font-display text-[clamp(1.8rem,5vh,3.4rem)] leading-none">{kod}</p>
      </header>

      <section className="relative flex min-h-0 items-center justify-center py-[1.5vh]">
        <div key={promptKey} className="prompt-swap flex h-full w-full items-center justify-center">
          {countdown ? null : reveal ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-[1.4vh] px-[2vw] text-center">
              <PromptVisual
                prompt={room.reveal}
                alt="Hasło"
                category={category}
                className="h-[38vh] w-[38vh] max-w-full object-contain"
              />
              <p className="text-[clamp(1rem,2.4vh,1.6rem)] uppercase tracking-[0.3em] text-orange-300">
                Pas — poprawna odpowiedź
              </p>
              <p className="font-display text-[clamp(2.4rem,8vh,6rem)] leading-none">{room.reveal.answer}</p>
            </div>
          ) : (
            <PromptVisual
              prompt={prompt}
              alt="Hasło"
              category={category}
              className="h-[52vh] w-[52vh] max-w-full object-contain"
            />
          )}
        </div>
        {paused ? (
          <div className="absolute inset-0 flex items-center justify-center bg-stage/55">
            <p className="font-display text-[clamp(3rem,12vh,7rem)] text-gold">PAUZA</p>
          </div>
        ) : null}
        {countdown ? (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-stage">
            <p className="font-display text-[clamp(5rem,22vh,12rem)] leading-none text-gold">{countdown}</p>
          </div>
        ) : null}
      </section>

      <section className="relative grid grid-cols-2 gap-[1.5vw]">
        {room.players.map((player, index) => (
          <PlayerPanel
            key={player.id}
            player={player}
            time={times[index]}
            score={player.score}
            active={room.activePlayerIndex === index}
            paused={paused}
            urgent={
              room.phase === 'playing' &&
              !countingDown &&
              room.activePlayerIndex === index &&
              activeTime < 10
            }
          />
        ))}
      </section>
    </main>
  )
}
