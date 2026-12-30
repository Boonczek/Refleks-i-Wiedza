const modules = import.meta.glob('./categories/*.json', { eager: true })

export function isImageUrl(value) {
  return typeof value === 'string' && /^(https?:)?\/\//.test(value)
}

function normalizeItem(item) {
  const image = item.image ?? null
  const type = item.type === 'text' || !isImageUrl(image) ? 'text' : 'image'
  return {
    id: item.id,
    answer: item.answer,
    image,
    type,
    hint: item.hint ?? '',
    title: item.title ?? '',
  }
}

function inferKind(category, items) {
  if (category.kind === 'image' || category.kind === 'text') return category.kind
  const imageCount = items.filter((item) => item.type === 'image').length
  return imageCount > items.length / 2 ? 'image' : 'text'
}

function normalizeCategory(mod) {
  const data = mod?.default ?? mod
  if (!data?.id || !Array.isArray(data.items)) return null
  const items = data.items.map(normalizeItem)
  return {
    id: data.id,
    name: data.name ?? data.id,
    icon: data.icon ?? 'Sparkles',
    description: data.description ?? '',
    kind: inferKind(data, items),
    items,
  }
}

export const categories = Object.values(modules)
  .map(normalizeCategory)
  .filter(Boolean)
  .sort((a, b) => a.name.localeCompare(b.name, 'pl'))

export function getCategory(categoryId) {
  return categories.find((category) => category.id === categoryId) ?? null
}

export function getDefaultCategoryId() {
  return categories[0]?.id ?? null
}

export function filterCategories(list, { query = '', kind = 'all' } = {}) {
  const needle = query.trim().toLocaleLowerCase('pl')
  return list.filter((category) => {
    const matchesKind = kind === 'all' || category.kind === kind
    const matchesQuery = !needle || category.name.toLocaleLowerCase('pl').includes(needle)
    return matchesKind && matchesQuery
  })
}
