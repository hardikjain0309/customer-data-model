export function EffectNote({ effects }: { effects: string[] | null }) {
  if (!effects?.length) return null
  return (
    <div className="effect" role="status">
      {effects.map((effect, index) => <p key={index}>{effect}</p>)}
    </div>
  )
}
