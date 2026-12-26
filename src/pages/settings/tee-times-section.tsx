import { zodResolver } from '@hookform/resolvers/zod'
import type { ComponentProps } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import type { Club } from '@/api/session'
import { Button } from '@/components/ui/button'
import { useSaveTeeTimes } from './save-tee-times'
import {
  describeTeeTimes,
  describeTimeZone,
  teeTimesSchema,
  toForm,
  type TeeTimes,
  type TeeTimesForm,
} from './tee-times'

/** First tee, last tee and interval: the times golfers can book, the same every day. */
export function TeeTimesSection({ club }: { club: Club }) {
  const save = useSaveTeeTimes()
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isDirty },
  } = useForm<TeeTimesForm, unknown, TeeTimes>({
    resolver: zodResolver(teeTimesSchema),
    // Follows the cached club, without discarding what the user is typing.
    values: toForm(club),
    resetOptions: { keepDirtyValues: true },
  })
  const preview = teeTimesSchema.safeParse(useWatch({ control }))

  const onSubmit = handleSubmit(
    (teeTimes) => {
      save.mutate(teeTimes, {
        onSuccess: (saved) => {
          reset(toForm(saved))
        },
      })
    },
    () => {
      save.reset()
    },
  )

  return (
    <section
      aria-labelledby="tee-times-heading"
      className="max-w-2xl rounded-[20px] border border-border bg-card p-6"
    >
      <h2 id="tee-times-heading" className="font-serif text-2xl font-medium">
        Tee times
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        The times golfers can book a caddie for, the same every day. Times are in the club's local
        time: {describeTimeZone(club.timezone)}.
      </p>

      <form onSubmit={(e) => void onSubmit(e)} noValidate className="mt-5 flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            id="first-tee"
            label="First tee time"
            type="time"
            readOnly={save.isPending}
            error={errors.firstTee?.message}
            {...register('firstTee', { deps: ['lastTee'] })}
          />
          <Field
            id="last-tee"
            label="Last tee time"
            type="time"
            readOnly={save.isPending}
            error={errors.lastTee?.message}
            {...register('lastTee')}
          />
          <Field
            id="tee-interval"
            label="Interval (minutes)"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            readOnly={save.isPending}
            error={errors.interval?.message}
            {...register('interval')}
          />
        </div>

        <p data-testid="tee-times-preview" className="rounded-xl bg-muted px-4 py-3 text-sm">
          {preview.success
            ? describeTeeTimes(preview.data)
            : 'Enter valid tee times to see a preview.'}
        </p>

        <p className="text-sm text-muted-foreground">
          Changes apply to new bookings only. Existing bookings keep their time.
        </p>

        {save.error && (
          <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm">
            {save.error.message}
          </p>
        )}

        <div className="flex items-center gap-4">
          <Button type="submit" disabled={!isDirty || save.isPending}>
            {save.isPending ? 'Saving…' : 'Save'}
          </Button>
          <span role="status" className="text-sm text-muted-foreground">
            {save.isSuccess && !isDirty ? 'Tee times saved.' : ''}
          </span>
        </div>
      </form>
    </section>
  )
}

function Field({
  id,
  label,
  error,
  ...input
}: ComponentProps<'input'> & { id: string; label: string; error: string | undefined }) {
  const errorId = `${id}-error`
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive"
        {...input}
      />
      {error && (
        <p id={errorId} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
