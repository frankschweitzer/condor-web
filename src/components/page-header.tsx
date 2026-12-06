import type { ReactNode } from 'react'

/** Page title row (Figma: Cormorant Garamond 30) with optional right-hand content. */
export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <h1 className="font-serif text-3xl font-medium">{title}</h1>
      {children && <div className="text-sm text-muted-foreground">{children}</div>}
    </div>
  )
}
