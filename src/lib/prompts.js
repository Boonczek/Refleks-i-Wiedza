import { getCategory } from '../data/index.js'

const USED_PREFIX = 'partyshow:used:'

function usedKey(categoryId) {
  return `${USED_PREFIX}${categoryId}`
}

export function getUsedPromptIds(categoryId) {
  try {
    const raw = localStorage.getItem(usedKey(categoryId))
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveUsedPromptIds(categoryId, ids) {
  localStorage.setItem(usedKey(categoryId), JSON.stringify(ids))
}

export function resetCategoryPool(categoryId) {
  localStorage.removeItem(usedKey(categoryId))
}

export function getPoolStats(categoryId) {
  const category = getCategory(categoryId)
  const total = category?.items.length ?? 0
  if (!category) return { remaining: 0, total: 0, used: 0 }
  const validIds = new Set(category.items.map((item) => item.id))
  const used = getUsedPromptIds(categoryId).filter((id) => validIds.has(id))
  return {
    remaining: Math.max(0, total - used.length),
    total,
    used: used.length,
  }
}

export function drawPrompt(categoryId) {
  const category = getCategory(categoryId)
  if (!category || category.items.length === 0) {
    throw new Error('Brak haseł w wybranej kategorii.')
  }

  const validIds = new Set(category.items.map((item) => item.id))
  let used = getUsedPromptIds(categoryId).filter((id) => validIds.has(id))
  let unused = category.items.filter((item) => !used.includes(item.id))

  if (unused.length === 0) {
    used = []
    unused = [...category.items]
  }

  const pick = unused[Math.floor(Math.random() * unused.length)]
  saveUsedPromptIds(categoryId, [...used, pick.id])

  return {
    id: pick.id,
    answer: pick.answer,
    image: pick.image,
    categoryId,
  }
}
