import { useCallback, useEffect, useState } from 'react'
import { getPoolStats, resetCategoryPool } from '../lib/prompts.js'

export function usePoolStats(categoryId) {
  const [stats, setStats] = useState(() => getPoolStats(categoryId))

  const refresh = useCallback(() => {
    setStats(getPoolStats(categoryId))
  }, [categoryId])

  useEffect(() => {
    refresh()
    const onStorage = (event) => {
      if (!event.key || event.key.startsWith('partyshow:used:')) refresh()
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener('focus', refresh)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('focus', refresh)
    }
  }, [refresh])

  const reset = useCallback(() => {
    resetCategoryPool(categoryId)
    refresh()
  }, [categoryId, refresh])

  return { ...stats, refresh, reset }
}
