import { useCallback, useEffect, useState } from 'react'
import {
    closestCenter,
    DndContext,
    DragOverlay,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
    type DragEndEvent,
    type DragStartEvent,
} from '@dnd-kit/core'
import {
    arrayMove,
    rectSortingStrategy,
    SortableContext,
    sortableKeyboardCoordinates,
} from '@dnd-kit/sortable'
import type { WatchlistItem } from '../../types/watchlist'
import { PosterGrid } from '../../components/watchlist/poster-grid'
import { PosterCard, PosterCardVisual } from '../../components/watchlist/poster-card'
import styles from './sortable-grid.module.css'

interface SortableGridProps {
    items: WatchlistItem[]
    mode: 'browse' | 'select' | 'edit'
    selectedIds: Set<string>
    dragDisabled: boolean
    onToggleSelect: (id: string) => void
    onPickForEdit: (item: WatchlistItem) => void
    onPreview: (item: WatchlistItem) => void
    onReorder: (orderedIds: string[]) => void
}

export function SortableGrid({
    items,
    mode,
    selectedIds,
    dragDisabled,
    onToggleSelect,
    onPickForEdit,
    onPreview,
    onReorder,
}: SortableGridProps) {
    const [activeItem, setActiveItem] = useState<WatchlistItem | null>(null)

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: { delay: 400, tolerance: 10 },
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        }),
    )

    const dragging = activeItem !== null

    useEffect(() => {
        if (!dragging) return
        document.body.classList.add('scroll-locked')
        return () => document.body.classList.remove('scroll-locked')
    }, [dragging])

    const handleDragStart = useCallback(
        (event: DragStartEvent) => {
            const item = items.find((entry) => entry.id === event.active.id)
            setActiveItem(item ?? null)
        },
        [items],
    )

    const handleDragEnd = useCallback(
        (event: DragEndEvent) => {
            setActiveItem(null)
            const { active, over } = event
            if (!over || active.id === over.id) return
            const ids = items.map((item) => item.id)
            const from = ids.indexOf(String(active.id))
            const to = ids.indexOf(String(over.id))
            if (from < 0 || to < 0) return
            onReorder(arrayMove(ids, from, to))
        },
        [items, onReorder],
    )

    const handleDragCancel = useCallback(() => setActiveItem(null), [])

    return (
        <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDragCancel={handleDragCancel}
        >
            <SortableContext items={items.map((item) => item.id)} strategy={rectSortingStrategy}>
                <div className={dragging ? `${styles.zoom} ${styles.zoomActive}` : styles.zoom}>
                    <PosterGrid>
                        {items.map((item, index) => (
                            <PosterCard
                                key={item.id}
                                item={item}
                                index={index}
                                mode={mode}
                                selected={selectedIds.has(item.id)}
                                dragDisabled={dragDisabled || mode !== 'browse'}
                                onToggleSelect={onToggleSelect}
                                onPickForEdit={onPickForEdit}
                                onPreview={onPreview}
                            />
                        ))}
                    </PosterGrid>
                </div>
            </SortableContext>
            <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }}>
                {activeItem && (
                    <PosterCardVisual item={activeItem} selectionMode={false} selected={false} lifted />
                )}
            </DragOverlay>
        </DndContext>
    )
}