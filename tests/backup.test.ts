import { beforeEach, describe, expect, it, vi } from 'vitest'
import { IDBFactory } from 'fake-indexeddb'
import { Blob as NodeBlob } from 'node:buffer'
import JSZip from 'jszip'

globalThis.Blob = NodeBlob as unknown as typeof Blob

type BackupModule = typeof import('../src/lib/backup-import')
type Repo = typeof import('../src/db/watchlist-repository')

let backup: BackupModule
let repo: Repo

beforeEach(async () => {
    vi.resetModules()
    globalThis.indexedDB = new IDBFactory()
    backup = await import('../src/lib/backup-import')
    repo = await import('../src/db/watchlist-repository')
})

const WEBP_BYTES = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56,
    0x50, 0x38, 0x20, 0x00, 0x00, 0x00, 0x00,
])

function manifestItem(overrides: Record<string, unknown> = {}) {
    return {
        id: '11111111-1111-4111-8111-111111111111',
        title: 'Backup Movie',
        category: 'movie',
        rating: 8.5,
        cover_mime: '',
        cover_file: null,
        order_index: 0,
        created_at: 1700000000000,
        ...overrides,
    }
}

function manifest(items: unknown[]) {
    return {
        app: 'personal-cinema',
        schema_version: 1,
        exported_at: 1700000000000,
        items,
    }
}

async function zipFile(build: (zip: JSZip) => void): Promise<File> {
    const zip = new JSZip()
    build(zip)
    const bytes = await zip.generateAsync({ type: 'uint8array' })
    return new File([bytes.slice().buffer as ArrayBuffer], 'backup.zip', {
        type: 'application/zip',
    })
}

function validZip(withCover = false) {
    return zipFile((zip) => {
        const item = manifestItem(
            withCover
                ? { cover_mime: 'image/webp', cover_file: 'covers/11111111-1111-4111-8111-111111111111.webp' }
                : {},
        )
        zip.file('database.json', JSON.stringify(manifest([item])))
        if (withCover) {
            zip.file('covers/11111111-1111-4111-8111-111111111111.webp', WEBP_BYTES)
        }
    })
}

describe('import backup : arsip sah', () => {
    it('import ke database kosong menambahkan item', async () => {
        const summary = await backup.importBackup(await validZip())
        expect(summary.added).toBe(1)
        expect(summary.updated).toBe(0)
        const items = await repo.getAllItems()
        expect(items[0].title).toBe('Backup Movie')
        expect(items[0].cover_blob).toBeNull()
    })

    it('cover webp tervalidasi dan tersimpan sebagai blob', async () => {
        await backup.importBackup(await validZip(true))
        const items = await repo.getAllItems()
        expect(items[0].cover_blob).toBeInstanceOf(Blob)
        expect(items[0].cover_mime).toBe('image/webp')
    })

    it('import ke database berisi memperbarui id yang sama', async () => {
        const existing = await repo.addItem({
            title: 'Old Title',
            category: 'movie',
            rating: 5,
            cover_blob: null,
            cover_mime: '',
        })
        const file = await zipFile((zip) => {
            zip.file(
                'database.json',
                JSON.stringify(manifest([manifestItem({ id: existing.id, title: 'New Title' })])),
            )
        })
        const summary = await backup.importBackup(file)
        expect(summary.added).toBe(0)
        expect(summary.updated).toBe(1)
        const items = await repo.getAllItems()
        expect(items).toHaveLength(1)
        expect(items[0].title).toBe('New Title')
    })

    it('cover tak terpakai dilewati dengan peringatan', async () => {
        const file = await zipFile((zip) => {
            zip.file('database.json', JSON.stringify(manifest([manifestItem()])))
            zip.file('covers/99999999-9999-4999-8999-999999999999.webp', WEBP_BYTES)
        })
        const summary = await backup.importBackup(file)
        expect(summary.skipped).toBe(1)
        expect(summary.warnings.length).toBe(1)
    })
})

describe('import backup : penolakan aman', () => {
    it('zip rusak ditolak tanpa mengubah data', async () => {
        await repo.addItem({
            title: 'Safe',
            category: 'movie',
            rating: 6,
            cover_blob: null,
            cover_mime: '',
        })
        const bad = new File([new Uint8Array([1, 2, 3, 4])], 'bad.zip')
        await expect(backup.importBackup(bad)).rejects.toThrow()
        expect(await repo.getAllItems()).toHaveLength(1)
    })

    it('arsip tanpa database.json ditolak', async () => {
        const file = await zipFile((zip) => {
            zip.file('other.txt', 'hello')
        })
        await expect(backup.importBackup(file)).rejects.toThrow(/database\.json/)
    })

    it('schema_version tidak dikenal ditolak', async () => {
        const file = await zipFile((zip) => {
            zip.file(
                'database.json',
                JSON.stringify({ ...manifest([manifestItem()]), schema_version: 99 }),
            )
        })
        await expect(backup.importBackup(file)).rejects.toThrow(/version/)
    })

    it('path traversal ditolak', async () => {
        const file = await zipFile((zip) => {
            zip.file('database.json', JSON.stringify(manifest([manifestItem()])))
            zip.file('../evil.txt', 'boo')
        })
        await expect(backup.importBackup(file)).rejects.toThrow(/unexpected file/)
    })

    it('cover yang dirujuk tetapi hilang ditolak', async () => {
        const file = await zipFile((zip) => {
            zip.file(
                'database.json',
                JSON.stringify(
                    manifest([
                        manifestItem({
                            cover_mime: 'image/webp',
                            cover_file: 'covers/11111111-1111-4111-8111-111111111111.webp',
                        }),
                    ]),
                ),
            )
        })
        await expect(backup.importBackup(file)).rejects.toThrow(/missing/)
    })

    it('rating di luar rentang ditolak', async () => {
        const file = await zipFile((zip) => {
            zip.file('database.json', JSON.stringify(manifest([manifestItem({ rating: 11 })])))
        })
        await expect(backup.importBackup(file)).rejects.toThrow(/rating/)
    })

    it('isi gambar palsu (magic bytes salah) ditolak', async () => {
        const file = await zipFile((zip) => {
            zip.file(
                'database.json',
                JSON.stringify(
                    manifest([
                        manifestItem({
                            cover_mime: 'image/webp',
                            cover_file: 'covers/11111111-1111-4111-8111-111111111111.webp',
                        }),
                    ]),
                ),
            )
            zip.file(
                'covers/11111111-1111-4111-8111-111111111111.webp',
                new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]),
            )
        })
        await expect(backup.importBackup(file)).rejects.toThrow(/not a valid/)
    })

    it('manifest kosong ditolak', async () => {
        const file = await zipFile((zip) => {
            zip.file('database.json', JSON.stringify(manifest([])))
        })
        await expect(backup.importBackup(file)).rejects.toThrow(/no items/)
    })
})