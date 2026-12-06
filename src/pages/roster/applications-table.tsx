import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/states'
import type { Affiliation } from './affiliations'
import { CaddieName } from './caddie-name'
import { formatRating, formatYears, nextSort, sortAffiliations, type Sort } from './sort'
import { SortableHead, Table, TableCell, TableHead, TableRow } from './ui'

const appliedFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' })

/** Pending applications, oldest first. */
export function ApplicationsTable({
  rows,
  busyId,
  onApprove,
  onDecline,
}: {
  rows: Affiliation[]
  busyId?: string
  onApprove: (affiliation: Affiliation) => void
  onDecline: (affiliation: Affiliation) => void
}) {
  const [sort, setSort] = useState<Sort>({ key: 'applied', dir: 'asc' })

  if (rows.length === 0) {
    return (
      <EmptyState
        title="No pending applications"
        description="When a caddie applies to join your club, they'll show up here for you to approve or decline."
      />
    )
  }

  const onSort = (key: Sort['key']) => {
    setSort((s) => nextSort(s, key))
  }
  const head = { sort, onSort }

  return (
    <Table>
      <thead>
        <tr>
          <SortableHead label="Name" sortKey="name" {...head} />
          <SortableHead label="Rating" sortKey="rating" {...head} />
          <SortableHead label="Experience" sortKey="experience" {...head} />
          <SortableHead label="Applied" sortKey="applied" {...head} />
          <TableHead>
            <span className="sr-only">Actions</span>
          </TableHead>
        </tr>
      </thead>
      <tbody>
        {sortAffiliations(rows, sort).map((a) => {
          const busy = busyId === a.id
          return (
            <TableRow key={a.id}>
              <TableCell>
                <CaddieName affiliation={a} />
              </TableCell>
              <TableCell>{formatRating(a)}</TableCell>
              <TableCell>{formatYears(a.caddie.yearsExperience)}</TableCell>
              <TableCell>{appliedFormat.format(new Date(a.createdAt))}</TableCell>
              <TableCell className="text-right">
                <div className="inline-flex gap-2">
                  <Button
                    size="sm"
                    disabled={busy}
                    aria-label={`Approve ${a.caddie.name}`}
                    onClick={() => {
                      onApprove(a)
                    }}
                  >
                    Approve
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    aria-label={`Decline ${a.caddie.name}`}
                    onClick={() => {
                      onDecline(a)
                    }}
                  >
                    Decline
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          )
        })}
      </tbody>
    </Table>
  )
}
