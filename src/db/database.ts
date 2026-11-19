import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { WatchlistItem } from '../types/watchlist'

export const DB_NAME = 'personal_cinema_db'
export const DB_VERSION = 2
export const STORE_NAME = 'watchlist_items'

interface PersonalCinemaDB extends DBSchema {
    watchlist_items: {
        key: string
        value: WatchlistItem
        indexes: {
            by_category: string
            by_order: number
        }
    }
}

let dbPromise: Promise<IDBPDatabase<PersonalCinemaDB>> | null = null

export function getDatabase(): Promise<IDBPDatabase<PersonalCinemaDB>> {
    if (!dbPromise) {
        dbPromise = openDB<PersonalCinemaDB>(DB_NAME, DB_VERSION, {
            upgrade(db, oldVersion, _newVersion, transaction) {
                let store
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    store = db.createObjectStore(STORE_NAME, { keyPath: 'id' })
                } else {
                    store = transaction.objectStore(STORE_NAME)
                }
                if (oldVersion < 2) {
                    const legacyNames = store.indexNames as unknown as DOMStringList
                    if (legacyNames.contains('by_category_sub')) {
                        ; (store as unknown as { deleteIndex(name: string): void }).deleteIndex(
                            'by_category_sub',
                        )
                    }
                }
                if (!store.indexNames.contains('by_category')) {
                    store.createIndex('by_category', 'category')
                }
                if (!store.indexNames.contains('by_order')) {
                    store.createIndex('by_order', 'order_index')
                }
            },
            blocked() {
                dbPromise = null
            },
            blocking() {
                void dbPromise?.then((db) => db.close())
                dbPromise = null
            },
            terminated() {
                dbPromise = null
            },
        }).catch((error: unknown) => {
            dbPromise = null
            throw error
        })
    }
    return dbPromise
}

export type StorageErrorKind = 'quota' | 'blocked' | 'unavailable' | 'unknown'

export function classifyStorageError(error: unknown): StorageErrorKind {
    if (error instanceof DOMException) {
        if (error.name === 'QuotaExceededError') return 'quota'
        if (error.name === 'InvalidStateError' || error.name === 'AbortError') {
            return 'unavailable'
        }
    }
    if (error instanceof Error) {
        const message = error.message.toLowerCase()
        if (message.includes('quota')) return 'quota'
        if (message.includes('blocked')) return 'blocked'
        if (message.includes('indexeddb') || message.includes('database')) {
            return 'unavailable'
        }
    }
    return 'unknown'
}

export function storageErrorMessage(error: unknown): string {
    switch (classifyStorageError(error)) {
        case 'quota':
            return 'Storage is full. Delete some items or export a backup, then free up space.'
        case 'blocked':
            return 'The database is blocked by another tab. Close other tabs of this app and try again.'
        case 'unavailable':
            return 'The local database could not be opened. Check that private browsing is off and try again.'
        case 'unknown':
            return 'Something went wrong while saving to local storage. Please try again.'
    }
}