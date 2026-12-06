import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { Membership } from './memberships'

/** Confirms revoking an active membership. Open while `membership` is set. */
export function RevokeDialog({
  membership,
  pending,
  error,
  onCancel,
  onConfirm,
}: {
  membership: Membership | null
  pending: boolean
  error: Error | null
  onCancel: () => void
  onConfirm: (membership: Membership) => void
}) {
  return (
    <Dialog
      open={membership !== null}
      onOpenChange={(open) => {
        if (!open && !pending) onCancel()
      }}
    >
      <DialogContent className="rounded-[20px]">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl font-medium">
            Revoke {membership?.golfer.name}?
          </DialogTitle>
          <DialogDescription>
            They won't be able to search for caddies or book at your club any more.
          </DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm">
            {error.message}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={onCancel}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={pending || membership === null}
            onClick={() => {
              if (membership) onConfirm(membership)
            }}
          >
            {pending ? 'Revoking…' : 'Revoke'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
