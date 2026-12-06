import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { type BookingStatus, STATUS_LABELS } from './bookings'

const STYLES: Record<BookingStatus, string> = {
  requested: 'border-gold/60 bg-gold/15 text-foreground',
  confirmed: 'bg-brand-2 text-brand-foreground',
  checked_in: 'bg-brand text-brand-foreground',
  completed: 'bg-secondary text-secondary-foreground',
  cancelled: 'border-border bg-transparent text-muted-foreground',
  declined: 'border-border bg-transparent text-muted-foreground',
  no_show: 'bg-destructive/10 text-destructive',
}

export function StatusBadge({ status }: { status: BookingStatus }) {
  return <Badge className={cn(STYLES[status])}>{STATUS_LABELS[status]}</Badge>
}
