import { useCallback, useEffect, useRef, useState } from 'react'
import {
    addFolder as addFolderRecord,
    addItem,
    addItemsToFolder,
    deleteFolders,
    deleteMany,
    getByCategory,
    getFoldersByCategory,
    removeItemsFromFolder,
    saveFolderOrder,
    saveOrder,
    setWatchedEpisodes,
    updateItem,
    type FolderInput,
    type NewItemInput,
    type UpdateItemInput,
} from '../../db/watchlist-repository'
import { storageErrorMessage } from '../../db/database'
import type { Category, WatchlistFolder, WatchlistItem } from '../../types/watchlist'

export type WatchlistStatus = 'loading' | 'ready' | 'error'

export function useWatchlist(category: Category, folderId: string | null = null) {
    const [items, setItems] = useState<WatchlistItem[]>([])
    const [categoryItems, setCategoryItems] = useState<WatchlistItem[]>([])
    const [folders, setFolders] = useState<WatchlistFolder[]>([])
    const [status, setStatus] = useState<WatchlistStatus>('loading')
    const [error, setError] = useState('')
    const requestRef = useRef(0)

    const refresh = useCallback(async () => {
        const requestId = ++requestRef.current
        setStatus('loading')
        try {
            const [scoped, all, categoryFolders] = await Promise.all([
                getByCategory(category, folderId),
                getByCategory(category),
                getFoldersByCategory(category),
            ])
            if (requestId !== requestRef.current) return
            setItems(scoped)
            setCategoryItems(all)
            setFolders(categoryFolders)
            setStatus('ready')
        } catch (err) {
            if (requestId !== requestRef.current) return
            setError(storageErrorMessage(err))
            setStatus('error')
        }
    }, [category, folderId])

    useEffect(() => {
        void refresh()
    }, [refresh])

    const add = useCallback(
        async (input: NewItemInput) => {
            const created = await addItem(input)
            if (
                input.category === category &&
                (input.folder_id ?? null) === folderId
            ) {
                await refresh()
            }
            return created
        },
        [category, folderId, refresh],
    )

    const edit = useCallback(
        async (id: string, input: UpdateItemInput) => {
            const updated = await updateItem(id, input)
            await refresh()
            return updated
        },
        [refresh],
    )

    const remove = useCallback(
        async (ids: string[]) => {
            await deleteMany(ids)
            await refresh()
        },
        [refresh],
    )

    const reorder = useCallback(
        async (orderedIds: string[]) => {
            const previous = items
            const byId = new Map(items.map((item) => [item.id, item]))
            const optimistic = orderedIds
                .map((id, index) => {
                    const item = byId.get(id)
                    return item ? { ...item, order_index: index } : null
                })
                .filter((item): item is WatchlistItem => item !== null)
            setItems(optimistic)
            try {
                await saveOrder(category, orderedIds, folderId)
            } catch (err) {
                setItems(previous)
                throw err
            }
        },
        [category, folderId, items],
    )

    const setEpisodes = useCallback(
        async (id: string, watched: readonly number[]) => {
            const updated = await setWatchedEpisodes(id, watched)
            if (updated) {
                setItems((previous) =>
                    previous.map((item) => (item.id === id ? updated : item)),
                )
                setCategoryItems((previous) =>
                    previous.map((item) => (item.id === id ? updated : item)),
                )
            }
            return updated
        },
        [],
    )

    const createFolder = useCallback(
        async (input: FolderInput, itemIds: string[]) => {
            const folder = await addFolderRecord(input, itemIds)
            await refresh()
            return folder
        },
        [refresh],
    )

    const removeFolders = useCallback(
        async (ids: string[]) => {
            await deleteFolders(ids)
            await refresh()
        },
        [refresh],
    )

    const moveToFolder = useCallback(
        async (targetFolderId: string, ids: string[]) => {
            await addItemsToFolder(targetFolderId, ids)
            await refresh()
        },
        [refresh],
    )

    const removeFromFolder = useCallback(
        async (ids: string[]) => {
            await removeItemsFromFolder(ids)
            await refresh()
        },
        [refresh],
    )

    const reorderFolders = useCallback(
        async (orderedIds: string[]) => {
            const previous = folders
            const byId = new Map(folders.map((folder) => [folder.id, folder]))
            const optimistic = orderedIds
                .map((id, index) => {
                    const folder = byId.get(id)
                    return folder ? { ...folder, order_index: index } : null
                })
                .filter((folder): folder is WatchlistFolder => folder !== null)
            setFolders(optimistic)
            try {
                await saveFolderOrder(category, orderedIds)
            } catch (err) {
                setFolders(previous)
                throw err
            }
        },
        [category, folders],
    )

    return {
        items,
        categoryItems,
        folders,
        status,
        error,
        refresh,
        add,
        edit,
        remove,
        reorder,
        reorderFolders,
        setEpisodes,
        createFolder,
        removeFolders,
        moveToFolder,
        removeFromFolder,
    }
}
