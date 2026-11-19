import type JSZip from 'jszip'
import { mergeImportedItems, type MergeResult } from '../db/watchlist-repository'
import {
    isCategory,
    isRating,
    normalizeTitle,
    type WatchlistItem,
} from '../types/watchlist'
import { BACKUP_SCHEMA_VERSION, type BackupManifest } from './backup-export'

export const MAX_ARCHIVE_BYTES = 60 * 1024 * 1024
export const MAX_ENTRIES = 5000
export const MAX_ITEMS = 5000
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024
export const MAX_TOTAL_EXTRACTED_BYTES = 200 * 1024 * 1024

const COVER_MIME_BY_EXT: Record<string, string> = {
    webp: 'image/webp',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
}

export interface ImportSummary extends MergeResult {
    skipped: number
    warnings: string[]
}

export interface ParsedBackup {
    items: WatchlistItem[]
    skipped: number
    warnings: string[]
}

function isSafeCoverPath(path: string): boolean {
    if (path.includes('..') || path.startsWith('/') || path.includes('\\')) return false
    return /^covers\/[A-Za-z0-9-]+\.(webp|jpg|jpeg)$/.test(path)
}

function hasImageMagic(bytes: Uint8Array, mime: string): boolean {
    if (mime === 'image/jpeg') {
        return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    }
    if (mime === 'image/webp') {
        return (
            bytes.length > 12 &&
            bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
            bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
        )
    }
    return false
}

function validateManifest(raw: unknown): BackupManifest {
    if (typeof raw !== 'object' || raw === null) {
        throw new Error('The backup manifest is not valid JSON.')
    }
    const manifest = raw as Partial<BackupManifest>
    if (typeof manifest.app !== 'string' || manifest.app.length === 0) {
        throw new Error('The backup manifest is missing the app name.')
    }
    if (manifest.schema_version !== BACKUP_SCHEMA_VERSION) {
        throw new Error(
            `Unsupported backup version ${String(manifest.schema_version)}. This app reads version ${BACKUP_SCHEMA_VERSION}.`,
        )
    }
    if (typeof manifest.exported_at !== 'number') {
        throw new Error('The backup manifest is missing the export timestamp.')
    }
    if (!Array.isArray(manifest.items)) {
        throw new Error('The backup manifest is missing the item list.')
    }
    if (manifest.items.length > MAX_ITEMS) {
        throw new Error('The backup contains too many items.')
    }
    return manifest as BackupManifest
}

function validateManifestItem(raw: unknown, index: number): WatchlistItem {
    const label = `Item ${index + 1}`
    if (typeof raw !== 'object' || raw === null) {
        throw new Error(`${label} in the backup is not a valid object.`)
    }
    const item = raw as Record<string, unknown>
    if (typeof item.id !== 'string' || item.id.length === 0 || item.id.length > 64) {
        throw new Error(`${label} has an invalid id.`)
    }
    if (typeof item.title !== 'string' || normalizeTitle(item.title).length === 0) {
        throw new Error(`${label} has an empty title.`)
    }
    if (normalizeTitle(item.title).length > 100) {
        throw new Error(`${label} has a title longer than 100 characters.`)
    }
    if (!isCategory(item.category)) {
        throw new Error(`${label} has an unknown category.`)
    }
    if (!isRating(item.rating)) {
        throw new Error(`${label} has a rating outside 1–10.`)
    }
    if (
        typeof item.order_index !== 'number' ||
        !Number.isInteger(item.order_index) ||
        item.order_index < 0
    ) {
        throw new Error(`${label} has an invalid order index.`)
    }
    if (typeof item.created_at !== 'number' || !Number.isFinite(item.created_at)) {
        throw new Error(`${label} has an invalid creation timestamp.`)
    }
    const coverFile = item.cover_file
    const coverMime = item.cover_mime
    if (coverFile !== null && typeof coverFile !== 'string') {
        throw new Error(`${label} has an invalid cover file reference.`)
    }
    if (coverMime !== '' && coverMime !== 'image/webp' && coverMime !== 'image/jpeg') {
        throw new Error(`${label} has an unsupported cover type.`)
    }
    if ((coverFile === null) !== (coverMime === '')) {
        throw new Error(`${label} has inconsistent cover metadata.`)
    }
    if (typeof coverFile === 'string' && !isSafeCoverPath(coverFile)) {
        throw new Error(`${label} points to an unsafe cover path.`)
    }
    return {
        id: item.id,
        title: normalizeTitle(item.title),
        category: item.category,
        rating: item.rating,
        cover_blob: null,
        cover_mime: coverMime,
        order_index: item.order_index,
        created_at: item.created_at,
    }
}

export async function parseBackup(file: File): Promise<ParsedBackup> {
    if (file.size === 0) {
        throw new Error('The backup file is empty.')
    }
    if (file.size > MAX_ARCHIVE_BYTES) {
        throw new Error('The backup file is too large (max 60 MB).')
    }

    const { default: JSZip } = await import('jszip')
    let zip: JSZip
    try {
        zip = await JSZip.loadAsync(file)
    } catch {
        throw new Error('The backup file is not a readable ZIP archive.')
    }

    const entries = Object.values(zip.files)
    if (entries.length > MAX_ENTRIES) {
        throw new Error('The backup archive contains too many entries.')
    }

    const manifestEntry = zip.file('database.json')
    if (!manifestEntry) {
        throw new Error('The backup is missing database.json.')
    }

    const coverEntries = new Map<string, JSZip.JSZipObject>()
    for (const entry of entries) {
        if (entry.dir) continue
        if (entry.name === 'database.json') continue
        if (!isSafeCoverPath(entry.name)) {
            throw new Error(`The backup contains an unexpected file: ${entry.name}`)
        }
        coverEntries.set(entry.name, entry)
    }

    let manifestRaw: unknown
    try {
        manifestRaw = JSON.parse(await manifestEntry.async('string'))
    } catch {
        throw new Error('database.json in the backup is not valid JSON.')
    }
    const manifest = validateManifest(manifestRaw)
    if (manifest.items.length === 0) {
        throw new Error('The backup manifest contains no items.')
    }

    const items: WatchlistItem[] = []
    const usedCovers = new Set<string>()
    let totalExtracted = 0
    const seenIds = new Set<string>()

    for (let i = 0; i < manifest.items.length; i += 1) {
        const item = validateManifestItem(manifest.items[i], i)
        if (seenIds.has(item.id)) {
            throw new Error(`The backup contains duplicate ids (${item.id}).`)
        }
        seenIds.add(item.id)

        const rawItem = manifest.items[i] as unknown as Record<string, unknown>
        const coverFile = rawItem.cover_file as string | null
        if (coverFile) {
            const entry = coverEntries.get(coverFile)
            if (!entry) {
                throw new Error(`Cover file missing from the backup: ${coverFile}`)
            }
            const ext = coverFile.split('.').pop() ?? ''
            const expectedMime = COVER_MIME_BY_EXT[ext]
            if (expectedMime !== item.cover_mime) {
                throw new Error(`Cover type does not match its file extension: ${coverFile}`)
            }
            const bytes = await entry.async('uint8array')
            totalExtracted += bytes.length
            if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) {
                throw new Error(`Cover file is empty or too large: ${coverFile}`)
            }
            if (totalExtracted > MAX_TOTAL_EXTRACTED_BYTES) {
                throw new Error('The backup expands to too much data.')
            }
            if (!hasImageMagic(bytes, expectedMime)) {
                throw new Error(`Cover file is not a valid ${expectedMime} image: ${coverFile}`)
            }
            item.cover_blob = new Blob([bytes.slice().buffer as ArrayBuffer], {
                type: expectedMime,
            })
            usedCovers.add(coverFile)
        }
        items.push(item)
    }

    const warnings: string[] = []
    let skipped = 0
    for (const name of coverEntries.keys()) {
        if (!usedCovers.has(name)) {
            skipped += 1
            warnings.push(`Unused cover ignored: ${name}`)
        }
    }

    return { items, skipped, warnings }
}

export async function importBackup(file: File): Promise<ImportSummary> {
    const parsed = await parseBackup(file)
    const merged = await mergeImportedItems(parsed.items)
    return {
        added: merged.added,
        updated: merged.updated,
        skipped: parsed.skipped,
        warnings: parsed.warnings,
    }
}