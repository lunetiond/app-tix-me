import { describe, expect, it } from 'vitest'
import {
    episodeProgress,
    isEpisodeComplete,
    normalizeEpisodeCount,
    normalizeWatchedEpisodes,
    validateTotalEpisodes,
    watchedCount,
    type WatchlistItem,
} from '../src/types/watchlist'

function item(overrides: Partial<WatchlistItem> = {}): WatchlistItem {
    return {
        id: 'item-1',
        title: 'Tracker',
        category: 'series',
        rating: 8,
        cover_blob: null,
        cover_mime: '',
        order_index: 0,
        created_at: 1000,
        folder_id: null,
        total_episodes: 12,
        watched_episodes: [],
        ...overrides,
    }
}

describe('normalisasi episode', () => {
    it('membuang nilai ganda, tidak sah, dan di luar total', () => {
        expect(normalizeWatchedEpisodes([3, 1, 3, 15, 0, -1, 2.5], 12)).toEqual([1, 3])
    })

    it('mengosongkan daftar ketika total episode nol', () => {
        expect(normalizeWatchedEpisodes([1, 2], 0)).toEqual([])
    })

    it('membatasi jumlah episode ke rentang wajar', () => {
        expect(normalizeEpisodeCount(5000)).toBe(999)
        expect(normalizeEpisodeCount(-4)).toBe(0)
        expect(normalizeEpisodeCount(12.4)).toBe(12)
        expect(normalizeEpisodeCount(Number.NaN)).toBe(0)
    })
})

describe('status episode', () => {
    it('menghitung jumlah tayangan dan progres', () => {
        const tracked = item({ watched_episodes: [1, 2, 3] })
        expect(watchedCount(tracked)).toBe(3)
        expect(episodeProgress(tracked)).toBeCloseTo(0.25)
        expect(isEpisodeComplete(tracked)).toBe(false)
    })

    it('menandai selesai ketika semua episode ditonton', () => {
        const done = item({
            total_episodes: 3,
            watched_episodes: [1, 2, 3],
        })
        expect(isEpisodeComplete(done)).toBe(true)
        expect(episodeProgress(done)).toBe(1)
    })

    it('item tanpa data episode tidak dianggap selesai', () => {
        const plain = item({ total_episodes: 0, watched_episodes: [] })
        expect(isEpisodeComplete(plain)).toBe(false)
        expect(episodeProgress(plain)).toBe(0)
    })
})

describe('validasi jumlah episode', () => {
    it('menerima bilangan bulat 1 sampai 999', () => {
        expect(validateTotalEpisodes(1)).toBeNull()
        expect(validateTotalEpisodes(999)).toBeNull()
    })

    it('menolak nol, pecahan, dan nilai berlebih', () => {
        expect(validateTotalEpisodes(0)).not.toBeNull()
        expect(validateTotalEpisodes(12.5)).not.toBeNull()
        expect(validateTotalEpisodes(1000)).not.toBeNull()
    })
})
