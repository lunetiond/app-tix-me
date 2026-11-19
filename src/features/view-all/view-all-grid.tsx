import { memo, useEffect } from 'react'
import { useObjectUrl } from '../../hooks/use-object-url'
import {
    CATEGORY_LABELS,
    isEpisodeComplete,
    watchedCount,
    type Category,
    type WatchlistItem,
} from '../../types/watchlist'
import placeholder from '../../assets/poster-placeholder.svg'
import styles from './view-all-grid.module.css'

interface ViewAllGridProps {
    category: Category
    items: WatchlistItem[]
    onSelect: (item: WatchlistItem) => void
    onClose: () => void
}

const Tile = memo(function Tile({
    item,
    onSelect,
}: {
    item: WatchlistItem
    onSelect: (item: WatchlistItem) => void
}) {
    const coverUrl = useObjectUrl(item.cover_blob)
    const episodes = item.total_episodes > 0
    const complete = isEpisodeComplete(item)
    return (
        <button
            type="button"
            className={styles.tile}
            aria-label={
                episodes
                    ? `Jump to ${item.title}, ${watchedCount(item)} of ${item.total_episodes} episodes watched`
                    : `Jump to ${item.title}`
            }
            onClick={() => onSelect(item)}
        >
            <span className={styles.thumb}>
                <img src={coverUrl ?? placeholder} alt="" loading="lazy" draggable={false} />
                {episodes && (
                    <span
                        className={
                            complete
                                ? `${styles.tileBadge} ${styles.tileDone}`
                                : styles.tileBadge
                        }
                    >
                        {complete ? '✓' : `${watchedCount(item)}/${item.total_episodes}`}
                    </span>
                )}
            </span>
            <span className={styles.tileTitle}>{item.title}</span>
        </button>
    )
})

export function ViewAllGrid({ category, items, onSelect, onClose }: ViewAllGridProps) {
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onClose()
        }
        document.addEventListener('keydown', onKeyDown)
        return () => document.removeEventListener('keydown', onKeyDown)
    }, [onClose])

    return (
        <div
            className={styles.root}
            role="dialog"
            aria-modal="true"
            aria-label={`View all ${CATEGORY_LABELS[category]}`}
        >
            <header className={styles.header}>
                <div className={styles.heading}>
                    <h1 className={styles.title}>View all</h1>
                    <p className={styles.subtitle}>
                        {CATEGORY_LABELS[category]} · {items.length}{' '}
                        {items.length === 1 ? 'title' : 'titles'}
                    </p>
                </div>
                <button
                    type="button"
                    className={styles.closeButton}
                    aria-label="Close view all"
                    onClick={onClose}
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                            d="M6 6l12 12M18 6L6 18"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                        />
                    </svg>
                </button>
            </header>

            {items.length === 0 ? (
                <p className={styles.empty}>Nothing to show yet.</p>
            ) : (
                <>
                    <p className={styles.hint}>
                        Tap a cover to jump to it in the normal view.
                    </p>
                    <div className={styles.grid}>
                        {items.map((item) => (
                            <Tile key={item.id} item={item} onSelect={onSelect} />
                        ))}
                    </div>
                </>
            )}
        </div>
    )
}
