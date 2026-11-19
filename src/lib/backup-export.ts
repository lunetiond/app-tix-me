import { getAllItems } from '../db/watchlist-repository'
import { backupFilename, downloadBlob } from './download'
import type { WatchlistItem } from '../types/watchlist'

export const BACKUP_APP_NAME = 'personal-cinema'
export const BACKUP_SCHEMA_VERSION = 1

export interface BackupManifestItem {
    id: string
    title: string
    category: string
    rating: number
    cover_mime: string
    cover_file: string | null
    order_index: number
    created_at: number
}

export interface BackupManifest {
    app: string
    schema_version: number
    exported_at: number
    items: BackupManifestItem[]
}

export function coverExtension(mime: string): string {
    return mime === 'image/webp' ? 'webp' : 'jpg'
}

export async function exportBackup(): Promise<number> {
    const items = await getAllItems()
    const { default: JSZip } = await import('jszip')
    const zip = new JSZip()

    const manifest: BackupManifest = {
        app: BACKUP_APP_NAME,
        schema_version: BACKUP_SCHEMA_VERSION,
        exported_at: Date.now(),
        items: items.map((item: WatchlistItem) => ({
            id: item.id,
            title: item.title,
            category: item.category,
            rating: item.rating,
            cover_mime: item.cover_mime,
            cover_file: item.cover_blob
                ? `covers/${item.id}.${coverExtension(item.cover_mime)}`
                : null,
            order_index: item.order_index,
            created_at: item.created_at,
        })),
    }

    zip.file('database.json', JSON.stringify(manifest, null, 2), {
        compression: 'DEFLATE',
    })

    for (const item of items) {
        if (item.cover_blob) {
            zip.file(`covers/${item.id}.${coverExtension(item.cover_mime)}`, item.cover_blob, {
                compression: 'STORE',
            })
        }
    }

    const blob = await zip.generateAsync({ type: 'blob' })
    downloadBlob(blob, backupFilename())
    return items.length
}