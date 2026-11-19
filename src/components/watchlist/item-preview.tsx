import { useEffect, useRef, useState } from 'react'
import { useObjectUrl } from '../../hooks/use-object-url'
import { usePresence } from '../../hooks/use-presence'
import {
    formatRating,
    isEpisodeComplete,
    watchedCount,
    type WatchlistItem,
} from '../../types/watchlist'
import placeholder from '../../assets/poster-placeholder.svg'
import styles from './item-preview.module.css'

interface ItemPreviewProps {
    item: WatchlistItem | null
    onClose: () => void
}

export function ItemPreview({ item, onClose }: ItemPreviewProps) {
    const closeRef = useRef<HTMLButtonElement>(null)
    const { mounted, phase } = usePresence(Boolean(item))
    const [lastItem, setLastItem] = useState<WatchlistItem | null>(item)

    useEffect(() => {
        if (item) setLastItem(item)
    }, [item])

    useEffect(() => {
        if (!mounted && !item) setLastItem(null)
    }, [mounted, item])

    const displayItem = item ?? lastItem
    const coverUrl = useObjectUrl(displayItem?.cover_blob)
    const itemId = item?.id ?? null

    useEffect(() => {
        if (!itemId) return
        const trigger = document.activeElement as HTMLElement | null
        document.body.classList.add('scroll-locked')
        closeRef.current?.focus()
        return () => {
            document.body.classList.remove('scroll-locked')
            trigger?.focus()
        }
    }, [itemId])

    if (!mounted || !displayItem) return null

    const episodes = displayItem.total_episodes > 0
    const watched = watchedCount(displayItem)
    const complete = isEpisodeComplete(displayItem)
    const progress = episodes ? watched / displayItem.total_episodes : 0

    return (
        <div className={styles.root} data-phase={phase}>
            <div className={styles.overlay} data-testid="preview-overlay" aria-hidden="true" />
            <div
                className={styles.dialog}
                role="dialog"
                aria-modal="true"
                aria-label={`${displayItem.title} preview`}
            >
                <button
                    ref={closeRef}
                    type="button"
                    className={styles.closeButton}
                    aria-label="Close preview"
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
                <div className={styles.coverWrap}>
                    <img
                        className={styles.cover}
                        src={coverUrl ?? placeholder}
                        alt={displayItem.cover_blob ? `Cover of ${displayItem.title}` : ''}
                    />
                </div>
                <div className={styles.details}>
                    <h2 className={styles.title}>{displayItem.title}</h2>
                    <p className={styles.rating}>
                        <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                            aria-hidden="true"
                        >
                            <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
                        </svg>
                        <span aria-label={`Rated ${formatRating(displayItem.rating)} out of 10`}>
                            {formatRating(displayItem.rating)}
                        </span>
                    </p>

                    {episodes && (
                        <div className={styles.episodeSection}>
                            <div className={styles.episodeHeader}>
                                <span className={styles.episodeLabel}>Episodes</span>
                                <span
                                    className={
                                        complete
                                            ? `${styles.episodeStatus} ${styles.episodeDone}`
                                            : styles.episodeStatus
                                    }
                                >
                                    {complete && (
                                        <svg
                                            width="14"
                                            height="14"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            aria-hidden="true"
                                        >
                                            <path
                                                d="M5 12.5l4.5 4.5L19 7.5"
                                                stroke="currentColor"
                                                strokeWidth="3"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            />
                                        </svg>
                                    )}
                                    {watched} / {displayItem.total_episodes} watched
                                </span>
                            </div>
                            <div
                                className={styles.progress}
                                role="progressbar"
                                aria-valuemin={0}
                                aria-valuemax={displayItem.total_episodes}
                                aria-valuenow={watched}
                                aria-label={`${watched} of ${displayItem.total_episodes} episodes watched`}
                            >
                                <span
                                    className={
                                        complete
                                            ? `${styles.progressFill} ${styles.progressComplete}`
                                            : styles.progressFill
                                    }
                                    style={{ width: `${Math.round(progress * 100)}%` }}
                                />
                            </div>
                            <p className={styles.episodeHint}>
                                {complete
                                    ? 'Every episode has been watched.'
                                    : `${displayItem.total_episodes - watched} ${displayItem.total_episodes - watched === 1
                                        ? 'episode'
                                        : 'episodes'
                                    } left to watch. Tap the episode badge on the poster to update.`}
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
