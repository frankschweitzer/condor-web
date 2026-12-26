import type { Club, Me } from '@/api/session'

const now = '2026-12-01T12:00:00.000Z'

export function clubRow(overrides: Partial<Club> = {}): Club {
  return {
    id: '7d0c1c7e-1d1a-4d59-9d4e-0f7c2b1a0001',
    userId: '7d0c1c7e-1d1a-4d59-9d4e-0f7c2b1a0002',
    name: 'Pine Valley Golf Club',
    address: '1 Main St',
    zipcode: '08021',
    timezone: 'America/New_York',
    logoUrl: null,
    caddieResponseWindowMinutes: 60,
    defaultRoundMinutes: 240,
    maxLoopsPerCaddiePerDay: null,
    firstTeeMinutes: 480,
    lastTeeMinutes: 960,
    teeIntervalMinutes: 10,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  }
}

export function meResponse(
  email: string,
  profiles: Partial<Pick<Me, 'club' | 'golfer' | 'caddie' | 'roles'>> = {},
): Me {
  return {
    user: {
      id: '7d0c1c7e-1d1a-4d59-9d4e-0f7c2b1a0002',
      email,
      phone: null,
      createdAt: now,
      updatedAt: now,
    },
    roles: [],
    golfer: null,
    caddie: null,
    club: null,
    ...profiles,
  }
}
