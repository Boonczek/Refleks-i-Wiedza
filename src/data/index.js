const modules = import.meta.glob('./categories/*.json', { eager: true })

function normalizeCategory(mod) {
  const data = mod?.default ?? mod
  if (!data?.id || !Array.isArray(data.items)) return null
  return {
    id: data.id,
    name: data.name ?? data.id,
    icon: data.icon ?? 'Sparkles',
    description: data.description ?? '',
    items: data.items.map((item) => ({
      id: item.id,
      answer: item.answer,
      image: item.image,
    })),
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
