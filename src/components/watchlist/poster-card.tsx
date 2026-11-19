import { memo, useEffect, useRef, type CSSProperties } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useObjectUrl } from '../../hooks/use-object-url'
import { formatRating, type WatchlistItem } from '../../types/watchlist'
import placeholder from '../../assets/poster-placeholder.svg'
import styles from './poster-card.module.css'

interface CardVisualProps {
    item: WatchlistItem
    selectionMode: boolean
    selected: boolean
    lifted?: boolean
    floating?: boolean
}

export const PosterCardVisual = memo(function PosterCardVisual({
    item,
    selectionMode,
    selected,
    lifted = false,
    floating = false,
}: CardVisualProps) {
    const coverUrl = useObjectUrl(item.cover_blob)
    return (
        <div
            className={[
                styles.card,
                selected ? styles.selected : '',
                lifted ? styles.lifted : '',
                floating ? styles.floating : '',
            ].join(' ')}
        >
            <div className={styles.coverWrap}>
                <img
                    className={styles.cover}
                    src={coverUrl ?? placeholder}
                    alt={item.cover_blob ? `Cover of ${item.title}` : ''}
                    loading="lazy"
                    draggable={false}
                />
                {selectionMode && (
                    <span
                        className={selected ? `${styles.check} ${styles.checkOn}` : styles.check}
                        aria-hidden="true"
                    >
                        {selected && (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                                <path
                                    d="M5 12.5l4.5 4.5L19 7.5"
                                    stroke="currentColor"
                                    strokeWidth="3"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                />
                            </svg>
                        )}
                    </span>
                )}
            </div>
            <div className={styles.info}>
                <p className={styles.title}>{item.title}</p>
                <p className={styles.rating}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
                    </svg>
                    <span aria-label={`Rated ${formatRating(item.rating)} out of 10`}>
                        {formatRating(item.rating)}
                    </span>
                </p>
            </div>
        </div>
    )
})

interface PosterCardProps {
    item: WatchlistItem
    index: number
    mode: 'browse' | 'select' | 'edit'
    selected: boolean
    dragDisabled: boolean
    onToggleSelect: (id: string) => void
    onPickForEdit: (item: WatchlistItem) => void
    onPreview: (item: WatchlistItem) => void
}

export const PosterCard = memo(function PosterCard({
    item,
    index,
    mode,
    selected,
    dragDisabled,
    onToggleSelect,
    onPickForEdit,
    onPreview,
}: PosterCardProps) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
        useSortable({ id: item.id, disabled: dragDisabled })

    const dragEndAtRef = useRef(0)
    const wasDraggingRef = useRef(false)
    useEffect(() => {
        if (wasDraggingRef.current && !isDragging) {
            dragEndAtRef.current = Date.now()
        }
        wasDraggingRef.current = isDragging
    }, [isDragging])

    const activate = () => {
        if (isDragging || Date.now() - dragEndAtRef.current < 350) return
        if (mode === 'select') {
            onToggleSelect(item.id)
        } else if (mode === 'edit') {
            onPickForEdit(item)
        } else {
            onPreview(item)
        }
    }

    return (
        <div
            ref={setNodeRef}
            className={[
                styles.slot,
                dragDisabled ? '' : styles.draggable,
                isDragging ? styles.dragging : '',
            ].join(' ')}
            style={{ transform: CSS.Transform.toString(transform), transition }}
            aria-label={
                mode === 'select'
                    ? `${item.title}, ${selected ? 'selected' : 'not selected'}`
                    : mode === 'edit'
                        ? `Edit ${item.title}`
                        : `Preview ${item.title}`
            }
            onClick={activate}
            {...(dragDisabled ? { role: 'button', tabIndex: 0 } : attributes)}
            {...(dragDisabled ? {} : listeners)}
            aria-pressed={mode === 'select' ? selected : undefined}
            onKeyDown={(event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return
                if (dragDisabled) {
                    event.preventDefault()
                    activate()
                } else {
                    listeners?.onKeyDown?.(event)
                }
            }}
        >
            <div
                className={styles.rise}
                style={{ '--stagger': Math.min(index, 10) } as CSSProperties}
            >
                <PosterCardVisual
                    item={item}
                    selectionMode={mode === 'select'}
                    selected={selected}
                />
            </div>
        </div>
    )
})