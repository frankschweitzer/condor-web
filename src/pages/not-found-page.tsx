import { Link } from '@tanstack/react-router'
import { EmptyState } from '@/components/states'

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl px-6 py-16">
      <EmptyState
        title="Page not found"
        description="That page doesn't exist."
        action={
          <Link to="/" className="text-sm text-brand underline underline-offset-4">
            Go to Roster
          </Link>
        }
      />
    </div>
  )
}
