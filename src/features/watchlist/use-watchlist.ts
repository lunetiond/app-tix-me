import { useCallback, useEffect, useRef, useState } from 'react'
import {
    addItem,
    deleteMany,
    getByCategory,
    saveOrder,
    updateItem,
    type NewItemInput,
    type UpdateItemInput,
} from '../../db/watchlist-repository'
import { storageErrorMessage } from '../../db/database'
import type { Category, WatchlistItem } from '../../types/watchlist'

export type WatchlistStatus = 'loading' | 'ready' | 'error'

export function useWatchlist(category: Category) {
    const [items, setItems] = useState<WatchlistItem[]>([])
    const [status, setStatus] = useState<WatchlistStatus>('loading')
    const [error, setError] = useState('')
    const requestRef = useRef(0)

    const refresh = useCallback(async () => {
        const requestId = ++requestRef.current
        setStatus('loading')
        try {
            const next = await getByCategory(category)
            if (requestId !== requestRef.current) return
            setItems(next)
            setStatus('ready')
        } catch (err) {
            if (requestId !== requestRef.current) return
            setError(storageErrorMessage(err))
            setStatus('error')
        }
    }, [category])

    useEffect(() => {
        void refresh()
    }, [refresh])

    const add = useCallback(
        async (input: NewItemInput) => {
            const created = await addItem(input)
            if (input.category === category) {
                await refresh()
            }
            return created
        },
        [category, refresh],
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
                await saveOrder(category, orderedIds)
            } catch (err) {
                setItems(previous)
                throw err
            }
        },
        [category, items],
    )

    return { items, status, error, refresh, add, edit, remove, reorder }
}