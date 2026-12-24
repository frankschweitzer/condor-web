import type { Affiliation } from './affiliations'

export type SortKey =
  'name' | 'rating' | 'rounds' | 'rate' | 'experience' | 'age' | 'handicap' | 'applied'
export type SortDir = 'asc' | 'desc'
export type Sort = { key: SortKey; dir: SortDir }

type Value = string | number | null

const valueOf: Record<SortKey, (a: Affiliation) => Value> = {
  name: (a) => a.caddie.name,
  // Unrated caddies sort as "no value", not as 0 stars.
  rating: (a) => (a.caddie.ratingCount > 0 ? a.caddie.ratingAvg : null),
  rounds: (a) => a.loopsCompleted,
  rate: (a) => a.suggestedRateCents,
  experience: (a) => a.caddie.yearsExperience,
  age: (a) => a.caddie.age,
  handicap: (a) => a.caddie.handicap,
  applied: (a) => a.createdAt,
}

function compare(a: Value, b: Value): number {
  if (typeof a === 'string' && typeof b === 'string')
    return a.localeCompare(b, undefined, { sensitivity: 'base' })
  return (a as number) - (b as number)
}

/** Sorts a copy of `rows`. Missing values (no rate, no rating) always go last; ties keep name order. */
export function sortAffiliations(rows: readonly Affiliation[], { key, dir }: Sort): Affiliation[] {
  const sign = dir === 'asc' ? 1 : -1
  return [...rows].sort((x, y) => {
    const a = valueOf[key](x)
    const b = valueOf[key](y)
    if (a === null || b === null) {
      if (a !== b) return a === null ? 1 : -1
    } else {
      const c = compare(a, b)
      if (c !== 0) return c * sign
    }
    return compare(x.caddie.name, y.caddie.name)
  })
}

/** Columns whose best value is the lowest: text, and handicap (lower plays better). */
const ASCENDING_FIRST: ReadonlySet<SortKey> = new Set(['name', 'handicap'])

/**
 * Clicking the active column flips it; a new column starts ascending for text
 * and handicap, descending for other numbers.
 */
export function nextSort(current: Sort, key: SortKey): Sort {
  if (current.key === key) return { key, dir: current.dir === 'asc' ? 'desc' : 'asc' }
  return { key, dir: ASCENDING_FIRST.has(key) ? 'asc' : 'desc' }
}

export function formatRate(cents: number | null): string {
  if (cents === null) return '—'
  const digits = cents % 100 === 0 ? 0 : 2
  const dollars = (cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
  return `$${dollars}`
}

export function formatRating(a: Affiliation): string {
  if (a.caddie.ratingCount === 0) return 'No ratings'
  return `${a.caddie.ratingAvg.toFixed(1)} (${a.caddie.ratingCount})`
}

export function formatYears(years: number): string {
  return years === 1 ? '1 yr' : `${years} yrs`
}

/** A dash when the caddie hasn't given a birth date. */
export function formatAge(age: number | null): string {
  return age === null ? '—' : String(age)
}

/**
 * Handicap index to one decimal. Below zero is a "plus" handicap, written the
 * way golfers write it: -2.1 shows as +2.1.
 */
export function formatHandicap(handicap: number | null): string {
  if (handicap === null) return '—'
  if (handicap < 0) return `+${(-handicap).toFixed(1)}`
  return handicap.toFixed(1)
}

// Birth dates are calendar dates (YYYY-MM-DD): format them in UTC so the
// viewer's time zone can't move them a day.
const birthDateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

/**
 * "Mar 4, 1990 (36)". The birth date comes from the club's roster row (the
 * public profile has only the age), so a caddie opened without one shows just
 * the age, and a dash when neither is known.
 */
export function formatBirthDate(birthDate: string | null, age: number | null): string {
  if (birthDate === null) return age === null ? '—' : `Age ${age}`
  const date = birthDateFormat.format(new Date(`${birthDate}T00:00:00Z`))
  return age === null ? date : `${date} (${age})`
}
