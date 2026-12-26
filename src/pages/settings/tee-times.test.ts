import { describe, expect, it } from 'vitest'
import {
  describeTeeTimes,
  describeTimeZone,
  formatMinutes,
  minutesToInput,
  teeTimesSchema,
} from './tee-times'

const t = (firstTeeMinutes: number, lastTeeMinutes: number, teeIntervalMinutes: number) => ({
  firstTeeMinutes,
  lastTeeMinutes,
  teeIntervalMinutes,
})

function errorsOf(value: { firstTee: string; lastTee: string; interval: string }) {
  const result = teeTimesSchema.safeParse(value)
  return result.success ? [] : result.error.issues.map((i) => i.path.join('.'))
}

describe('formatting', () => {
  it.each([
    [0, '00:00', '12:00 AM'],
    [490, '08:10', '8:10 AM'],
    [720, '12:00', '12:00 PM'],
    [1439, '23:59', '11:59 PM'],
  ])('%i minutes', (minutes, input, label) => {
    expect(minutesToInput(minutes)).toBe(input)
    expect(formatMinutes(minutes)).toBe(label)
  })

  it('names the timezone', () => {
    expect(describeTimeZone('America/New_York')).toBe('Eastern Time (America/New_York)')
  })
})

describe('describeTeeTimes', () => {
  it('counts both ends when the last tee is on the interval', () => {
    expect(describeTeeTimes(t(480, 960, 10))).toBe('49 tee times a day, 8:00 AM to 4:00 PM')
  })

  it('ends at the real final slot when the last tee is off the interval', () => {
    expect(describeTeeTimes(t(480, 960, 7))).toBe('69 tee times a day, 8:00 AM to 3:56 PM')
  })

  it('describes a single slot', () => {
    expect(describeTeeTimes(t(480, 480, 10))).toBe('1 tee time a day, at 8:00 AM')
    expect(describeTeeTimes(t(480, 485, 10))).toBe('1 tee time a day, at 8:00 AM')
  })
})

describe('teeTimesSchema', () => {
  it('converts the form to minutes', () => {
    expect(teeTimesSchema.parse({ firstTee: '07:30', lastTee: '23:59', interval: ' 12 ' })).toEqual(
      t(450, 1439, 12),
    )
  })

  it('allows the last tee to equal the first, but not come before it', () => {
    expect(errorsOf({ firstTee: '08:00', lastTee: '08:00', interval: '10' })).toEqual([])
    expect(errorsOf({ firstTee: '08:00', lastTee: '07:59', interval: '10' })).toEqual(['lastTee'])
  })

  it.each(['1', '60'])('accepts an interval of %s', (interval) => {
    expect(errorsOf({ firstTee: '08:00', lastTee: '16:00', interval })).toEqual([])
  })

  it.each(['', '0', '61', '-5', '7.5', '1e1', 'ten'])('rejects an interval of "%s"', (interval) => {
    expect(errorsOf({ firstTee: '08:00', lastTee: '16:00', interval })).toEqual(['interval'])
  })

  it('requires both times, and reports every problem at once', () => {
    expect(errorsOf({ firstTee: '', lastTee: '', interval: '10' })).toEqual(['firstTee', 'lastTee'])
    expect(errorsOf({ firstTee: '08:00', lastTee: '07:00', interval: '0' })).toEqual([
      'interval',
      'lastTee',
    ])
  })
})
