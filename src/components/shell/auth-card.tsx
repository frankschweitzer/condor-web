import type { ReactNode } from 'react'
import { CondorMark } from './logo'

/**
 * Full-viewport green (the top bar's `bg-brand`) with the form column centered,
 * used by sign-in and "not a club admin".
 */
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
    <div className="flex min-h-svh items-center justify-center bg-brand px-6 py-12 text-brand-foreground sm:px-10">
      <div className="flex w-full max-w-md flex-col items-center">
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
