import { useEffect, useRef } from 'react'
import { usePresence } from '../../hooks/use-presence'
import styles from './action-menu.module.css'

interface ActionMenuProps {
    open: boolean
    onClose: () => void
    onEditItem?: () => void
    onSelectItems?: () => void
    onViewAll?: () => void
    onCreateFolder?: () => void
    hideCreateFolder?: boolean
}

export function ActionMenu({
    open,
    onClose,
    onEditItem,
    onSelectItems,
    onViewAll,
    onCreateFolder,
    hideCreateFolder = false,
}: ActionMenuProps) {
    const menuRef = useRef<HTMLDivElement>(null)
    const { mounted, phase } = usePresence(open, 140)

    useEffect(() => {
        if (!open) return
        const trigger = document.activeElement as HTMLElement | null
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onClose()
        }
        const onPointerDown = (event: PointerEvent) => {
            const target = event.target as Element | null
            if (target?.closest?.('[data-action-menu-trigger]')) return
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                onClose()
            }
        }
        document.addEventListener('keydown', onKeyDown)
        document.addEventListener('pointerdown', onPointerDown)
        return () => {
            document.removeEventListener('keydown', onKeyDown)
            document.removeEventListener('pointerdown', onPointerDown)
            trigger?.focus()
        }
    }, [open, onClose])

    if (!mounted) return null

    return (
        <div ref={menuRef} className={styles.menu} data-phase={phase} role="menu" aria-label="Actions">
            <button
                type="button"
                role="menuitem"
                className={styles.item}
                disabled={!onEditItem}
                onClick={() => {
                    onEditItem?.()
                    onClose()
                }}
            >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                        d="M4 20h4L19.5 8.5a2.1 2.1 0 00-3-3L5 17v3z"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                    <path d="M14.5 7.5l2 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
                <span>Edit item</span>
            </button>

            <button
                type="button"
                role="menuitem"
                className={styles.item}
                disabled={!onSelectItems}
                onClick={() => {
                    onSelectItems?.()
                    onClose()
                }}
            >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect x="4" y="4" width="16" height="16" rx="3" stroke="currentColor" strokeWidth="1.8" />
                    <path d="M8.5 12.2l2.4 2.4 4.6-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>Select items</span>
            </button>

            <button
                type="button"
                role="menuitem"
                className={styles.item}
                disabled={!onViewAll}
                onClick={() => {
                    onViewAll?.()
                    onClose()
                }}
            >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" stroke="currentColor" strokeWidth="1.8" />
                    <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" stroke="currentColor" strokeWidth="1.8" />
                    <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" stroke="currentColor" strokeWidth="1.8" />
                    <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" stroke="currentColor" strokeWidth="1.8" />
                </svg>
                <span>View all</span>
            </button>

            {!hideCreateFolder && (
                <button
                    type="button"
                    role="menuitem"
                    className={styles.item}
                    disabled={!onCreateFolder}
                    onClick={() => {
                        onCreateFolder?.()
                        onClose()
                    }}
                >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                            d="M3.5 7.5A2.5 2.5 0 016 5h3.2l2 2.4H18a2.5 2.5 0 012.5 2.5v7.6A2.5 2.5 0 0118 20H6a2.5 2.5 0 01-2.5-2.5z"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinejoin="round"
                        />
                        <path d="M12 12.2v4.2M9.9 14.3h4.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                    </svg>
                    <span>Create folder</span>
                </button>
            )}
        </div>
    )
}
