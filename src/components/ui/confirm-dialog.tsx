import { useEffect, useRef } from 'react'
import { usePresence } from '../../hooks/use-presence'
import styles from './confirm-dialog.module.css'

interface ConfirmDialogProps {
    open: boolean
    title: string
    message: string
    confirmLabel: string
    cancelLabel?: string
    danger?: boolean
    onConfirm: () => void
    onCancel: () => void
}

export function ConfirmDialog({
    open,
    title,
    message,
    confirmLabel,
    cancelLabel = 'Cancel',
    danger = false,
    onConfirm,
    onCancel,
}: ConfirmDialogProps) {
    const cancelRef = useRef<HTMLButtonElement>(null)
    const { mounted, phase } = usePresence(open, 140)

    useEffect(() => {
        if (!open) return
        const trigger = document.activeElement as HTMLElement | null
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onCancel()
        }
        document.addEventListener('keydown', onKeyDown)
        cancelRef.current?.focus()
        return () => {
            document.removeEventListener('keydown', onKeyDown)
            trigger?.focus()
        }
    }, [open, onCancel])

    if (!mounted) return null

    return (
        <div className={styles.root} data-phase={phase}>
            <div className={styles.overlay} onClick={onCancel} aria-hidden="true" />
            <div
                className={styles.dialog}
                role="alertdialog"
                aria-modal="true"
                aria-label={title}
                aria-describedby="confirm-dialog-message"
            >
                <h2 className={styles.title}>{title}</h2>
                <p id="confirm-dialog-message" className={styles.message}>
                    {message}
                </p>
                <div className={styles.actions}>
                    <button
                        ref={cancelRef}
                        type="button"
                        className={styles.cancelButton}
                        onClick={onCancel}
                    >
                        {cancelLabel}
                    </button>
                    <button
                        type="button"
                        className={danger ? `${styles.confirmButton} ${styles.danger}` : styles.confirmButton}
                        onClick={onConfirm}
                    >
                        {confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    )
}