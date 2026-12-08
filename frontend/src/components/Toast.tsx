// Short messages at the bottom of the screen, on Radix Toast. One may carry an action, such as Undo.

import * as RadixToast from '@radix-ui/react-toast'
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'

export type ToastInput = {
  message: string
  /** An action button, such as Undo. */
  actionLabel?: string
  onAction?: () => void
  /** How long it stays, in milliseconds. */
  duration?: number
  tone?: 'plain' | 'error'
}

type ToastItem = ToastInput & { id: number; open: boolean }

const ToastContext = createContext<(toast: ToastInput) => void>(() => {})

export function useToast() {
  return useContext(ToastContext)
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const nextId = useRef(1)

  const show = useCallback((toast: ToastInput) => {
    const id = nextId.current++
    // One message at a time: a new one replaces the last.
    setItems([{ ...toast, id, open: true }])
  }, [])

  const close = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id))
  }, [])

  const value = useMemo(() => show, [show])

  return (
    <ToastContext.Provider value={value}>
      <RadixToast.Provider swipeDirection="right" label="Message">
        {children}
        {items.map((item) => (
          <RadixToast.Root
            key={item.id}
            className={`toast${item.tone === 'error' ? ' error' : ''}`}
            duration={item.duration ?? 5000}
            open={item.open}
            onOpenChange={(open) => !open && close(item.id)}
          >
            <RadixToast.Description className="toast-message">{item.message}</RadixToast.Description>
            {item.actionLabel && (
              <RadixToast.Action asChild altText={item.actionLabel}>
                <button
                  type="button"
                  className="btn small"
                  onClick={() => {
                    item.onAction?.()
                    close(item.id)
                  }}
                >
                  {item.actionLabel}
                </button>
              </RadixToast.Action>
            )}
            <RadixToast.Close className="toast-close" aria-label="Dismiss">
              ×
            </RadixToast.Close>
          </RadixToast.Root>
        ))}
        <RadixToast.Viewport className="toast-viewport" />
      </RadixToast.Provider>
    </ToastContext.Provider>
  )
}
