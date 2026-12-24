import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/states'
import { cn } from '@/lib/utils'
import type { Affiliation } from './affiliations'
import { CaddieName } from './caddie-name'
import {
  formatAge,
  formatHandicap,
  formatRate,
  formatRating,
  formatYears,
  nextSort,
  sortAffiliations,
  type Sort,
} from './sort'
import { ConfirmDialog, SortableHead, Table, TableCell, TableHead, TableRow } from './ui'

/** Approved caddies. */
export function RosterTable({
  rows,
  busyId,
  onRemove,
  onSelect,
}: {
  rows: Affiliation[]
  /** The row whose update is in flight. */
  busyId?: string
  onRemove: (affiliation: Affiliation) => void
  /** Opens a caddie's profile. Unset until WEB-3 adds the profile panel. */
  onSelect?: (affiliation: Affiliation) => void
}) {
  const [sort, setSort] = useState<Sort>({ key: 'name', dir: 'asc' })
  const [removing, setRemoving] = useState<Affiliation | null>(null)

  if (rows.length === 0) {
    return (
      <EmptyState
        title="No caddies on your roster yet"
        description="Caddies who apply to your club appear under Applications. Approve them to add them here."
      />
    )
  }

  const onSort = (key: Sort['key']) => {
    setSort((s) => nextSort(s, key))
  }
  const head = { sort, onSort }

  return (
    <>
      <Table>
        <thead>
          <tr>
            <SortableHead label="Name" sortKey="name" {...head} />
            <SortableHead label="Rating" sortKey="rating" {...head} />
            <SortableHead label="Rounds" sortKey="rounds" {...head} />
            <SortableHead label="Rate" sortKey="rate" {...head} />
            <SortableHead label="Experience" sortKey="experience" {...head} />
            <SortableHead label="Age" sortKey="age" {...head} />
            <SortableHead label="Handicap" sortKey="handicap" {...head} />
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </tr>
        </thead>
        <tbody>
          {sortAffiliations(rows, sort).map((a) => (
            <TableRow
              key={a.id}
              className={cn(onSelect && 'cursor-pointer')}
              onClick={
                onSelect
                  ? () => {
                      onSelect(a)
                    }
                  : undefined
              }
            >
              <TableCell>
                <CaddieName affiliation={a} />
              </TableCell>
              <TableCell>{formatRating(a)}</TableCell>
              <TableCell>{a.loopsCompleted}</TableCell>
              <TableCell>{formatRate(a.suggestedRateCents)}</TableCell>
              <TableCell>{formatYears(a.caddie.yearsExperience)}</TableCell>
              <TableCell>{formatAge(a.caddie.age)}</TableCell>
              <TableCell>{formatHandicap(a.caddie.handicap)}</TableCell>
              <TableCell className="text-right">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busyId === a.id}
                  aria-label={`Remove ${a.caddie.name}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    setRemoving(a)
                  }}
                >
                  {busyId === a.id ? 'Removing…' : 'Remove'}
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </tbody>
      </Table>
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null)
        }}
        title={`Remove ${removing?.caddie.name ?? 'caddie'}?`}
        description="They will be taken off your roster and your members won't be able to book them here. They can apply again later."
        confirmLabel="Remove"
        onConfirm={() => {
          if (removing) onRemove(removing)
        }}
      />
    </>
  )
}
