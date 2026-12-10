import * as Tooltip from '@radix-ui/react-tooltip'

function Glyph({ tone }: { tone: 'error' | 'warning' }) {
  return (
    <svg className={`error-icon ${tone}`} viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <circle cx="8" cy="8" r="7" fill="currentColor" />
      <rect x="7.1" y="3.8" width="1.8" height="5.4" rx="0.9" fill="#fff" />
      <circle cx="8" cy="11.6" r="1.05" fill="#fff" />
    </svg>
  )
}

/**
 * With a tooltip the icon is focusable, so keyboard users get the same text.
 * `multiline` renders the tooltip in a portal so a list is not clipped by a scrolling table.
 */
export function ErrorIcon({
  tooltip,
  tone = 'error',
  multiline = false,
}: {
  tooltip?: string
  tone?: 'error' | 'warning'
  multiline?: boolean
}) {
  if (!tooltip) return <Glyph tone={tone} />
  if (multiline) {
    return (
      <Tooltip.Provider delayDuration={100}>
        <Tooltip.Root>
          <Tooltip.Trigger asChild>
            <span className="tooltip-trigger" tabIndex={0} role="img" aria-label={tooltip}>
              <Glyph tone={tone} />
            </span>
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content className="tooltip-panel" side="left" sideOffset={8} collisionPadding={12}>
              {tooltip}
              <Tooltip.Arrow className="tooltip-panel-arrow" />
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>
    )
  }
  return (
    <span className="tooltip" tabIndex={0} role="img" aria-label={tooltip} data-tooltip={tooltip}>
      <Glyph tone={tone} />
    </span>
  )
}
