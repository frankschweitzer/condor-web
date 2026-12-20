import { describe, expect, it } from 'vitest'
import type { Affiliation } from './affiliations'
import {
  formatAge,
  formatBirthDate,
  formatHandicap,
  formatRate,
  formatRating,
  nextSort,
  sortAffiliations,
} from './sort'

function row(name: string, rateCents: number | null, rating: [number, number] = [0, 0]) {
  return {
    id: name,
    suggestedRateCents: rateCents,
    loopsCompleted: 0,
    createdAt: '2026-11-01T00:00:00.000Z',
    caddie: { name, yearsExperience: 1, ratingAvg: rating[0], ratingCount: rating[1] },
  } as Affiliation
}

const names = (rows: Affiliation[]) => rows.map((r) => r.caddie.name)

describe('sortAffiliations', () => {
  const rows = [row('cara', 5000), row('Abe', null), row('Bea', 9000), row('dan', 5000)]

  it('sorts names case-insensitively', () => {
    expect(names(sortAffiliations(rows, { key: 'name', dir: 'asc' }))).toEqual([
      'Abe',
      'Bea',
      'cara',
      'dan',
    ])
  })

  it('keeps missing values last in both directions and breaks ties by name', () => {
    expect(names(sortAffiliations(rows, { key: 'rate', dir: 'asc' }))).toEqual([
      'cara',
      'dan',
      'Bea',
      'Abe',
    ])
    expect(names(sortAffiliations(rows, { key: 'rate', dir: 'desc' }))).toEqual([
      'Bea',
      'cara',
      'dan',
      'Abe',
    ])
  })

  it('treats unrated caddies as having no rating', () => {
    const rated = [row('A', 1, [0, 0]), row('B', 1, [3, 2])]
    expect(names(sortAffiliations(rated, { key: 'rating', dir: 'asc' }))).toEqual(['B', 'A'])
  })

  it('does not mutate its input', () => {
    const copy = [...rows]
    sortAffiliations(rows, { key: 'name', dir: 'desc' })
    expect(rows).toEqual(copy)
  })
})

describe('nextSort', () => {
  it('flips the active column and starts new ones by type', () => {
    expect(nextSort({ key: 'name', dir: 'asc' }, 'name')).toEqual({ key: 'name', dir: 'desc' })
    expect(nextSort({ key: 'name', dir: 'asc' }, 'rate')).toEqual({ key: 'rate', dir: 'desc' })
    expect(nextSort({ key: 'rate', dir: 'desc' }, 'name')).toEqual({ key: 'name', dir: 'asc' })
  })
})

describe('formatting', () => {
  it('formats rate and rating', () => {
    expect(formatRate(null)).toBe('—')
    expect(formatRate(12550)).toBe('$125.50')
    expect(formatRating(row('A', 1, [4.25, 3]))).toBe('4.3 (3)')
    expect(formatRating(row('A', 1))).toBe('No ratings')
  })
})

describe('caddie fields', () => {
  it('formats age with a dash when unknown', () => {
    expect(formatAge(31)).toBe('31')
    expect(formatAge(null)).toBe('—')
  })

  it('formats handicaps to one decimal, plus handicaps with a +', () => {
    expect(formatHandicap(12)).toBe('12.0')
    expect(formatHandicap(0)).toBe('0.0')
    expect(formatHandicap(-2.1)).toBe('+2.1')
    expect(formatHandicap(null)).toBe('—')
  })

  it('formats birth dates without a time-zone shift', () => {
    expect(formatBirthDate('1990-01-01', 36)).toBe('Jan 1, 1990 (36)')
    expect(formatBirthDate('1990-12-31', null)).toBe('Dec 31, 1990')
    expect(formatBirthDate(null, 40)).toBe('Age 40')
    expect(formatBirthDate(null, null)).toBe('—')
  })

  it('starts handicap ascending and age descending', () => {
    const current = { key: 'name', dir: 'asc' } as const
    expect(nextSort(current, 'handicap')).toEqual({ key: 'handicap', dir: 'asc' })
    expect(nextSort(current, 'age')).toEqual({ key: 'age', dir: 'desc' })
  })
})
