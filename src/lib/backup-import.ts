import type JSZip from 'jszip'
import {
    mergeImportedFolders,
    mergeImportedItems,
    type MergeResult,
} from '../db/watchlist-repository'
import {
    isCategory,
    isRating,
    MAX_EPISODES,
    normalizeTitle,
    normalizeWatchedEpisodes,
    type WatchlistFolder,
    type WatchlistItem,
} from '../types/watchlist'
import {
    BACKUP_LEGACY_SCHEMA_VERSION,
    BACKUP_SCHEMA_VERSION,
    type BackupManifest,
} from './backup-export'

export const MAX_ARCHIVE_BYTES = 60 * 1024 * 1024
export const MAX_ENTRIES = 5000
export const MAX_ITEMS = 5000
export const MAX_FOLDERS = 1000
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
    folders_added: number
    folders_updated: number
}

export interface ParsedBackup {
    items: WatchlistItem[]
    folders: WatchlistFolder[]
    skipped: number
    warnings: string[]
}

function isSafeCoverPath(path: string): boolean {
    if (path.includes('..') || path.startsWith('/') || path.includes('\\')) return false
    return /^(covers|folders)\/[A-Za-z0-9-]+\.(webp|jpg|jpeg)$/.test(path)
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

function validateCoverMeta(
    label: string,
    coverFile: unknown,
    coverMime: unknown,
): { coverFile: string | null; coverMime: string } {
    if (coverFile !== null && coverFile !== undefined && typeof coverFile !== 'string') {
        throw new Error(`${label} has an invalid cover file reference.`)
    }
    if (coverMime !== '' && coverMime !== 'image/webp' && coverMime !== 'image/jpeg') {
        throw new Error(`${label} has an unsupported cover type.`)
    }
    const file = typeof coverFile === 'string' ? coverFile : null
    const mime = coverMime as string
    if ((file === null) !== (mime === '')) {
        throw new Error(`${label} has inconsistent cover metadata.`)
    }
    if (file !== null && !isSafeCoverPath(file)) {
        throw new Error(`${label} points to an unsafe cover path.`)
    }
    return { coverFile: file, coverMime: mime }
}

function validateManifest(raw: unknown): BackupManifest {
    if (typeof raw !== 'object' || raw === null) {
        throw new Error('The backup manifest is not valid JSON.')
    }
    const manifest = raw as Partial<BackupManifest>
    if (typeof manifest.app !== 'string' || manifest.app.length === 0) {
        throw new Error('The backup manifest is missing the app name.')
    }
    if (
        manifest.schema_version !== BACKUP_SCHEMA_VERSION &&
        manifest.schema_version !== BACKUP_LEGACY_SCHEMA_VERSION
    ) {
        throw new Error(
            `Unsupported backup version ${String(manifest.schema_version)}. This app reads versions ${BACKUP_LEGACY_SCHEMA_VERSION} and ${BACKUP_SCHEMA_VERSION}.`,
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
    if (manifest.folders !== undefined && !Array.isArray(manifest.folders)) {
        throw new Error('The backup manifest has an invalid folder list.')
    }
    if (Array.isArray(manifest.folders) && manifest.folders.length > MAX_FOLDERS) {
        throw new Error('The backup contains too many folders.')
    }
    return {
        ...(manifest as BackupManifest),
        folders: Array.isArray(manifest.folders) ? manifest.folders : [],
    }
}

function validateFolderId(label: string, value: unknown): string | null {
    if (value === undefined || value === null) return null
    if (typeof value !== 'string' || value.length === 0 || value.length > 64) {
        throw new Error(`${label} has an invalid folder reference.`)
    }
    return value
}

function validateEpisodes(
    label: string,
    totalRaw: unknown,
    watchedRaw: unknown,
): { total: number; watched: number[] } {
    let total = 0
    if (totalRaw !== undefined && totalRaw !== null) {
        if (
            typeof totalRaw !== 'number' ||
            !Number.isInteger(totalRaw) ||
            totalRaw < 0 ||
            totalRaw > MAX_EPISODES
        ) {
            throw new Error(`${label} has an invalid episode count.`)
        }
        total = totalRaw
    }
    let watched: number[] = []
    if (watchedRaw !== undefined && watchedRaw !== null) {
        if (!Array.isArray(watchedRaw)) {
            throw new Error(`${label} has an invalid watched episode list.`)
        }
        for (const value of watchedRaw) {
            if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
                throw new Error(`${label} has an invalid watched episode entry.`)
            }
        }
        watched = watchedRaw as number[]
    }
    return { total, watched: normalizeWatchedEpisodes(watched, total) }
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
    const cover = validateCoverMeta(label, item.cover_file, item.cover_mime)
    const episodes = validateEpisodes(label, item.total_episodes, item.watched_episodes)
    return {
        id: item.id,
        title: normalizeTitle(item.title),
        category: item.category,
        rating: item.rating,
        cover_blob: null,
        cover_mime: cover.coverMime,
        order_index: item.order_index,
        created_at: item.created_at,
        folder_id: validateFolderId(label, item.folder_id),
        total_episodes: episodes.total,
        watched_episodes: episodes.watched,
    }
}

function validateManifestFolder(raw: unknown, index: number): WatchlistFolder {
    const label = `Folder ${index + 1}`
    if (typeof raw !== 'object' || raw === null) {
        throw new Error(`${label} in the backup is not a valid object.`)
    }
    const folder = raw as Record<string, unknown>
    if (typeof folder.id !== 'string' || folder.id.length === 0 || folder.id.length > 64) {
        throw new Error(`${label} has an invalid id.`)
    }
    if (typeof folder.name !== 'string' || normalizeTitle(folder.name).length === 0) {
        throw new Error(`${label} has an empty name.`)
    }
    if (normalizeTitle(folder.name).length > 60) {
        throw new Error(`${label} has a name longer than 60 characters.`)
    }
    if (!isCategory(folder.category)) {
        throw new Error(`${label} has an unknown category.`)
    }
    if (
        typeof folder.order_index !== 'number' ||
        !Number.isInteger(folder.order_index) ||
        folder.order_index < 0
    ) {
        throw new Error(`${label} has an invalid order index.`)
    }
    if (typeof folder.created_at !== 'number' || !Number.isFinite(folder.created_at)) {
        throw new Error(`${label} has an invalid creation timestamp.`)
    }
    const cover = validateCoverMeta(label, folder.cover_file, folder.cover_mime)
    return {
        id: folder.id,
        name: normalizeTitle(folder.name),
        category: folder.category,
        cover_blob: null,
        cover_mime: cover.coverMime,
        order_index: folder.order_index,
        created_at: folder.created_at,
    }
}

async function readCover(
    label: string,
    path: string,
    mime: string,
    entries: Map<string, JSZip.JSZipObject>,
    budget: { total: number },
): Promise<Blob> {
    const entry = entries.get(path)
    if (!entry) {
        throw new Error(`${label} cover file missing from the backup: ${path}`)
    }
    const ext = path.split('.').pop() ?? ''
    const expectedMime = COVER_MIME_BY_EXT[ext]
    if (expectedMime !== mime) {
        throw new Error(`${label} cover type does not match its file extension: ${path}`)
    }
    const bytes = await entry.async('uint8array')
    budget.total += bytes.length
    if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) {
        throw new Error(`${label} cover file is empty or too large: ${path}`)
    }
    if (budget.total > MAX_TOTAL_EXTRACTED_BYTES) {
        throw new Error('The backup expands to too much data.')
    }
    if (!hasImageMagic(bytes, expectedMime)) {
        throw new Error(`${label} cover file is not a valid ${expectedMime} image: ${path}`)
    }
    return new Blob([bytes.slice().buffer as ArrayBuffer], { type: expectedMime })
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
    if (manifest.items.length === 0 && manifest.folders.length === 0) {
        throw new Error('The backup manifest contains no items.')
    }

    const warnings: string[] = []
    const usedCovers = new Set<string>()
    const budget = { total: 0 }
    const seenIds = new Set<string>()

    const folders: WatchlistFolder[] = []
    for (let i = 0; i < manifest.folders.length; i += 1) {
        const folder = validateManifestFolder(manifest.folders[i], i)
        if (seenIds.has(folder.id)) {
            throw new Error(`The backup contains duplicate ids (${folder.id}).`)
        }
        seenIds.add(folder.id)
        const rawFolder = manifest.folders[i] as unknown as Record<string, unknown>
        const coverFile = rawFolder.cover_file as string | null
        if (coverFile) {
            folder.cover_blob = await readCover(
                `Folder ${i + 1}`,
                coverFile,
                folder.cover_mime,
                coverEntries,
                budget,
            )
            usedCovers.add(coverFile)
        }
        folders.push(folder)
    }

    const items: WatchlistItem[] = []
    for (let i = 0; i < manifest.items.length; i += 1) {
        const item = validateManifestItem(manifest.items[i], i)
        if (seenIds.has(item.id)) {
            throw new Error(`The backup contains duplicate ids (${item.id}).`)
        }
        seenIds.add(item.id)

        const rawItem = manifest.items[i] as unknown as Record<string, unknown>
        const coverFile = rawItem.cover_file as string | null
        if (coverFile) {
            item.cover_blob = await readCover(
                `Item ${i + 1}`,
                coverFile,
                item.cover_mime,
                coverEntries,
                budget,
            )
            usedCovers.add(coverFile)
        }
        items.push(item)
    }

    let skipped = 0
    for (const name of coverEntries.keys()) {
        if (!usedCovers.has(name)) {
            skipped += 1
            warnings.push(`Unused cover ignored: ${name}`)
        }
    }

    return { items, folders, skipped, warnings }
}

export async function importBackup(file: File): Promise<ImportSummary> {
    const parsed = await parseBackup(file)
    const folderResult = await mergeImportedFolders(parsed.folders)
    const merged = await mergeImportedItems(parsed.items)
    return {
        added: merged.added,
        updated: merged.updated,
        skipped: parsed.skipped,
        warnings: parsed.warnings,
        folders_added: folderResult.added,
        folders_updated: folderResult.updated,
    }
}
