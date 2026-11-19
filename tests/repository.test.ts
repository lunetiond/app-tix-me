import { beforeEach, describe, expect, it, vi } from 'vitest'
import { IDBFactory } from 'fake-indexeddb'
import type { WatchlistItem } from '../src/types/watchlist'

type Repo = typeof import('../src/db/watchlist-repository')

let repo: Repo

beforeEach(async () => {
    vi.resetModules()
    globalThis.indexedDB = new IDBFactory()
    repo = await import('../src/db/watchlist-repository')
})

function input(title: string, category: 'movie' | 'series' | 'anime' = 'movie') {
    return { title, category, rating: 8, cover_blob: null, cover_mime: '' }
}

function folderInput(name: string, category: 'movie' | 'series' | 'anime' = 'movie') {
    return { name, category, cover_blob: null, cover_mime: '' }
}

async function titles(category: 'movie' | 'series' | 'anime' = 'movie') {
    const items = await repo.getByCategory(category)
    return items.map((item) => item.title)
}

async function rootTitles(category: 'movie' | 'series' | 'anime' = 'movie') {
    const items = await repo.getByCategory(category, null)
    return items.map((item) => item.title)
}

describe('repository : tambah dan urutan', () => {
    it('item baru masuk di posisi paling atas kategori', async () => {
        await repo.addItem(input('A'))
        await repo.addItem(input('B'))
        await repo.addItem(input('C'))
        const items = await repo.getByCategory('movie')
        expect(items.map((item) => item.title)).toEqual(['C', 'B', 'A'])
        expect(items.map((item) => item.order_index)).toEqual([0, 1, 2])
    })

    it('kategori berbeda tidak saling mengganggu urutan', async () => {
        await repo.addItem(input('Movie 1'))
        await repo.addItem(input('Series 1', 'series'))
        expect((await repo.getByCategory('series'))[0].order_index).toBe(0)
    })

    it('judul sama tetap boleh disimpan', async () => {
        await repo.addItem(input('Same'))
        await repo.addItem(input('Same'))
        expect(await titles()).toEqual(['Same', 'Same'])
    })

    it('item baru mendapat field episode dan folder default', async () => {
        const created = await repo.addItem(input('Movie 1'))
        expect(created.folder_id).toBeNull()
        expect(created.total_episodes).toBe(0)
        expect(created.watched_episodes).toEqual([])
    })
})

describe('repository : edit', () => {
    it('edit tanpa pindah kategori mempertahankan posisi dan created_at', async () => {
        const first = await repo.addItem(input('A'))
        await repo.addItem(input('B'))
        const updated = await repo.updateItem(first.id, { ...input('A2'), rating: 9 })
        expect(await titles()).toEqual(['B', 'A2'])
        expect(updated?.order_index).toBe(1)
        expect(updated?.created_at).toBe(first.created_at)
        expect(updated?.id).toBe(first.id)
    })

    it('edit pindah kategori memindah ke posisi teratas dan menormalisasi kategori lama', async () => {
        const a = await repo.addItem(input('A'))
        await repo.addItem(input('B'))
        await repo.addItem(input('C'))
        await repo.addItem(input('S1', 'series'))
        await repo.updateItem(a.id, input('A', 'series'))
        expect(await titles('movie')).toEqual(['C', 'B'])
        expect(await titles('series')).toEqual(['A', 'S1'])
        expect((await repo.getByCategory('movie')).map((i) => i.order_index)).toEqual([0, 1])
        expect((await repo.getByCategory('series')).map((i) => i.order_index)).toEqual([0, 1])
    })
})

describe('repository : hapus dan simpan urutan', () => {
    it('hapus banyak menormalisasi urutan dalam satu transaksi', async () => {
        const a = await repo.addItem(input('A'))
        const b = await repo.addItem(input('B'))
        await repo.addItem(input('C'))
        await repo.deleteMany([a.id, b.id])
        const items = await repo.getByCategory('movie')
        expect(items.map((i) => i.title)).toEqual(['C'])
        expect(items[0].order_index).toBe(0)
    })

    it('saveOrder menulis urutan baru', async () => {
        const a = await repo.addItem(input('A'))
        const b = await repo.addItem(input('B'))
        const c = await repo.addItem(input('C'))
        await repo.saveOrder('movie', [c.id, a.id, b.id])
        expect(await titles()).toEqual(['C', 'A', 'B'])
    })
})

describe('repository : episode', () => {
    it('setWatchedEpisodes membatasi sesuai total episode', async () => {
        const item = await repo.addItem(input('Series', 'series'))
        await repo.updateItem(item.id, {
            ...input('Series', 'series'),
            total_episodes: 12,
        })
        const updated = await repo.setWatchedEpisodes(item.id, [3, 1, 3, 15])
        expect(updated?.total_episodes).toBe(12)
        expect(updated?.watched_episodes).toEqual([1, 3])
    })

    it('kategori movie mengabaikan data episode', async () => {
        const item = await repo.addItem({
            ...input('Movie'),
            total_episodes: 8,
            watched_episodes: [1, 2],
        })
        expect(item.total_episodes).toBe(0)
        expect(item.watched_episodes).toEqual([])
    })
})

describe('repository : folder', () => {
    it('folder baru masuk di posisi paling atas kategori', async () => {
        await repo.addFolder(folderInput('Season 1'))
        await repo.addFolder(folderInput('Season 2'))
        const folders = await repo.getFoldersByCategory('movie')
        expect(folders.map((folder) => folder.name)).toEqual(['Season 2', 'Season 1'])
        expect(folders.map((folder) => folder.order_index)).toEqual([0, 1])
    })

    it('item terpilih dipindah ke folder dan keluar dari root', async () => {
        const a = await repo.addItem(input('A'))
        await repo.addItem(input('B'))
        const folder = await repo.addFolder(folderInput('Marathon'), [a.id])
        expect(await rootTitles()).toEqual(['B'])
        const folderItems = await repo.getByCategory('movie', folder.id)
        expect(folderItems.map((item) => item.title)).toEqual(['A'])
        expect(folderItems[0].folder_id).toBe(folder.id)
        expect(folderItems[0].order_index).toBe(0)
    })

    it('hapus folder mengembalikan item ke root kategori', async () => {
        const a = await repo.addItem(input('A'))
        await repo.addItem(input('B'))
        const folder = await repo.addFolder(folderInput('Marathon'), [a.id])
        await repo.deleteFolders([folder.id])
        expect(await rootTitles()).toEqual(['B', 'A'])
        const restored = (await repo.getByCategory('movie')).find((item) => item.id === a.id)
        expect(restored?.folder_id).toBeNull()
        expect(await repo.getFoldersByCategory('movie')).toHaveLength(0)
    })

    it('saveOrder hanya mengurutkan item dalam folder yang diminta', async () => {
        const a = await repo.addItem(input('A'))
        const b = await repo.addItem(input('B'))
        const c = await repo.addItem(input('C'))
        const folder = await repo.addFolder(folderInput('Marathon'), [a.id, b.id])
        await repo.saveOrder('movie', [b.id, a.id], folder.id)
        expect((await repo.getByCategory('movie', folder.id)).map((i) => i.title)).toEqual([
            'B',
            'A',
        ])
        expect(await rootTitles()).toEqual(['C'])
        expect((await repo.getByCategory('movie', null))[0].order_index).toBe(0)
        expect(c.folder_id).toBeNull()
    })

    it('saveFolderOrder menyimpan urutan album baru', async () => {
        const first = await repo.addFolder(folderInput('Satu'))
        const second = await repo.addFolder(folderInput('Dua'))
        const third = await repo.addFolder(folderInput('Tiga'))
        await repo.saveFolderOrder('movie', [first.id, third.id, second.id])
        const folders = await repo.getFoldersByCategory('movie')
        expect(folders.map((folder) => folder.name)).toEqual(['Satu', 'Tiga', 'Dua'])
        expect(folders.map((folder) => folder.order_index)).toEqual([0, 1, 2])
    })

    it('addItemsToFolder memindahkan beberapa item sekaligus', async () => {
        const a = await repo.addItem(input('A'))
        const b = await repo.addItem(input('B'))
        await repo.addItem(input('C'))
        const folder = await repo.addFolder(folderInput('Marathon'))
        await repo.addItemsToFolder(folder.id, [a.id, b.id])
        const folderItems = await repo.getByCategory('movie', folder.id)
        expect(folderItems.map((item) => item.title)).toEqual(['A', 'B'])
        expect(folderItems.map((item) => item.order_index)).toEqual([0, 1])
        expect(await rootTitles()).toEqual(['C'])
    })

    it('removeItemsFromFolder mengembalikan item ke root kategori', async () => {
        const a = await repo.addItem(input('A'))
        const b = await repo.addItem(input('B'))
        await repo.addItem(input('C'))
        const folder = await repo.addFolder(folderInput('Marathon'), [a.id, b.id])
        await repo.removeItemsFromFolder([a.id])
        expect((await repo.getByCategory('movie', folder.id)).map((item) => item.title)).toEqual([
            'B',
        ])
        expect(await rootTitles()).toEqual(['C', 'A'])
        const restored = (await repo.getByCategory('movie', null)).find((item) => item.id === a.id)
        expect(restored?.folder_id).toBeNull()
    })
})

describe('repository : merge import', () => {
    function imported(overrides: Partial<WatchlistItem>): WatchlistItem {
        return {
            id: 'id-1',
            title: 'Imported',
            category: 'movie',
            rating: 7,
            cover_blob: null,
            cover_mime: '',
            order_index: 0,
            created_at: 1000,
            folder_id: null,
            total_episodes: 0,
            watched_episodes: [],
            ...overrides,
        }
    }

    it('item baru masuk ke akhir, item lama dipertahankan', async () => {
        await repo.addItem(input('Existing'))
        const result = await repo.mergeImportedItems([imported({ id: 'new-1' })])
        expect(result).toEqual({ added: 1, updated: 0 })
        expect(await titles()).toEqual(['Existing', 'Imported'])
    })

    it('id sama diperbarui tanpa mengubah posisi', async () => {
        const existing = await repo.addItem(input('Old'))
        await repo.addItem(input('Second'))
        const result = await repo.mergeImportedItems([
            imported({ id: existing.id, title: 'Updated', rating: 9 }),
        ])
        expect(result).toEqual({ added: 0, updated: 1 })
        const items = await repo.getByCategory('movie')
        expect(items[0].title).toBe('Second')
        expect(items[1].title).toBe('Updated')
        expect(items[1].order_index).toBe(1)
        expect(items[1].created_at).toBe(existing.created_at)
    })

    it('id sama yang pindah kategori masuk ke akhir kategori baru', async () => {
        const existing = await repo.addItem(input('Mover'))
        await repo.addItem(input('Stayer'))
        await repo.addItem(input('Series One', 'series'))
        await repo.mergeImportedItems([imported({ id: existing.id, category: 'series' })])
        expect(await titles('movie')).toEqual(['Stayer'])
        expect(await titles('series')).toEqual(['Series One', 'Imported'])
    })

    it('folder dari backup dipertahankan dan item asing jatuh ke root', async () => {
        await repo.mergeImportedFolders([
            {
                id: 'folder-1',
                name: 'Backup Folder',
                category: 'movie',
                cover_blob: null,
                cover_mime: '',
                order_index: 0,
                created_at: 900,
            },
        ])
        await repo.mergeImportedItems([
            imported({ id: 'in-folder', folder_id: 'folder-1' }),
            imported({ id: 'orphan', folder_id: 'missing-folder' }),
        ])
        const folderItems = await repo.getByCategory('movie', 'folder-1')
        expect(folderItems.map((item) => item.id)).toEqual(['in-folder'])
        const root = await repo.getByCategory('movie', null)
        expect(root.map((item) => item.id)).toEqual(['orphan'])
    })
})
