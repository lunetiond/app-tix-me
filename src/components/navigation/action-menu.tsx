import { useEffect, useRef } from 'react'
import { usePresence } from '../../hooks/use-presence'
import type { Theme } from '../../hooks/use-theme'
import styles from './action-menu.module.css'

interface ActionMenuProps {
    open: boolean
    theme: Theme
    onToggleTheme: () => void
    onClose: () => void
    onEditItem?: () => void
    onSelectItems?: () => void
    onExportBackup?: () => void
    onImportBackup?: () => void
}

export function ActionMenu({
    open,
    theme,
    onToggleTheme,
    onClose,
    onEditItem,
    onSelectItems,
    onExportBackup,
    onImportBackup,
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
                onClick={onToggleTheme}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
                {theme === 'dark' ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                            d="M20 13.5A8 8 0 0110.5 4 8 8 0 1020 13.5z"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinejoin="round"
                        />
                    </svg>
                ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.8" />
                        <path
                            d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                        />
                    </svg>
                )}
                <span>{theme === 'dark' ? 'Dark mode' : 'Light mode'}</span>
                <span
                    className={theme === 'dark' ? `${styles.switch} ${styles.switchOn}` : styles.switch}
                    aria-hidden="true"
                >
                    <span className={styles.switchKnob} />
                </span>
            </button>

            <button
                type="button"
                role="menuitem"
                className={styles.item}
                disabled={!onExportBackup}
                onClick={() => {
                    onExportBackup?.()
                    onClose()
                }}
            >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                        d="M12 4v10m0 0l-4-4m4 4l4-4M5 19h14"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
                <span>Export backup</span>
            </button>

            <button
                type="button"
                role="menuitem"
                className={styles.item}
                disabled={!onImportBackup}
                onClick={() => {
                    onImportBackup?.()
                    onClose()
                }}
            >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                        d="M12 14V4m0 0L8 8m4-4l4 4M5 19h14"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
                <span>Import backup</span>
            </button>
        </div>
    )
}