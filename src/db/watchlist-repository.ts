import type { IDBPTransaction } from 'idb'
import {
    FOLDER_STORE_NAME,
    getDatabase,
    STORE_NAME,
    type PersonalCinemaDB,
} from './database'
import { uuidv4 } from '../lib/uuid'
import {
    normalizeEpisodeCount,
    normalizeWatchedEpisodes,
    usesEpisodes,
    type Category,
    type WatchlistFolder,
    type WatchlistItem,
} from '../types/watchlist'

const STORES = [STORE_NAME, FOLDER_STORE_NAME] as const

type Txn = IDBPTransaction<
    PersonalCinemaDB,
    ['watchlist_items', 'watchlist_folders'],
    'readwrite'
>

export interface ItemInput {
    title: string
    category: Category
    rating: number
    cover_blob: Blob | null
    cover_mime: string
    folder_id?: string | null
    total_episodes?: number
    watched_episodes?: number[]
}

export type NewItemInput = ItemInput
export type UpdateItemInput = ItemInput

export interface FolderInput {
    name: string
    category: Category
    cover_blob: Blob | null
    cover_mime: string
}

export interface MergeResult {
    added: number
    updated: number
}

function withItemDefaults(raw: WatchlistItem): WatchlistItem {
    const total = normalizeEpisodeCount(raw.total_episodes ?? 0)
    return {
        ...raw,
        folder_id: raw.folder_id ?? null,
        total_episodes: total,
        watched_episodes: normalizeWatchedEpisodes(raw.watched_episodes ?? [], total),
    }
}

function sortByOrder(items: WatchlistItem[]): WatchlistItem[] {
    return items.sort(
        (a, b) => a.order_index - b.order_index || a.created_at - b.created_at,
    )
}

function inScope(item: WatchlistItem, category: Category, folderId: string | null): boolean {
    return item.category === category && (item.folder_id ?? null) === folderId
}

function resolveEpisodes(input: ItemInput): { total: number; watched: number[] } {
    if (!usesEpisodes(input.category)) return { total: 0, watched: [] }
    const total = normalizeEpisodeCount(input.total_episodes ?? 0)
    return {
        total,
        watched: normalizeWatchedEpisodes(input.watched_episodes ?? [], total),
    }
}

async function itemsInScope(
    tx: Txn,
    category: Category,
    folderId: string | null,
): Promise<WatchlistItem[]> {
    const items = (
        await tx.objectStore(STORE_NAME).index('by_category').getAll(category)
    ).map(withItemDefaults)
    return sortByOrder(items.filter((item) => inScope(item, category, folderId)))
}

async function renumberScope(tx: Txn, items: WatchlistItem[]): Promise<void> {
    const store = tx.objectStore(STORE_NAME)
    for (let i = 0; i < items.length; i += 1) {
        if (items[i].order_index !== i) {
            await store.put({ ...items[i], order_index: i })
        }
    }
}

async function putAtTopOfScope(tx: Txn, item: WatchlistItem): Promise<void> {
    const store = tx.objectStore(STORE_NAME)
    const rest = await itemsInScope(tx, item.category, item.folder_id)
    await store.put({ ...item, order_index: 0 })
    for (let i = 0; i < rest.length; i += 1) {
        if (rest[i].order_index !== i + 1) {
            await store.put({ ...rest[i], order_index: i + 1 })
        }
    }
}

async function appendToEndOfScope(
    tx: Txn,
    item: WatchlistItem,
    counters: Map<string, number>,
): Promise<void> {
    const scopeKey = `${item.category}|${item.folder_id ?? ''}`
    const cached = counters.get(scopeKey)
    if (cached !== undefined) {
        counters.set(scopeKey, cached + 1)
        await tx.objectStore(STORE_NAME).put({ ...item, order_index: cached })
        return
    }
    const scope = await itemsInScope(tx, item.category, item.folder_id)
    const next = scope.length === 0 ? 0 : scope[scope.length - 1].order_index + 1
    counters.set(scopeKey, next + 1)
    await tx.objectStore(STORE_NAME).put({ ...item, order_index: next })
}

async function knownFolderIds(tx: Txn): Promise<Set<string>> {
    const folders = await tx.objectStore(FOLDER_STORE_NAME).getAll()
    return new Set(folders.map((folder) => folder.id))
}

function resolveFolderId(folderId: string | null, known: Set<string>): string | null {
    return folderId !== null && known.has(folderId) ? folderId : null
}

export async function getByCategory(
    category: Category,
    folderId?: string | null,
): Promise<WatchlistItem[]> {
    const db = await getDatabase()
    const items = (await db.getAllFromIndex(STORE_NAME, 'by_category', category)).map(
        withItemDefaults,
    )
    if (folderId === undefined) return sortByOrder(items)
    return sortByOrder(items.filter((item) => inScope(item, category, folderId)))
}

export async function getAllItems(): Promise<WatchlistItem[]> {
    const db = await getDatabase()
    const items = (await db.getAll(STORE_NAME)).map(withItemDefaults)
    items.sort(
        (a, b) =>
            a.category.localeCompare(b.category) ||
            a.order_index - b.order_index ||
            a.created_at - b.created_at,
    )
    return items
}

export async function getItem(id: string): Promise<WatchlistItem | null> {
    const db = await getDatabase()
    const item = await db.get(STORE_NAME, id)
    return item ? withItemDefaults(item) : null
}

export async function addItem(input: NewItemInput): Promise<WatchlistItem> {
    const db = await getDatabase()
    const tx = db.transaction(STORES, 'readwrite')
    const episodes = resolveEpisodes(input)
    const folderId = input.folder_id ?? null
    const item: WatchlistItem = {
        id: uuidv4(),
        title: input.title,
        category: input.category,
        rating: input.rating,
        cover_blob: input.cover_blob,
        cover_mime: input.cover_mime,
        order_index: 0,
        created_at: Date.now(),
        folder_id: folderId,
        total_episodes: episodes.total,
        watched_episodes: episodes.watched,
    }
    await putAtTopOfScope(tx, item)
    await tx.done
    return item
}

export async function updateItem(
    id: string,
    input: UpdateItemInput,
): Promise<WatchlistItem | null> {
    const db = await getDatabase()
    const tx = db.transaction(STORES, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const existingRaw = await store.get(id)
    if (!existingRaw) {
        await tx.done
        return null
    }
    const existing = withItemDefaults(existingRaw)
    const episodes = resolveEpisodes(input)
    const folderId = input.folder_id ?? null
    const moved =
        existing.category !== input.category || (existing.folder_id ?? null) !== folderId
    const updated: WatchlistItem = {
        ...existing,
        title: input.title,
        category: input.category,
        rating: input.rating,
        cover_blob: input.cover_blob,
        cover_mime: input.cover_mime,
        folder_id: folderId,
        total_episodes: episodes.total,
        watched_episodes: episodes.watched,
        order_index: moved ? 0 : existing.order_index,
    }
    if (moved) {
        await store.put(updated)
        const targetScope = await itemsInScope(tx, input.category, folderId)
        const withoutUpdated = targetScope.filter((item) => item.id !== id)
        for (let i = 0; i < withoutUpdated.length; i += 1) {
            if (withoutUpdated[i].order_index !== i + 1) {
                await store.put({ ...withoutUpdated[i], order_index: i + 1 })
            }
        }
        await renumberScope(tx, await itemsInScope(tx, existing.category, existing.folder_id))
    } else {
        await store.put(updated)
    }
    await tx.done
    return updated
}

export async function setWatchedEpisodes(
    id: string,
    watchedEpisodes: readonly number[],
): Promise<WatchlistItem | null> {
    const db = await getDatabase()
    const tx = db.transaction(STORES, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const existingRaw = await store.get(id)
    if (!existingRaw) {
        await tx.done
        return null
    }
    const existing = withItemDefaults(existingRaw)
    const updated: WatchlistItem = {
        ...existing,
        watched_episodes: normalizeWatchedEpisodes(watchedEpisodes, existing.total_episodes),
    }
    await store.put(updated)
    await tx.done
    return updated
}

export async function deleteMany(ids: string[]): Promise<void> {
    if (ids.length === 0) return
    const db = await getDatabase()
    const tx = db.transaction(STORES, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const scopes = new Map<string, { category: Category; folderId: string | null }>()
    for (const id of ids) {
        const raw = await store.get(id)
        if (!raw) continue
        const item = withItemDefaults(raw)
        scopes.set(`${item.category}|${item.folder_id ?? ''}`, {
            category: item.category,
            folderId: item.folder_id ?? null,
        })
        await store.delete(id)
    }
    for (const scope of scopes.values()) {
        await renumberScope(tx, await itemsInScope(tx, scope.category, scope.folderId))
    }
    await tx.done
}

export async function saveOrder(
    category: Category,
    orderedIds: string[],
    folderId: string | null = null,
): Promise<void> {
    const db = await getDatabase()
    const tx = db.transaction(STORES, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    for (let i = 0; i < orderedIds.length; i += 1) {
        const raw = await store.get(orderedIds[i])
        if (!raw) continue
        const item = withItemDefaults(raw)
        if (inScope(item, category, folderId) && item.order_index !== i) {
            await store.put({ ...item, order_index: i })
        }
    }
    await tx.done
}

export async function mergeImportedItems(
    incoming: WatchlistItem[],
): Promise<MergeResult> {
    const db = await getDatabase()
    const tx = db.transaction(STORES, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const existingItems = (await store.getAll()).map(withItemDefaults)
    const existingById = new Map(existingItems.map((item) => [item.id, item]))
    const folders = await knownFolderIds(tx)
    const touched = new Map<string, { category: Category; folderId: string | null }>()
    const counters = new Map<string, number>()

    const touch = (category: Category, folderId: string | null) => {
        touched.set(`${category}|${folderId ?? ''}`, { category, folderId })
    }

    let added = 0
    let updated = 0

    for (const raw of incoming) {
        const item = withItemDefaults(raw)
        const folderId = resolveFolderId(item.folder_id ?? null, folders)
        const existing = existingById.get(item.id)
        if (!existing) {
            await appendToEndOfScope(tx, { ...item, folder_id: folderId }, counters)
            touch(item.category, folderId)
            added += 1
            continue
        }
        const moved =
            existing.category !== item.category ||
            (existing.folder_id ?? null) !== folderId
        const merged: WatchlistItem = {
            ...item,
            folder_id: folderId,
            created_at: existing.created_at,
            order_index: moved ? 0 : existing.order_index,
        }
        if (moved) {
            await appendToEndOfScope(tx, merged, counters)
        } else {
            await store.put(merged)
        }
        touch(existing.category, existing.folder_id ?? null)
        touch(item.category, folderId)
        updated += 1
    }

    for (const scope of touched.values()) {
        await renumberScope(tx, await itemsInScope(tx, scope.category, scope.folderId))
    }
    await tx.done
    return { added, updated }
}

export async function getFoldersByCategory(category: Category): Promise<WatchlistFolder[]> {
    const db = await getDatabase()
    const folders = await db.getAllFromIndex(FOLDER_STORE_NAME, 'by_category', category)
    return folders.sort(
        (a, b) => a.order_index - b.order_index || a.created_at - b.created_at,
    )
}

export async function getAllFolders(): Promise<WatchlistFolder[]> {
    const db = await getDatabase()
    return db.getAll(FOLDER_STORE_NAME)
}

export async function getFolder(id: string): Promise<WatchlistFolder | null> {
    const db = await getDatabase()
    return (await db.get(FOLDER_STORE_NAME, id)) ?? null
}

async function foldersInCategory(
    tx: Txn,
    category: Category,
): Promise<WatchlistFolder[]> {
    const folders = await tx
        .objectStore(FOLDER_STORE_NAME)
        .index('by_category')
        .getAll(category)
    return folders.sort(
        (a, b) => a.order_index - b.order_index || a.created_at - b.created_at,
    )
}

async function renumberFolders(tx: Txn, folders: WatchlistFolder[]): Promise<void> {
    const store = tx.objectStore(FOLDER_STORE_NAME)
    for (let i = 0; i < folders.length; i += 1) {
        if (folders[i].order_index !== i) {
            await store.put({ ...folders[i], order_index: i })
        }
    }
}

async function moveItemsIntoFolder(
    tx: Txn,
    folder: WatchlistFolder,
    itemIds: readonly string[],
): Promise<void> {
    const store = tx.objectStore(STORE_NAME)
    const touched = new Map<string, { category: Category; folderId: string | null }>()
    let index = 0
    for (const id of itemIds) {
        const raw = await store.get(id)
        if (!raw) continue
        const item = withItemDefaults(raw)
        if (item.category !== folder.category) continue
        if ((item.folder_id ?? null) === folder.id) continue
        touched.set(`${item.category}|${item.folder_id ?? ''}`, {
            category: item.category,
            folderId: item.folder_id ?? null,
        })
        await store.put({ ...item, folder_id: folder.id, order_index: index })
        index += 1
    }
    for (const scope of touched.values()) {
        await renumberScope(tx, await itemsInScope(tx, scope.category, scope.folderId))
    }
    await renumberScope(tx, await itemsInScope(tx, folder.category, folder.id))
}

export async function addFolder(
    input: FolderInput,
    itemIds: readonly string[] = [],
): Promise<WatchlistFolder> {
    const db = await getDatabase()
    const tx = db.transaction(STORES, 'readwrite')
    const store = tx.objectStore(FOLDER_STORE_NAME)
    const folder: WatchlistFolder = {
        id: uuidv4(),
        name: input.name,
        category: input.category,
        cover_blob: input.cover_blob,
        cover_mime: input.cover_mime,
        order_index: 0,
        created_at: Date.now(),
    }
    const rest = await foldersInCategory(tx, input.category)
    await store.put(folder)
    for (let i = 0; i < rest.length; i += 1) {
        if (rest[i].order_index !== i + 1) {
            await store.put({ ...rest[i], order_index: i + 1 })
        }
    }
    if (itemIds.length > 0) {
        await moveItemsIntoFolder(tx, folder, itemIds)
    }
    await tx.done
    return folder
}

export async function updateFolder(
    id: string,
    input: Omit<FolderInput, 'category'>,
): Promise<WatchlistFolder | null> {
    const db = await getDatabase()
    const tx = db.transaction(STORES, 'readwrite')
    const store = tx.objectStore(FOLDER_STORE_NAME)
    const existing = await store.get(id)
    if (!existing) {
        await tx.done
        return null
    }
    const updated: WatchlistFolder = {
        ...existing,
        name: input.name,
        cover_blob: input.cover_blob,
        cover_mime: input.cover_mime,
    }
    await store.put(updated)
    await tx.done
    return updated
}

export async function addItemsToFolder(
    folderId: string,
    itemIds: readonly string[],
): Promise<void> {
    if (itemIds.length === 0) return
    const db = await getDatabase()
    const tx = db.transaction(STORES, 'readwrite')
    const folder = await tx.objectStore(FOLDER_STORE_NAME).get(folderId)
    if (!folder) {
        await tx.done
        return
    }
    await moveItemsIntoFolder(tx, folder, itemIds)
    await tx.done
}

export async function removeItemsFromFolder(ids: readonly string[]): Promise<void> {
    if (ids.length === 0) return
    const db = await getDatabase()
    const tx = db.transaction(STORES, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const touched = new Map<string, { category: Category; folderId: string | null }>()
    for (const id of ids) {
        const raw = await store.get(id)
        if (!raw) continue
        const item = withItemDefaults(raw)
        if (!item.folder_id) continue
        touched.set(`${item.category}|${item.folder_id}`, {
            category: item.category,
            folderId: item.folder_id,
        })
        await appendToEndOfScope(
            tx,
            { ...item, folder_id: null },
            new Map<string, number>(),
        )
    }
    for (const scope of touched.values()) {
        await renumberScope(tx, await itemsInScope(tx, scope.category, scope.folderId))
    }
    await tx.done
}

export async function deleteFolders(ids: readonly string[]): Promise<void> {
    if (ids.length === 0) return
    const db = await getDatabase()
    const tx = db.transaction(STORES, 'readwrite')
    const folderStore = tx.objectStore(FOLDER_STORE_NAME)
    const itemStore = tx.objectStore(STORE_NAME)
    const touchedCategories = new Set<Category>()
    for (const id of ids) {
        const folder = await folderStore.get(id)
        if (!folder) continue
        const items = (await itemStore.index('by_folder').getAll(id)).map(withItemDefaults)
        await folderStore.delete(id)
        touchedCategories.add(folder.category)
        const root = await itemsInScope(tx, folder.category, null)
        let next = root.length
        for (const item of items.sort(
            (a, b) => a.order_index - b.order_index || a.created_at - b.created_at,
        )) {
            await itemStore.put({ ...item, folder_id: null, order_index: next })
            next += 1
        }
        await renumberScope(tx, await itemsInScope(tx, folder.category, null))
    }
    for (const category of touchedCategories) {
        await renumberFolders(tx, await foldersInCategory(tx, category))
    }
    await tx.done
}

export async function saveFolderOrder(
    category: Category,
    orderedIds: readonly string[],
): Promise<void> {
    const db = await getDatabase()
    const tx = db.transaction(STORES, 'readwrite')
    const store = tx.objectStore(FOLDER_STORE_NAME)
    for (let i = 0; i < orderedIds.length; i += 1) {
        const folder = await store.get(orderedIds[i])
        if (folder && folder.category === category && folder.order_index !== i) {
            await store.put({ ...folder, order_index: i })
        }
    }
    await tx.done
}

export async function mergeImportedFolders(
    incoming: WatchlistFolder[],
): Promise<MergeResult> {
    const db = await getDatabase()
    const tx = db.transaction(STORES, 'readwrite')
    const store = tx.objectStore(FOLDER_STORE_NAME)
    const existingFolders = await store.getAll()
    const existingById = new Map(existingFolders.map((folder) => [folder.id, folder]))
    const touched = new Set<Category>()
    const counters = new Map<Category, number>()

    const endOf = async (category: Category): Promise<number> => {
        const cached = counters.get(category)
        if (cached !== undefined) {
            counters.set(category, cached + 1)
            return cached
        }
        const folders = await foldersInCategory(tx, category)
        const next = folders.length === 0 ? 0 : folders[folders.length - 1].order_index + 1
        counters.set(category, next + 1)
        return next
    }

    let added = 0
    let updated = 0
    for (const folder of incoming) {
        const existing = existingById.get(folder.id)
        if (!existing) {
            await store.put({ ...folder, order_index: await endOf(folder.category) })
            touched.add(folder.category)
            added += 1
            continue
        }
        const moved = existing.category !== folder.category
        await store.put({
            ...folder,
            created_at: existing.created_at,
            order_index: moved ? await endOf(folder.category) : existing.order_index,
        })
        touched.add(existing.category)
        touched.add(folder.category)
        updated += 1
    }
    for (const category of touched) {
        await renumberFolders(tx, await foldersInCategory(tx, category))
    }
    await tx.done
    return { added, updated }
}
