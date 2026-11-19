import { useCallback, useEffect, useMemo, useState } from 'react'
import {
    closestCorners,
    DndContext,
    DragOverlay,
    KeyboardSensor,
    MeasuringStrategy,
    MouseSensor,
    TouchSensor,
    useSensor,
    useSensors,
    type DragEndEvent,
    type DragStartEvent,
} from '@dnd-kit/core'
import {
    rectSortingStrategy,
    SortableContext,
    sortableKeyboardCoordinates,
} from '@dnd-kit/sortable'
import type { WatchlistFolder, WatchlistItem } from '../../types/watchlist'
import { PosterGrid } from '../../components/watchlist/poster-grid'
import {
    FolderCard,
    FolderCardVisual,
    PosterCard,
    PosterCardVisual,
} from '../../components/watchlist/poster-card'
import { DragStack } from './drag-stack'
import { resolveDragOutcome } from './drag-resolution'
import styles from './sortable-grid.module.css'

interface SortableGridProps {
    items: WatchlistItem[]
    folders?: WatchlistFolder[]
    categoryItems?: WatchlistItem[]
    mode: 'browse' | 'select' | 'edit'
    selectedIds: Set<string>
    dragDisabled: boolean
    focusItemId?: string | null
    onToggleSelect: (id: string) => void
    onPickForEdit: (item: WatchlistItem) => void
    onPreview: (item: WatchlistItem) => void
    onOpenTracker?: (item: WatchlistItem) => void
    onOpenFolder?: (folder: WatchlistFolder) => void
    onReorder: (orderedIds: string[]) => void
    onReorderFolders?: (orderedIds: string[]) => void
    onMoveItemsToFolder?: (folderId: string, itemIds: string[]) => void
}

export function SortableGrid({
    items,
    folders = [],
    categoryItems = [],
    mode,
    selectedIds,
    dragDisabled,
    focusItemId = null,
    onToggleSelect,
    onPickForEdit,
    onPreview,
    onOpenTracker,
    onOpenFolder,
    onReorder,
    onReorderFolders,
    onMoveItemsToFolder,
}: SortableGridProps) {
    const [activeItem, setActiveItem] = useState<WatchlistItem | null>(null)
    const [activeFolder, setActiveFolder] = useState<WatchlistFolder | null>(null)
    const [bulkItems, setBulkItems] = useState<WatchlistItem[] | null>(null)

    const sensors = useSensors(
        useSensor(MouseSensor, {
            activationConstraint: { delay: 180, tolerance: 8 },
        }),
        useSensor(TouchSensor, {
            activationConstraint: { delay: 180, tolerance: 8 },
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        }),
    )

    const dragging = activeItem !== null || activeFolder !== null || bulkItems !== null
    const draggingItems = activeItem !== null || bulkItems !== null

    useEffect(() => {
        if (!dragging) return
        document.body.classList.add('drag-locked')
        return () => document.body.classList.remove('drag-locked')
    }, [dragging])

    useEffect(() => {
        if (activeItem && !items.some((item) => item.id === activeItem.id)) {
            setActiveItem(null)
        }
        if (activeFolder && !folders.some((folder) => folder.id === activeFolder.id)) {
            setActiveFolder(null)
        }
    }, [items, folders, activeItem, activeFolder])

    useEffect(() => {
        if (!focusItemId) return
        const node = document.querySelector(`[data-item-id="${focusItemId}"]`)
        node?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }, [focusItemId, items])

    const folderEntries = useMemo(
        () =>
            folders.map((folder) => {
                const folderItems = categoryItems.filter(
                    (item) => item.folder_id === folder.id,
                )
                return {
                    folder,
                    itemCount: folderItems.length,
                    cover: folder.cover_blob ?? folderItems[0]?.cover_blob ?? null,
                }
            }),
        [folders, categoryItems],
    )

    const handleDragStart = useCallback(
        (event: DragStartEvent) => {
            const id = String(event.active.id)
            const folder = folders.find((entry) => entry.id === id)
            if (folder) {
                setActiveFolder(folder)
                setActiveItem(null)
                setBulkItems(null)
                return
            }
            const item = items.find((entry) => entry.id === id)
            setActiveFolder(null)
            if (!item) {
                setActiveItem(null)
                setBulkItems(null)
                return
            }
            if (mode === 'select' && selectedIds.has(item.id) && selectedIds.size > 1) {
                const selected = items.filter((entry) => selectedIds.has(entry.id))
                setBulkItems(selected.length > 1 ? selected : null)
                setActiveItem(selected.length > 1 ? null : item)
                return
            }
            setBulkItems(null)
            setActiveItem(item)
        },
        [items, folders, mode, selectedIds],
    )

    const handleDragEnd = useCallback(
        (event: DragEndEvent) => {
            const { active, over } = event
            const outcome = resolveDragOutcome({
                activeId: String(active.id),
                overId: over ? String(over.id) : null,
                folderIds: folders.map((folder) => folder.id),
                itemIds: items.map((item) => item.id),
                bulkIds: bulkItems ? bulkItems.map((item) => item.id) : null,
                allowSingleItemToFolder: mode === 'select',
            })
            setActiveItem(null)
            setActiveFolder(null)
            setBulkItems(null)

            switch (outcome.type) {
                case 'reorder-items':
                    onReorder(outcome.ids)
                    break
                case 'reorder-folders':
                    onReorderFolders?.(outcome.ids)
                    break
                case 'move-to-folder':
                    onMoveItemsToFolder?.(outcome.folderId, outcome.itemIds)
                    break
                case 'none':
                    break
            }
        },
        [
            items,
            folders,
            bulkItems,
            mode,
            onReorder,
            onReorderFolders,
            onMoveItemsToFolder,
        ],
    )

    const handleDragCancel = useCallback(() => {
        setActiveItem(null)
        setActiveFolder(null)
        setBulkItems(null)
    }, [])

    const folderIds = folders.map((folder) => folder.id)
    const itemIds = items.map((item) => item.id)
    const folderDropEnabled =
        mode === 'select' && draggingItems && Boolean(onMoveItemsToFolder)

    return (
        <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            measuring={{ droppable: { strategy: MeasuringStrategy.WhileDragging } }}
            autoScroll={{
                enabled: true,
                threshold: { x: 0.15, y: 0.18 },
                acceleration: 14,
                interval: 5,
            }}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDragCancel={handleDragCancel}
        >
            <div className={dragging ? `${styles.zoom} ${styles.zoomActive}` : styles.zoom}>
                <PosterGrid>
                    <SortableContext items={folderIds} strategy={rectSortingStrategy}>
                        {folderEntries.map((entry, index) => (
                            <FolderCard
                                key={entry.folder.id}
                                folder={entry.folder}
                                index={index}
                                itemCount={entry.itemCount}
                                coverBlob={entry.cover}
                                mode={mode === 'select' ? 'select' : 'browse'}
                                selected={selectedIds.has(entry.folder.id)}
                                dragDisabled={dragDisabled || mode !== 'browse'}
                                dropEnabled={folderDropEnabled}
                                onOpen={(folder) => onOpenFolder?.(folder)}
                                onToggleSelect={onToggleSelect}
                            />
                        ))}
                    </SortableContext>
                    <SortableContext items={itemIds} strategy={rectSortingStrategy}>
                        {items.map((item, index) => (
                            <PosterCard
                                key={item.id}
                                item={item}
                                index={folderEntries.length + index}
                                mode={mode}
                                selected={selectedIds.has(item.id)}
                                dragDisabled={
                                    dragDisabled ||
                                    mode === 'edit' ||
                                    (mode === 'select' && !selectedIds.has(item.id))
                                }
                                focused={focusItemId === item.id}
                                onToggleSelect={onToggleSelect}
                                onPickForEdit={onPickForEdit}
                                onPreview={onPreview}
                                onOpenTracker={onOpenTracker}
                            />
                        ))}
                    </SortableContext>
                </PosterGrid>
            </div>
            <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }}>
                {bulkItems && bulkItems.length > 1 ? (
                    <DragStack items={bulkItems} />
                ) : activeFolder ? (
                    <FolderCardVisual
                        folder={activeFolder}
                        itemCount={
                            folderEntries.find((entry) => entry.folder.id === activeFolder.id)
                                ?.itemCount ?? 0
                        }
                        coverBlob={
                            folderEntries.find((entry) => entry.folder.id === activeFolder.id)
                                ?.cover ?? null
                        }
                        selectionMode={false}
                        selected={false}
                        lifted
                    />
                ) : activeItem ? (
                    <PosterCardVisual item={activeItem} selectionMode={false} selected={false} lifted />
                ) : null}
            </DragOverlay>
        </DndContext>
    )
}
