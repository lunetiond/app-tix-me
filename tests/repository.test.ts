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

async function titles(category: 'movie' | 'series' | 'anime' = 'movie') {
    const items = await repo.getByCategory(category)
    return items.map((item) => item.title)
}

describe('repository : tambah dan urutan', () => {
    it('item baru masuk di akhir kategori dengan order tanpa celah', async () => {
        await repo.addItem(input('A'))
        await repo.addItem(input('B'))
        await repo.addItem(input('C'))
        const items = await repo.getByCategory('movie')
        expect(items.map((item) => item.order_index)).toEqual([0, 1, 2])
        expect(await titles()).toEqual(['A', 'B', 'C'])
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
})

describe('repository : edit', () => {
    it('edit tanpa pindah kategori mempertahankan posisi dan created_at', async () => {
        const first = await repo.addItem(input('A'))
        await repo.addItem(input('B'))
        const updated = await repo.updateItem(first.id, { ...input('A2'), rating: 9 })
        expect(updated?.order_index).toBe(0)
        expect(updated?.created_at).toBe(first.created_at)
        expect(updated?.id).toBe(first.id)
        expect(await titles()).toEqual(['A2', 'B'])
    })

    it('edit pindah kategori memindah ke akhir dan menormalisasi kategori lama', async () => {
        const a = await repo.addItem(input('A'))
        await repo.addItem(input('B'))
        await repo.addItem(input('C'))
        await repo.addItem(input('S1', 'series'))
        await repo.updateItem(a.id, input('A', 'series'))
        expect(await titles('movie')).toEqual(['B', 'C'])
        expect(await titles('series')).toEqual(['S1', 'A'])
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
        expect(items[0].title).toBe('Updated')
        expect(items[0].order_index).toBe(0)
        expect(items[0].created_at).toBe(existing.created_at)
    })

    it('id sama yang pindah kategori masuk ke akhir kategori baru', async () => {
        const existing = await repo.addItem(input('Mover'))
        await repo.addItem(input('Stayer'))
        await repo.addItem(input('Series One', 'series'))
        await repo.mergeImportedItems([imported({ id: existing.id, category: 'series' })])
        expect(await titles('movie')).toEqual(['Stayer'])
        expect(await titles('series')).toEqual(['Series One', 'Imported'])
    })
})