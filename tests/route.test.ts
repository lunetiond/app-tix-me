import { describe, expect, it } from 'vitest'
import {
    DEFAULT_ROUTE,
    parseHash,
    routeToHash,
} from '../src/hooks/use-hash-route'

describe('parseHash', () => {
    it('menerima ketiga kategori sah', () => {
        expect(parseHash('#/movie')).toEqual({
            view: 'category',
            category: 'movie',
            folderId: null,
        })
        expect(parseHash('#/series')).toEqual({
            view: 'category',
            category: 'series',
            folderId: null,
        })
        expect(parseHash('#/anime')).toEqual({
            view: 'category',
            category: 'anime',
            folderId: null,
        })
    })

    it('menerima route pencarian, folder, dan settings', () => {
        expect(parseHash('#/movie/search')).toEqual({
            view: 'search',
            category: 'movie',
            folderId: null,
        })
        expect(parseHash('#/series/folders/folder-1')).toEqual({
            view: 'category',
            category: 'series',
            folderId: 'folder-1',
        })
        expect(parseHash('#/settings')).toEqual({
            view: 'settings',
            category: 'movie',
            folderId: null,
        })
    })

    it('menolak route tidak valid', () => {
        expect(parseHash('')).toBeNull()
        expect(parseHash('#/')).toBeNull()
        expect(parseHash('#/unknown')).toBeNull()
        expect(parseHash('#/movie/lune')).toBeNull()
        expect(parseHash('#/MOVIE')).toBeNull()
        expect(parseHash('movie')).toBeNull()
        expect(parseHash('#/movie/extra/path')).toBeNull()
        expect(parseHash('#/movie/folders/')).toBeNull()
        expect(parseHash('#/movie/folders/a/b')).toBeNull()
    })
})

describe('routeToHash', () => {
    it('menghasilkan hash kanonis', () => {
        expect(routeToHash({ view: 'category', category: 'anime', folderId: null })).toBe(
            '#/anime',
        )
        expect(routeToHash(DEFAULT_ROUTE)).toBe('#/movie')
    })

    it('membangun hash pencarian, folder, dan settings', () => {
        expect(routeToHash({ view: 'search', category: 'movie', folderId: null })).toBe(
            '#/movie/search',
        )
        expect(
            routeToHash({ view: 'category', category: 'movie', folderId: 'folder-1' }),
        ).toBe('#/movie/folders/folder-1')
        expect(routeToHash({ view: 'settings', category: 'anime', folderId: null })).toBe(
            '#/settings',
        )
    })

    it('default route adalah kategori movie', () => {
        expect(DEFAULT_ROUTE.category).toBe('movie')
        expect(DEFAULT_ROUTE.view).toBe('category')
        expect(DEFAULT_ROUTE.folderId).toBeNull()
    })
})
