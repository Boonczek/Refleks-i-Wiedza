import { useEffect, useState } from 'react'
import { subscribe } from '../services/syncService.js'

export function useRoom(code) {
  const [room, setRoom] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!code) {
      setRoom(null)
      setReady(true)
      return undefined
    }
    setReady(false)
    const unsubscribe = subscribe(code, (state) => {
      setRoom(state)
      setReady(true)
    })
    return unsubscribe
  }, [code])

  return { room, ready }
}
