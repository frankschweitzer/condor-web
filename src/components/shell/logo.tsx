import { cn } from '@/lib/utils'

export function CondorMark({ className }: { className?: string }) {
  return (
    <img
      src="/condor-logo.png"
      alt=""
      aria-hidden
      className={cn('size-[30px] rounded-md', className)}
      width={30}
      height={30}
    />
  )
}

/** Logo + "Condor" wordmark, as in the top bar. */
export function CondorLogo() {
  return (
    <span className="flex items-center gap-2.5">
      <CondorMark />
      <span className="font-serif text-[22px] leading-none font-medium tracking-tight">Condor</span>
    </span>
  )
}
