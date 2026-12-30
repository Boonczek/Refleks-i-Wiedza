import { useEffect, useState } from 'react'
import {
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
} from 'lucide-react'
import { isImageUrl } from '../data/index.js'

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

function CategoryIcon({ name, size = 72 }) {
  const Icon = CATEGORY_ICONS[name] || Sparkles
  return <Icon size={size} />
}

export function TextPromptCard({ text, title = '', compact = false }) {
  const lines = String(text ?? '').split('\n').filter(Boolean).length
  const longText = lines > 1 || String(text ?? '').length > 42
  return (
    <div
      className={`flex w-full max-w-5xl flex-col items-center justify-center rounded-[2rem] bg-gradient-to-br from-indigo-700 via-fuchsia-700 to-amber-500 px-[4vw] text-center shadow-2xl ${
        compact ? 'min-h-20 py-3' : 'min-h-[36vh] py-[4vh]'
      }`}
    >
      {title ? (
        <p
          className={`mb-2 font-semibold uppercase tracking-[0.18em] text-amber-100 ${
            compact ? 'text-[0.55rem] leading-tight' : 'text-[clamp(1rem,2.6vh,1.8rem)]'
          }`}
        >
          {title}
        </p>
      ) : null}
      <p
        className={`whitespace-pre-line font-display text-white ${
          compact
            ? 'text-lg leading-tight'
            : longText
              ? 'text-[clamp(1.6rem,5.4vh,3.6rem)] leading-tight'
              : 'text-[clamp(3rem,12vh,8rem)] leading-none'
        }`}
      >
        {text}
      </p>
    </div>
  )
}

export function BrokenImageCard({ category, hint, promptId, compact = false }) {
  useEffect(() => {
    if (promptId) console.error('Broken prompt image', promptId)
  }, [promptId])

  return (
    <div
      className={`flex w-full max-w-4xl flex-col items-center justify-center rounded-[2rem] border-4 border-white/70 bg-gradient-to-br from-slate-800 to-slate-950 px-[4vw] text-center shadow-2xl ${
        compact ? 'min-h-20 py-3' : 'min-h-[36vh] py-[4vh]'
      }`}
    >
      <div className="text-gold">
        <CategoryIcon name={category?.icon} size={compact ? 28 : 84} />
      </div>
      <p className={`mt-3 font-semibold text-white/80 ${compact ? 'text-sm' : 'text-[clamp(1.1rem,2.6vh,1.8rem)]'}`}>
        {category?.name ?? 'Kategoria'}
      </p>
      <p className={`mt-2 font-display text-gold ${compact ? 'text-2xl' : 'text-[clamp(2rem,6vh,4.5rem)]'}`}>
        {hint || 'Zdjęcie niedostępne'}
      </p>
    </div>
  )
}

export default function PromptVisual({
  prompt,
  image,
  alt = '',
  category = null,
  compact = false,
  className = '',
}) {
  const src = image ?? prompt?.image ?? null
  const type = prompt?.type ?? (isImageUrl(src) ? 'image' : 'text')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [src, prompt?.id])

  if (type === 'text' || !isImageUrl(src)) {
    return (
      <TextPromptCard
        text={src || prompt?.hint || 'Hasło tekstowe'}
        title={prompt?.title ?? ''}
        compact={compact}
      />
    )
  }

  if (failed) {
    return (
      <BrokenImageCard
        category={category}
        hint={prompt?.hint}
        promptId={prompt?.id}
        compact={compact}
      />
    )
  }

  return (
    <div
      className={`prompt-frame inline-flex max-h-full max-w-full items-center justify-center rounded-[1.4rem] border-4 border-white bg-white p-2 shadow-[0_0_0_3px_rgba(245,197,66,0.85),0_18px_40px_rgba(0,0,0,0.45)] ${
        compact ? 'h-full w-full' : ''
      }`}
    >
      <img
        src={src}
        alt={alt}
        className={className || 'h-[52vh] w-[52vh] max-w-full object-contain'}
        draggable="false"
        onError={() => setFailed(true)}
      />
    </div>
  )
}
