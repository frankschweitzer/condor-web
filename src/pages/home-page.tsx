import { useQuery } from '@tanstack/react-query'
import { api } from '@/api'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

/** Placeholder until WEB-1 adds the shell and sign-in. Shows the API health through /api. */
export function HomePage() {
  const health = useQuery({
    queryKey: ['healthz'],
    queryFn: async () => {
      const { data, response } = await api.GET('/healthz')
      if (!response.ok || !data) throw new Error(`GET /api/healthz -> ${response.status}`)
      return data
    },
  })

  return (
    <main className="mx-auto flex min-h-svh max-w-xl items-center p-6">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Condor Admin</CardTitle>
          <CardDescription>Caddie program tools for clubs. Sign-in comes next.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm" data-testid="api-health">
            API: {health.isPending && <span className="text-muted-foreground">checking…</span>}
            {health.isError && (
              <span className="text-destructive">down ({health.error.message})</span>
            )}
            {health.isSuccess && (
              <span>
                {health.data.status} (up {health.data.uptimeSeconds}s)
              </span>
            )}
          </p>
        </CardContent>
      </Card>
    </main>
  )
}
