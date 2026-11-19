import type { IDBPTransaction } from 'idb'
import { getDatabase, STORE_NAME } from './database'
import { uuidv4 } from '../lib/uuid'
import type { Category, WatchlistItem } from '../types/watchlist'

type StoreTx = IDBPTransaction<
    { watchlist_items: { key: string; value: WatchlistItem; indexes: { by_category: string; by_order: number } } },
    ['watchlist_items'],
    'readwrite'
>

export interface NewItemInput {
    title: string
    category: Category
    rating: number
    cover_blob: Blob | null
    cover_mime: string
}

export interface UpdateItemInput {
    title: string
    category: Category
    rating: number
    cover_blob: Blob | null
    cover_mime: string
}

async function itemsOfCategory(
    tx: StoreTx,
    category: Category,
): Promise<WatchlistItem[]> {
    const items = await tx.store.index('by_category').getAll(category)
    items.sort((a, b) => a.order_index - b.order_index || a.created_at - b.created_at)
    return items
}

async function nextOrderIndex(tx: StoreTx, category: Category): Promise<number> {
    const items = await itemsOfCategory(tx, category)
    return items.length === 0 ? 0 : items[items.length - 1].order_index + 1
}

async function normalizeCategory(tx: StoreTx, category: Category): Promise<void> {
    const items = await itemsOfCategory(tx, category)
    for (let i = 0; i < items.length; i += 1) {
        if (items[i].order_index !== i) {
            await tx.store.put({ ...items[i], order_index: i })
        }
    }
}

export async function getByCategory(category: Category): Promise<WatchlistItem[]> {
    const db = await getDatabase()
    const items = await db.getAllFromIndex(STORE_NAME, 'by_category', category)
    items.sort((a, b) => a.order_index - b.order_index || a.created_at - b.created_at)
    return items
}

export async function getAllItems(): Promise<WatchlistItem[]> {
    const db = await getDatabase()
    const items = await db.getAll(STORE_NAME)
    items.sort(
        (a, b) =>
            a.category.localeCompare(b.category) ||
            a.order_index - b.order_index ||
            a.created_at - b.created_at,
    )
    return items
}

export async function addItem(input: NewItemInput): Promise<WatchlistItem> {
    const db = await getDatabase()
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const item: WatchlistItem = {
        id: uuidv4(),
        title: input.title,
        category: input.category,
        rating: input.rating,
        cover_blob: input.cover_blob,
        cover_mime: input.cover_mime,
        order_index: await nextOrderIndex(tx, input.category),
        created_at: Date.now(),
    }
    await tx.store.put(item)
    await tx.done
    return item
}

export async function updateItem(
    id: string,
    input: UpdateItemInput,
): Promise<WatchlistItem | null> {
    const db = await getDatabase()
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const existing = await tx.store.get(id)
    if (!existing) {
        await tx.done
        return null
    }
    const moved = existing.category !== input.category
    const updated: WatchlistItem = {
        ...existing,
        title: input.title,
        category: input.category,
        rating: input.rating,
        cover_blob: input.cover_blob,
        cover_mime: input.cover_mime,
        order_index: moved
            ? await nextOrderIndex(tx, input.category)
            : existing.order_index,
    }
    await tx.store.put(updated)
    if (moved) {
        await normalizeCategory(tx, existing.category)
    }
    await tx.done
    return updated
}

export async function deleteMany(ids: string[]): Promise<void> {
    if (ids.length === 0) return
    const db = await getDatabase()
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const categories = new Set<Category>()
    for (const id of ids) {
        const item = await tx.store.get(id)
        if (item) {
            categories.add(item.category)
            await tx.store.delete(id)
        }
    }
    for (const category of categories) {
        await normalizeCategory(tx, category)
    }
    await tx.done
}

export async function saveOrder(
    category: Category,
    orderedIds: string[],
): Promise<void> {
    const db = await getDatabase()
    const tx = db.transaction(STORE_NAME, 'readwrite')
    for (let i = 0; i < orderedIds.length; i += 1) {
        const item = await tx.store.get(orderedIds[i])
        if (item && item.category === category && item.order_index !== i) {
            await tx.store.put({ ...item, order_index: i })
        }
    }
    await tx.done
}

export interface MergeResult {
    added: number
    updated: number
}

export async function mergeImportedItems(
    incoming: WatchlistItem[],
): Promise<MergeResult> {
    const db = await getDatabase()
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const existingItems = await tx.store.getAll()
    const existingById = new Map(existingItems.map((item) => [item.id, item]))
    const touchedCategories = new Set<Category>()
    const counters = new Map<Category, number>()

    const endOf = async (category: Category): Promise<number> => {
        const cached = counters.get(category)
        if (cached !== undefined) {
            counters.set(category, cached + 1)
            return cached
        }
        const next = await nextOrderIndex(tx, category)
        counters.set(category, next + 1)
        return next
    }

    let added = 0
    let updated = 0

    for (const item of incoming) {
        const existing = existingById.get(item.id)
        if (!existing) {
            await tx.store.put({ ...item, order_index: await endOf(item.category) })
            touchedCategories.add(item.category)
            added += 1
            continue
        }
        const moved = existing.category !== item.category
        await tx.store.put({
            ...item,
            created_at: existing.created_at,
            order_index: moved ? await endOf(item.category) : existing.order_index,
        })
        touchedCategories.add(existing.category)
        touchedCategories.add(item.category)
        updated += 1
    }

    for (const category of touchedCategories) {
        await normalizeCategory(tx, category)
    }
    await tx.done
    return { added, updated }
}