export const FOLDER_DROP_PREFIX = 'folder-drop:'

export function folderDropId(folderId: string): string {
    return `${FOLDER_DROP_PREFIX}${folderId}`
}

export type DragOutcome =
    | { type: 'none' }
    | { type: 'reorder-items'; ids: string[] }
    | { type: 'reorder-folders'; ids: string[] }
    | { type: 'move-to-folder'; folderId: string; itemIds: string[] }

export interface DragResolutionInput {
    activeId: string
    overId: string | null
    folderIds: string[]
    itemIds: string[]
    bulkIds: string[] | null
    allowSingleItemToFolder?: boolean
}

function move(list: string[], from: number, to: number): string[] {
    const next = [...list]
    const [entry] = next.splice(from, 1)
    next.splice(to, 0, entry)
    return next
}

function asFolderId(overId: string, folderIds: string[]): string | null {
    if (overId.startsWith(FOLDER_DROP_PREFIX)) {
        const id = overId.slice(FOLDER_DROP_PREFIX.length)
        return folderIds.includes(id) ? id : null
    }
    return folderIds.includes(overId) ? overId : null
}

export function resolveDragOutcome({
    activeId,
    overId,
    folderIds,
    itemIds,
    bulkIds,
    allowSingleItemToFolder = false,
}: DragResolutionInput): DragOutcome {
    if (!overId) return { type: 'none' }

    if (bulkIds && bulkIds.length > 1) {
        const targetFolder = asFolderId(overId, folderIds)
        if (!targetFolder) return { type: 'none' }
        const movable = bulkIds.filter((id) => itemIds.includes(id))
        if (movable.length === 0) return { type: 'none' }
        return { type: 'move-to-folder', folderId: targetFolder, itemIds: movable }
    }

    if (folderIds.includes(activeId)) {
        const targetFolder = asFolderId(overId, folderIds)
        if (!targetFolder || targetFolder === activeId) return { type: 'none' }
        return {
            type: 'reorder-folders',
            ids: move(
                folderIds,
                folderIds.indexOf(activeId),
                folderIds.indexOf(targetFolder),
            ),
        }
    }

    if (itemIds.includes(activeId)) {
        const targetFolder = asFolderId(overId, folderIds)
        if (targetFolder) {
            if (!allowSingleItemToFolder) return { type: 'none' }
            return { type: 'move-to-folder', folderId: targetFolder, itemIds: [activeId] }
        }
        if (!itemIds.includes(overId) || overId === activeId) return { type: 'none' }
        return {
            type: 'reorder-items',
            ids: move(itemIds, itemIds.indexOf(activeId), itemIds.indexOf(overId)),
        }
    }

    return { type: 'none' }
}
