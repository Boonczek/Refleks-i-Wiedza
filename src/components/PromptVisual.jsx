export function isImageUrl(value) {
  return typeof value === 'string' && /^(https?:)?\/\//.test(value)
}

export default function PromptVisual({ image, alt = '', className = '', emojiClassName = '' }) {
  if (!image) return null

  if (isImageUrl(image)) {
    return (
      <img
        src={image}
        alt={alt}
        className={className}
        draggable="false"
      />
    )
  }

  return (
    <div className={emojiClassName} aria-hidden="true">
      {image}
    </div>
  )
}
