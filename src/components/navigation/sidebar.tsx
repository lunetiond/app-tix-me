import { useEffect, useRef, type ReactNode } from 'react'
import { usePresence } from '../../hooks/use-presence'
import {
    CATEGORIES,
    CATEGORY_LABELS,
    type Category,
} from '../../types/watchlist'
import styles from './sidebar.module.css'

interface SidebarProps {
    open: boolean
    activeCategory: Category
    onSelect: (category: Category) => void
    onOpenSettings: () => void
    onClose: () => void
}

const CATEGORY_ICONS: Record<Category, ReactNode> = {
    movie: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="3" y="5" width="18" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
            <path d="M7 5v14M17 5v14M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4" stroke="currentColor" strokeWidth="1.8" />
        </svg>
    ),
    series: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="3" y="7" width="18" height="12" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
            <path d="M8.5 3.5L12 7l3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    ),
    anime: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
                d="M12 3l2.1 5.4L20 10l-5.9 1.6L12 17l-2.1-5.4L4 10l5.9-1.6z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
            />
            <path d="M18.5 16.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" fill="currentColor" />
        </svg>
    ),
}

export function Sidebar({
    open,
    activeCategory,
    onSelect,
    onOpenSettings,
    onClose,
}: SidebarProps) {
    const panelRef = useRef<HTMLDivElement>(null)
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
        panelRef.current?.focus({ preventScroll: true })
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
                ref={panelRef}
                className={styles.panel}
                data-phase={phase}
                role="dialog"
                aria-modal="true"
                aria-label="Categories"
                tabIndex={-1}
            >
                <div className={styles.panelHeader}>
                    <span className={styles.panelTitle}>Categories</span>
                    <button
                        type="button"
                        className={styles.closeButton}
                        aria-label="Close category menu"
                        onClick={onClose}
                    >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                        </svg>
                    </button>
                </div>
                <nav className={styles.list} aria-label="Category list">
                    {CATEGORIES.map((category) => {
                        const active = category === activeCategory
                        return (
                            <button
                                key={category}
                                type="button"
                                className={active ? `${styles.item} ${styles.active}` : styles.item}
                                aria-current={active ? 'page' : undefined}
                                onClick={() => onSelect(category)}
                            >
                                <span className={styles.itemIcon}>{CATEGORY_ICONS[category]}</span>
                                <span className={styles.itemLabel}>{CATEGORY_LABELS[category]}</span>
                                {active && <span className={styles.activeDot} aria-hidden="true" />}
                            </button>
                        )
                    })}
                </nav>
                <div className={styles.footer}>
                    <button
                        type="button"
                        className={styles.settingsButton}
                        aria-label="Open settings"
                        onClick={onOpenSettings}
                    >
                        <span className={styles.itemIcon}>
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
                                <path
                                    d="M19.4 13.9a7.6 7.6 0 000-3.8l1.4-1.1-1.8-3.1-1.7.7a7.7 7.7 0 00-3.3-1.9L13.7 3h-3.4l-.3 1.7a7.7 7.7 0 00-3.3 1.9l-1.7-.7L3.2 9l1.4 1.1a7.6 7.6 0 000 3.8L3.2 15l1.8 3.1 1.7-.7a7.7 7.7 0 003.3 1.9l.3 1.7h3.4l.3-1.7a7.7 7.7 0 003.3-1.9l1.7.7 1.8-3.1z"
                                    stroke="currentColor"
                                    strokeWidth="1.4"
                                    strokeLinejoin="round"
                                />
                            </svg>
                        </span>
                        <span className={styles.itemLabel}>Settings</span>
                    </button>
                </div>
            </div>
        </div>
    )
}