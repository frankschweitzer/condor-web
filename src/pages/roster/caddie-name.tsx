import type { Affiliation } from './affiliations'

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

/** Avatar (photo or initials) plus name, with a note when the caddie's own account isn't active. */
export function CaddieName({ affiliation }: { affiliation: Affiliation }) {
  const { caddie } = affiliation
  return (
    <div className="flex items-center gap-3">
      {caddie.photoUrl ? (
        <img src={caddie.photoUrl} alt="" className="size-9 rounded-full object-cover" />
      ) : (
        <span
          aria-hidden
          className="flex size-9 items-center justify-center rounded-full bg-brand-2 text-xs font-medium text-brand-foreground"
        >
          {initials(caddie.name)}
        </span>
      )}
      <div className="flex flex-col">
        <span data-slot="caddie-name" className="font-medium">
          {caddie.name}
        </span>
        {caddie.status !== 'active' && (
          <span className="text-xs text-destructive capitalize">{caddie.status}</span>
        )}
      </div>
    </div>
  )
}
