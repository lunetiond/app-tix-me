import { useEffect, useState } from 'react'
import { usePresence } from '../../hooks/use-presence'
import styles from './toast.module.css'

export type ToastKind = 'success' | 'error' | 'info'

export interface ToastData {
    id: number
    kind: ToastKind
    message: string
}

interface ToastProps {
    toast: ToastData | null
    onDismiss: () => void
}

const TOAST_DURATION = 3200

export function Toast({ toast, onDismiss }: ToastProps) {
    const { mounted, phase } = usePresence(Boolean(toast), 180)
    const [shown, setShown] = useState<ToastData | null>(toast)

    useEffect(() => {
        if (toast) setShown(toast)
    }, [toast])

    useEffect(() => {
        if (!toast) return
        const timer = window.setTimeout(onDismiss, TOAST_DURATION)
        return () => window.clearTimeout(timer)
    }, [toast, onDismiss])

    if (!mounted || !shown) return null

    return (
        <div className={styles.wrap} data-phase={phase} role="status" aria-live="polite">
            <div
                key={shown.id}
                className={`${styles.toast} ${styles[shown.kind]}`}
                onClick={onDismiss}
            >
                {shown.message}
            </div>
        </div>
    )
}