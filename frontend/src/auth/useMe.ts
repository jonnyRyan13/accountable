// The signed-in person, from `GET /api/me`.

import { useQuery } from '@tanstack/react-query'
import { api } from '../api/client'

/** The answer of `GET /api/me`. `name` is null when Supabase holds no name for the person (WHO-4). */
export type Me = { name: string | null; email: string }

export function useMe() {
  return useQuery({ queryKey: ['me'], queryFn: () => api.get<Me>('/me') })
}
