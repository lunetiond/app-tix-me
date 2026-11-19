import { useEffect, useRef, useState } from 'react'
import { useObjectUrl } from '../../hooks/use-object-url'
import { usePresence } from '../../hooks/use-presence'
import { formatRating, type WatchlistItem } from '../../types/watchlist'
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
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onClose()
        }
        document.addEventListener('keydown', onKeyDown)
        document.body.classList.add('scroll-locked')
        closeRef.current?.focus()
        return () => {
            document.removeEventListener('keydown', onKeyDown)
            document.body.classList.remove('scroll-locked')
            trigger?.focus()
        }
    }, [itemId, onClose])

    if (!mounted || !displayItem) return null

    return (
        <div className={styles.root} data-phase={phase}>
            <div
                className={styles.overlay}
                data-testid="preview-overlay"
                onClick={onClose}
                aria-hidden="true"
            />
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
                </div>
            </div>
        </div>
    )
}
