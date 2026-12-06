import type { ReactNode } from 'react'
import { CondorMark } from './logo'

/** Green column on cream used by sign-in and "not a club admin" (Lovable sign-in look). */
export function AuthCard({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string
  title: string
  children: ReactNode
}) {
  return (
    <div className="flex min-h-svh justify-center bg-background">
      <div className="flex w-full max-w-md flex-col items-center bg-brand px-10 pt-16 pb-12 text-brand-foreground">
        <CondorMark className="size-16 rounded-xl" />
        <span className="mt-4 h-px w-10 bg-gold" />
        <p className="mt-6 text-[11px] font-medium tracking-[0.2em] text-gold uppercase">
          {eyebrow}
        </p>
        <h1 className="mt-3 text-center font-serif text-4xl leading-tight font-medium">{title}</h1>
        <div className="mt-10 w-full">{children}</div>
      </div>
    </div>
  )
}
