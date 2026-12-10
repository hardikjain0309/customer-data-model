function Glyph() {
  return (
    <svg className="error-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <circle cx="8" cy="8" r="7" fill="currentColor" />
      <rect x="7.1" y="3.8" width="1.8" height="5.4" rx="0.9" fill="#fff" />
      <circle cx="8" cy="11.6" r="1.05" fill="#fff" />
    </svg>
  )
}

/** With a tooltip the icon is focusable, so keyboard users get the same text. */
export function ErrorIcon({ tooltip }: { tooltip?: string }) {
  if (!tooltip) return <Glyph />
  return (
    <span className="tooltip" tabIndex={0} role="img" aria-label={tooltip} data-tooltip={tooltip}>
      <Glyph />
    </span>
  )
}
