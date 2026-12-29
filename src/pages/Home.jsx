import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MonitorPlay, Smartphone, Sparkles } from 'lucide-react'
import { FIREBASE_MISSING_MESSAGE, isFirebaseConfigured } from '../firebase.js'
import { createRoom, isValidRoomCode } from '../services/syncService.js'

export default function Home() {
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const firebaseReady = isFirebaseConfigured()

  const digits = code.replace(/\D/g, '').slice(0, 4)

  async function createHostRoom() {
    setError('')
    if (!firebaseReady) {
      setError(FIREBASE_MISSING_MESSAGE)
      return
    }
    setCreating(true)
    try {
      const room = await createRoom()
      navigate(`/host/${room.code}`)
    } catch (err) {
      setError(err.message || 'Nie udało się utworzyć pokoju.')
    } finally {
      setCreating(false)
    }
  }

  function joinTv() {
    setError('')
    if (!firebaseReady) {
      setError(FIREBASE_MISSING_MESSAGE)
      return
    }
    if (!isValidRoomCode(digits)) {
      setError('Wpisz 4-cyfrowy kod pokoju.')
      return
    }
    navigate(`/tv/${digits}`)
  }

  return (
    <main className="relative min-h-dvh overflow-hidden bg-stage text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(245,197,66,0.18),_transparent_42%),radial-gradient(circle_at_bottom,_rgba(255,77,109,0.16),_transparent_40%)]" />
      <div className="relative mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center px-5 py-10">
        <div className="mb-10 text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-gold/30 bg-white/5 px-3 py-1 text-sm text-gold">
            <Sparkles size={16} />
            Gra imprezowa na czas
          </div>
          <h1 className="font-display text-6xl leading-none text-gold sm:text-7xl">Domówka Show</h1>
          <p className="mt-3 text-base text-white/70">
            Pojedynki na czas. Jeden telefon prowadzi, telewizor pokazuje hasła.
          </p>
        </div>

        {!firebaseReady ? (
          <p className="mb-5 rounded-2xl border border-hot/40 bg-hot/10 px-4 py-3 text-center text-sm leading-relaxed text-white">
            {FIREBASE_MISSING_MESSAGE}
          </p>
        ) : null}

        <div className="flex flex-col gap-4">
          <button
            type="button"
            onClick={createHostRoom}
            disabled={creating}
            className="flex min-h-20 items-center justify-center gap-3 rounded-3xl bg-gold px-5 text-xl font-extrabold text-stage shadow-[0_12px_40px_rgba(245,197,66,0.28)] active:scale-[0.99] disabled:opacity-60"
          >
            <Smartphone size={28} />
            {creating ? 'Tworzenie pokoju…' : 'Utwórz pokój (Prowadzący)'}
          </button>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-white/60">Kod pokoju</span>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{4}"
              maxLength={4}
              value={digits}
              onChange={(event) => setCode(event.target.value)}
              placeholder="np. 0427"
              className="h-16 w-full rounded-2xl border border-white/15 bg-white/5 px-4 text-center font-display text-5xl tracking-[0.4em] text-white outline-none ring-gold/40 placeholder:tracking-normal placeholder:text-white/25 focus:ring-2"
            />
          </label>

          <button
            type="button"
            onClick={joinTv}
            className="flex min-h-20 items-center justify-center gap-3 rounded-3xl border border-white/15 bg-white/8 px-5 text-xl font-extrabold text-white active:scale-[0.99]"
          >
            <MonitorPlay size={28} />
            Dołącz jako ekran (TV)
          </button>
        </div>

        {error ? <p className="mt-4 text-center text-sm text-hot">{error}</p> : null}
      </div>
    </main>
  )
}
