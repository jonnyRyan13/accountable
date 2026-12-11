// TanStack Query hooks for each kind of record. Records are linked (an organization's counts
// change when a deal does), so every change refetches whatever is on screen.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './client'
import type {
  Activity,
  Contact,
  ContactDetail,
  Deal,
  DealDetail,
  DeletePreview,
  MoveResult,
  Organization,
  DashboardData,
  OrganizationDetail,
  PipelineData,
  RecordKind,
  Undo,
} from './types'

// ---- Reading -------------------------------------------------------------------------------

export function useOrganizations() {
  return useQuery({ queryKey: ['organizations'], queryFn: () => api.get<Organization[]>('/organizations') })
}

export function useOrganization(id: number) {
  return useQuery({
    queryKey: ['organizations', id],
    queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`),
  })
}

export function useContacts() {
  return useQuery({ queryKey: ['contacts'], queryFn: () => api.get<Contact[]>('/contacts') })
}

export function useContact(id: number) {
  return useQuery({ queryKey: ['contacts', id], queryFn: () => api.get<ContactDetail>(`/contacts/${id}`) })
}

export function useDeals() {
  return useQuery({ queryKey: ['deals'], queryFn: () => api.get<Deal[]>('/deals') })
}

export function useDeal(id: number) {
  return useQuery({ queryKey: ['deals', id], queryFn: () => api.get<DealDetail>(`/deals/${id}`) })
}

export function usePipeline() {
  return useQuery({ queryKey: ['pipeline'], queryFn: () => api.get<PipelineData>('/pipeline') })
}

/** DASH-7: worked out again every time the dashboard opens, and after any change (every change refetches). */
export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get<DashboardData>('/dashboard'),
    refetchOnMount: 'always',
  })
}

export function useDeletePreview(kind: RecordKind, id: number, enabled: boolean) {
  return useQuery({
    queryKey: [kind, id, 'delete-preview'],
    queryFn: () => api.get<DeletePreview>(`/${kind}/${id}/delete-preview`),
    enabled,
    gcTime: 0,
  })
}

// ---- Changing ------------------------------------------------------------------------------

/** A mutation that refetches everything on screen when it succeeds. */
function useChange<TInput, TResult>(change: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: change,
    onSuccess: () => queryClient.invalidateQueries(),
  })
}

export type SaveInput = { id?: number; values: Record<string, unknown> }

/** Add a record (no id) or edit one (with its id). */
export function useSaveRecord<T>(kind: RecordKind | 'activities') {
  return useChange(({ id, values }: SaveInput) =>
    id === undefined ? api.post<T>(`/${kind}`, values) : api.patch<T>(`/${kind}/${id}`, values),
  )
}

export function useDeleteRecord(kind: RecordKind | 'activities') {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.delete(`/${kind}/${id}`),
    // Refetch everything on screen except the deleted record itself, which is no longer there to fetch.
    onSuccess: (_result, id) =>
      queryClient.invalidateQueries({
        predicate: (query) => !(query.queryKey[0] === kind && query.queryKey[1] === id),
      }),
  })
}

export function useSetDone() {
  return useChange(({ id, done }: { id: number; done: boolean }) => api.patch<Activity>(`/activities/${id}`, { done }))
}

export function moveDeal(id: number, stage: string, index: number) {
  return api.post<MoveResult>(`/deals/${id}/move`, { stage, index })
}

export function undoMove(id: number, undo: Undo) {
  return api.post<Deal>(`/deals/${id}/undo-move`, undo)
}
