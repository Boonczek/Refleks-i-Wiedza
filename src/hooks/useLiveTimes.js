import { useEffect, useState } from 'react'
import { getLiveTimes } from '../lib/game.js'

export function useLiveTimes(room) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (room?.phase !== 'playing' || !room?.turnStartedAt) {
      setNow(Date.now())
      return undefined
    }

    let frame = 0
    const tick = () => {
      setNow(Date.now())
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    setNow(Date.now())
    return () => cancelAnimationFrame(frame)
  }, [room?.phase, room?.turnStartedAt, room?.activePlayerIndex, room?.countdownEndsAt])

  return {
    now,
    times: getLiveTimes(room, now),
  }
}
