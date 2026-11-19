import { useEffect, useRef, type ReactNode } from 'react'
import { usePresence } from '../../hooks/use-presence'
import styles from './bottom-sheet.module.css'

interface BottomSheetProps {
    open: boolean
    title: string
    onClose: () => void
    children: ReactNode
}

export function BottomSheet({ open, title, onClose, children }: BottomSheetProps) {
    const sheetRef = useRef<HTMLDivElement>(null)
    const triggerRef = useRef<HTMLElement | null>(null)
    const { mounted, phase } = usePresence(open)

    useEffect(() => {
        if (!open) return
        triggerRef.current = document.activeElement as HTMLElement | null
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onClose()
        }
        document.addEventListener('keydown', onKeyDown)
        return () => document.removeEventListener('keydown', onKeyDown)
    }, [open, onClose])

    useEffect(() => {
        if (!mounted) return
        const trigger = triggerRef.current
        document.body.classList.add('scroll-locked')
        sheetRef.current?.focus({ preventScroll: true })
        return () => {
            document.body.classList.remove('scroll-locked')
            trigger?.focus({ preventScroll: true })
            triggerRef.current = null
        }
    }, [mounted])

    if (!mounted) return null

    return (
        <div className={styles.root}>
            <div
                className={styles.overlay}
                data-phase={phase}
                onClick={onClose}
                aria-hidden="true"
            />
            <div
                ref={sheetRef}
                className={styles.sheet}
                data-phase={phase}
                role="dialog"
                aria-modal="true"
                aria-label={title}
                tabIndex={-1}
            >
                <div className={styles.header}>
                    <h2 className={styles.title}>{title}</h2>
                    <button
                        type="button"
                        className={styles.closeButton}
                        aria-label="Close"
                        onClick={onClose}
                    >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                        </svg>
                    </button>
                </div>
                <div className={styles.body}>{children}</div>
            </div>
        </div>
    )
}