import { QueryClient } from '@tanstack/react-query'
import { retryDelayMs, shouldRetryQuery } from './api/retryPolicy'

/**
 * Single app-wide React Query client (TASK-09).
 *
 * TASK-05 (catalog) and TASK-06 (cart) each built their own local
 * `QueryClient` singleton (`catalogQueryClient` in
 * `src/features/catalog/lib/queryClient.tsx`, `cartQueryClient` in
 * `src/features/cart/lib/queryClient.tsx`) as a stand-in because no
 * app-wide provider existed yet. Both of those files/providers have been
 * removed in favor of this single instance, mounted once in `App.tsx` above
 * `RootTabNavigator`, so every feature's `useQuery`/`useMutation` calls share
 * one cache — critical for `useCart()` being callable from the catalog
 * (add-to-cart) and checkout screens without "No QueryClient set" crashes or
 * a split cache.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Cold-start aware: see retryPolicy.ts. Network/503 keep retrying with backoff while
      // the screen shows its skeleton; 4xx never retries.
      retry: shouldRetryQuery,
      retryDelay: retryDelayMs,
      staleTime: 30_000,
    },
  },
})
