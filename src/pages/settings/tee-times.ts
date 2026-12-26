import { z } from 'zod'
import type { Club } from '@/api/session'

/**
 * Tee times are wall-clock minutes after midnight at the club. Everything here
 * is plain arithmetic on those minutes: no Date, so the browser's timezone
 * can't shift them.
 */
export type TeeTimes = Pick<Club, 'firstTeeMinutes' | 'lastTeeMinutes' | 'teeIntervalMinutes'>

const pad = (n: number) => String(n).padStart(2, '0')

/** 490 -> '08:10', the value format of <input type="time">. */
export function minutesToInput(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}

/** '08:10' -> 490. */
function inputToMinutes(value: string): number {
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5))
}

/** 490 -> '8:10 AM'. */
export function formatMinutes(minutes: number): string {
  const hour = Math.floor(minutes / 60)
  return `${hour % 12 || 12}:${pad(minutes % 60)} ${hour < 12 ? 'AM' : 'PM'}`
}

const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/

/** Form fields (strings, as typed) -> the PATCH /clubs/me body. */
export const teeTimesSchema = z
  .object({
    firstTee: z.string().regex(HH_MM, 'Enter a time'),
    lastTee: z.string().regex(HH_MM, 'Enter a time'),
    interval: z
      .string()
      .trim()
      .refine((v) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 60, {
        error: 'Enter a whole number from 1 to 60',
      }),
  })
  // Zero-padded HH:MM strings sort in time order.
  .refine((v) => v.lastTee >= v.firstTee, {
    path: ['lastTee'],
    error: "Last tee time can't be before the first",
    // Check the times even while the interval is invalid.
    when: ({ value }) => {
      const { firstTee, lastTee } = value as Record<string, string>
      return HH_MM.test(firstTee ?? '') && HH_MM.test(lastTee ?? '')
    },
  })
  .transform((v): TeeTimes => ({
    firstTeeMinutes: inputToMinutes(v.firstTee),
    lastTeeMinutes: inputToMinutes(v.lastTee),
    teeIntervalMinutes: Number(v.interval),
  }))

export type TeeTimesForm = z.input<typeof teeTimesSchema>

export function toForm(club: TeeTimes): TeeTimesForm {
  return {
    firstTee: minutesToInput(club.firstTeeMinutes),
    lastTee: minutesToInput(club.lastTeeMinutes),
    interval: String(club.teeIntervalMinutes),
  }
}

/**
 * '49 tee times a day, 8:00 AM to 4:00 PM'. Slots are first + n * interval, no
 * later than the last tee, so the end shown is the real final slot.
 */
export function describeTeeTimes(t: TeeTimes): string {
  const steps = Math.floor((t.lastTeeMinutes - t.firstTeeMinutes) / t.teeIntervalMinutes)
  const first = formatMinutes(t.firstTeeMinutes)
  if (steps === 0) return `1 tee time a day, at ${first}`
  const final = formatMinutes(t.firstTeeMinutes + steps * t.teeIntervalMinutes)
  return `${steps + 1} tee times a day, ${first} to ${final}`
}

/** 'Eastern Time (America/New_York)'. */
export function describeTimeZone(timeZone: string): string {
  const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longGeneric' })
    .formatToParts()
    .find((part) => part.type === 'timeZoneName')?.value
  return name && name !== timeZone ? `${name} (${timeZone})` : timeZone
}
