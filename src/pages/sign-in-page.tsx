import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { takeSessionExpired, useAuth } from '@/auth/auth-context'
import { signInErrorMessage } from '@/auth/sign-in-errors'
import { AuthCard } from '@/components/shell/auth-card'
import { Spinner } from '@/components/states'

const schema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
})
type FormValues = z.infer<typeof schema>

const inputClass =
  'h-11 w-full border-0 border-b border-brand-foreground/30 bg-transparent px-0 text-[15px] text-brand-foreground outline-none placeholder:text-brand-foreground/40 focus:border-gold aria-invalid:border-[#e8a19d]'
const labelClass = 'text-[11px] font-medium tracking-[0.2em] text-brand-foreground/60 uppercase'

export function SignInPage() {
  const { signIn } = useAuth()
  // Read once: the flag is cleared as it's read.
  const [expired] = useState(takeSessionExpired)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setSubmitError(null)
    try {
      await signIn(email, password)
      // The route guard sends the user on once Firebase reports the session.
    } catch (error) {
      setSubmitError(signInErrorMessage(error))
    }
  })

  return (
    <AuthCard eyebrow="Club sign-in" title="Club administration">
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-6">
        {expired && !submitError && (
          <p role="status" className="rounded-xl bg-brand-2 px-4 py-3 text-sm">
            Your session expired. Sign in again.
          </p>
        )}

        <div className="flex flex-col gap-1">
          <label htmlFor="email" className={labelClass}>
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            autoFocus
            aria-invalid={errors.email ? true : undefined}
            className={inputClass}
            {...register('email')}
          />
          {errors.email && <p className="text-xs text-[#f0b3af]">{errors.email.message}</p>}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="password" className={labelClass}>
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            aria-invalid={errors.password ? true : undefined}
            className={inputClass}
            {...register('password')}
          />
          {errors.password && <p className="text-xs text-[#f0b3af]">{errors.password.message}</p>}
        </div>

        {submitError && (
          <p role="alert" className="text-sm text-[#f0b3af]">
            {submitError}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-gold text-gold transition-colors hover:bg-gold hover:text-brand disabled:opacity-60"
        >
          {isSubmitting && <Spinner className="size-4 border-gold/30 border-t-gold" />}
          Sign in
        </button>
      </form>
    </AuthCard>
  )
}
