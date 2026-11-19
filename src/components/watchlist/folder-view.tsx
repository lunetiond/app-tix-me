import type { ReactNode } from 'react'
import { EmptyState } from '../watchlist/empty-state'
import { Fab } from '../watchlist/fab'
import type { WatchlistFolder } from '../../types/watchlist'
import styles from './folder-view.module.css'

interface FolderViewProps {
    folder: WatchlistFolder
    itemCount: number
    loading?: boolean
    menuOpen?: boolean
    onOpenMenu?: () => void
    showFab?: boolean
    toolbar?: ReactNode
    onBack: () => void
    onAddItem: () => void
    children: ReactNode
}

export function FolderView({
    folder,
    itemCount,
    loading = false,
    menuOpen = false,
    onOpenMenu,
    showFab = true,
    toolbar,
    onBack,
    onAddItem,
    children,
}: FolderViewProps) {
    return (
        <div className={styles.root}>
            <header className={styles.header}>
                {toolbar ? (
                    <div className={styles.toolbarSlot}>{toolbar}</div>
                ) : (
                    <>
                        <button
                            type="button"
                            className={styles.iconButton}
                            aria-label="Back to category"
                            onClick={onBack}
                        >
                            <svg
                                width="22"
                                height="22"
                                viewBox="0 0 24 24"
                                fill="none"
                                aria-hidden="true"
                            >
                                <path
                                    d="M14.5 5L8 12l6.5 7"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                />
                            </svg>
                        </button>
                        <div className={styles.heading}>
                            <h1 className={styles.title}>{folder.name}</h1>
                            <p className={styles.subtitle}>
                                {itemCount} {itemCount === 1 ? 'item' : 'items'}
                            </p>
                        </div>
                        {onOpenMenu && (
                            <button
                                type="button"
                                className={styles.iconButton}
                                data-action-menu-trigger=""
                                aria-label="Open actions menu"
                                aria-expanded={menuOpen}
                                aria-haspopup="menu"
                                onClick={onOpenMenu}
                            >
                                <svg
                                    width="22"
                                    height="22"
                                    viewBox="0 0 24 24"
                                    fill="currentColor"
                                    aria-hidden="true"
                                >
                                    <circle cx="12" cy="5" r="1.8" />
                                    <circle cx="12" cy="12" r="1.8" />
                                    <circle cx="12" cy="19" r="1.8" />
                                </svg>
                            </button>
                        )}
                    </>
                )}
            </header>

            <main className={styles.content}>
                {!loading && itemCount === 0 ? (
                    <EmptyState message="This folder is empty. Tap + to add a title here." />
                ) : (
                    children
                )}
            </main>

            {showFab && <Fab onClick={onAddItem} />}
        </div>
    )
}
