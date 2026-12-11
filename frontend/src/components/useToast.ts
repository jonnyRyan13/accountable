// Showing a short message from anywhere in the app. `ToastProvider` supplies it.

import { createContext, useContext } from 'react'

export type ToastInput = {
  message: string
  /** An action button, such as Undo. */
  actionLabel?: string
  onAction?: () => void
  /** How long it stays, in milliseconds. */
  duration?: number
  tone?: 'plain' | 'error'
}

export const ToastContext = createContext<(toast: ToastInput) => void>(() => {})

export function useToast() {
  return useContext(ToastContext)
}
