import { memo, useEffect, useRef, type CSSProperties, type MouseEvent, type PointerEvent } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useObjectUrl } from '../../hooks/use-object-url'
import { folderDropId } from '../../features/reorder/drag-resolution'
import {
    episodeProgress,
    formatRating,
    isEpisodeComplete,
    watchedCount,
    type WatchlistFolder,
    type WatchlistItem,
} from '../../types/watchlist'
import placeholder from '../../assets/poster-placeholder.svg'
import styles from './poster-card.module.css'

function CheckIcon({ size = 12 }: { size?: number }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className={styles.checkIcon}
        >
            <path
                d="M5 12.5l4.5 4.5L19 7.5"
                stroke="currentColor"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    )
}

interface EpisodeBadgeProps {
    item: WatchlistItem
    onOpenTracker?: (item: WatchlistItem) => void
}

function EpisodeBadge({ item, onOpenTracker }: EpisodeBadgeProps) {
    const complete = isEpisodeComplete(item)
    const content = (
        <>
            <span className={styles.episodeIcon} aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                    <rect x="3" y="5" width="18" height="14" rx="3" fill="currentColor" />
                    <path d="M10.4 9.2l4.6 2.8-4.6 2.8z" fill="#ffffff" />
                </svg>
            </span>
            <span className={styles.episodeCount}>{item.total_episodes}</span>
            {complete && (
                <span className={styles.badgeCheck} aria-hidden="true">
                    <CheckIcon size={11} />
                </span>
            )}
        </>
    )

    const stop = (event: PointerEvent | MouseEvent) => event.stopPropagation()

    if (!onOpenTracker) {
        return (
            <span className={styles.episodeBadge} aria-hidden="true">
                {content}
            </span>
        )
    }

    return (
        <button
            type="button"
            className={styles.episodeBadge}
            aria-label={`${item.title} : ${watchedCount(item)} of ${item.total_episodes} episodes watched. Open episode tracker.`}
            onPointerDown={stop}
            onMouseDown={stop}
            onClick={(event) => {
                event.stopPropagation()
                onOpenTracker(item)
            }}
        >
            {content}
        </button>
    )
}

function EpisodeProgress({ item }: { item: WatchlistItem }) {
    const progress = episodeProgress(item)
    if (item.total_episodes <= 0 || progress >= 1) return null
    return (
        <div
            className={styles.progress}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={item.total_episodes}
            aria-valuenow={watchedCount(item)}
            aria-label={`${watchedCount(item)} of ${item.total_episodes} episodes watched`}
        >
            <span
                className={styles.progressFill}
                style={{ width: `${Math.max(4, progress * 100)}%` }}
            />
        </div>
    )
}

interface CardVisualProps {
    item: WatchlistItem
    selectionMode: boolean
    selected: boolean
    lifted?: boolean
    floating?: boolean
    onOpenTracker?: (item: WatchlistItem) => void
}

export const PosterCardVisual = memo(function PosterCardVisual({
    item,
    selectionMode,
    selected,
    lifted = false,
    floating = false,
    onOpenTracker,
}: CardVisualProps) {
    const coverUrl = useObjectUrl(item.cover_blob)
    const complete = isEpisodeComplete(item)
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
                {item.total_episodes > 0 && (
                    <EpisodeBadge item={item} onOpenTracker={onOpenTracker} />
                )}
                <EpisodeProgress item={item} />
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
                <p className={styles.meta}>
                    <span className={styles.rating}>
                        <svg
                            width="12"
                            height="12"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                            aria-hidden="true"
                        >
                            <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
                        </svg>
                        <span aria-label={`Rated ${formatRating(item.rating)} out of 10`}>
                            {formatRating(item.rating)}
                        </span>
                    </span>
                    {item.total_episodes > 0 && (
                        <span className={styles.episodeMeta}>
                            {complete && <CheckIcon size={12} />}
                            {watchedCount(item)}/{item.total_episodes}
                        </span>
                    )}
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
    focused?: boolean
    onToggleSelect: (id: string) => void
    onPickForEdit: (item: WatchlistItem) => void
    onPreview: (item: WatchlistItem) => void
    onOpenTracker?: (item: WatchlistItem) => void
}

export const PosterCard = memo(function PosterCard({
    item,
    index,
    mode,
    selected,
    dragDisabled,
    focused = false,
    onToggleSelect,
    onPickForEdit,
    onPreview,
    onOpenTracker,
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
            data-item-id={item.id}
            className={[
                styles.slot,
                dragDisabled ? '' : styles.draggable,
                isDragging ? styles.dragging : '',
                focused ? styles.focused : '',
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
            onContextMenu={(event) => {
                if (!dragDisabled) event.preventDefault()
            }}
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
                    onOpenTracker={onOpenTracker}
                />
            </div>
        </div>
    )
})

interface FolderCardVisualProps {
    folder: WatchlistFolder
    itemCount: number
    coverBlob: Blob | null
    selectionMode: boolean
    selected: boolean
    lifted?: boolean
    dropActive?: boolean
}

export const FolderCardVisual = memo(function FolderCardVisual({
    folder,
    itemCount,
    coverBlob,
    selectionMode,
    selected,
    lifted = false,
    dropActive = false,
}: FolderCardVisualProps) {
    const coverUrl = useObjectUrl(coverBlob)
    return (
        <div
            className={[
                styles.card,
                styles.folderCard,
                selected ? styles.folderSelected : '',
                lifted ? styles.lifted : '',
                dropActive ? styles.folderDropActive : '',
            ].join(' ')}
        >
            <div className={styles.coverWrap}>
                <img
                    className={styles.cover}
                    src={coverUrl ?? placeholder}
                    alt=""
                    loading="lazy"
                    draggable={false}
                />
                <span className={styles.folderBadge} aria-hidden="true">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                        <path
                            d="M3.5 7.5A2.5 2.5 0 016 5h3.2l2 2.4H18a2.5 2.5 0 012.5 2.5v7.6A2.5 2.5 0 0118 20H6a2.5 2.5 0 01-2.5-2.5z"
                            fill="currentColor"
                        />
                    </svg>
                    <span>{itemCount}</span>
                </span>
                {dropActive && (
                    <span className={styles.dropHint}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path
                                d="M12 5v14M5 12h14"
                                stroke="currentColor"
                                strokeWidth="2.4"
                                strokeLinecap="round"
                            />
                        </svg>
                        Move here
                    </span>
                )}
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
                <p className={styles.title}>{folder.name}</p>
                <p className={styles.meta}>
                    <span className={styles.folderMeta}>
                        {itemCount} {itemCount === 1 ? 'item' : 'items'}
                    </span>
                </p>
            </div>
        </div>
    )
})

interface FolderCardProps {
    folder: WatchlistFolder
    index: number
    itemCount: number
    coverBlob: Blob | null
    mode: 'browse' | 'select'
    selected: boolean
    dragDisabled: boolean
    dropEnabled: boolean
    onOpen: (folder: WatchlistFolder) => void
    onToggleSelect?: (id: string) => void
}

export const FolderCard = memo(function FolderCard({
    folder,
    index,
    itemCount,
    coverBlob,
    mode,
    selected,
    dragDisabled,
    dropEnabled,
    onOpen,
    onToggleSelect,
}: FolderCardProps) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
        useSortable({ id: folder.id, disabled: dragDisabled })
    const { setNodeRef: setDropRef, isOver } = useDroppable({
        id: folderDropId(folder.id),
        disabled: !dropEnabled,
    })

    const activate = () => {
        if (mode === 'select') {
            onToggleSelect?.(folder.id)
        } else {
            onOpen(folder)
        }
    }

    return (
        <div
            ref={setNodeRef}
            data-folder-id={folder.id}
            className={[
                styles.slot,
                styles.folderSlot,
                dragDisabled ? '' : styles.draggable,
                isDragging ? styles.dragging : '',
            ].join(' ')}
            style={{ transform: CSS.Transform.toString(transform), transition }}
            {...(dragDisabled ? {} : attributes)}
            {...(dragDisabled ? {} : listeners)}
            role="button"
            tabIndex={0}
            aria-label={
                mode === 'select'
                    ? `${folder.name} folder, ${selected ? 'selected' : 'not selected'}`
                    : `Open ${folder.name} folder, ${itemCount} ${itemCount === 1 ? 'item' : 'items'}`
            }
            aria-pressed={mode === 'select' ? selected : undefined}
            onClick={activate}
            onKeyDown={(event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return
                event.preventDefault()
                activate()
            }}
        >
            <span ref={setDropRef} className={styles.dropZone} aria-hidden="true" />
            <div
                className={styles.rise}
                style={{ '--stagger': Math.min(index, 10) } as CSSProperties}
            >
                <FolderCardVisual
                    folder={folder}
                    itemCount={itemCount}
                    coverBlob={coverBlob}
                    selectionMode={mode === 'select'}
                    selected={selected}
                    dropActive={dropEnabled && isOver}
                />
            </div>
        </div>
    )
})
