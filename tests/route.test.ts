import { describe, expect, it } from 'vitest'
import {
    DEFAULT_ROUTE,
    parseHash,
    routeToHash,
} from '../src/hooks/use-hash-route'

describe('parseHash', () => {
    it('menerima ketiga kategori sah', () => {
        expect(parseHash('#/movie')).toEqual({ category: 'movie' })
        expect(parseHash('#/series')).toEqual({ category: 'series' })
        expect(parseHash('#/anime')).toEqual({ category: 'anime' })
    })

    it('menolak route tidak valid', () => {
        expect(parseHash('')).toBeNull()
        expect(parseHash('#/')).toBeNull()
        expect(parseHash('#/unknown')).toBeNull()
        expect(parseHash('#/movie/lune')).toBeNull()
        expect(parseHash('#/MOVIE')).toBeNull()
        expect(parseHash('movie')).toBeNull()
        expect(parseHash('#/movie/extra/path')).toBeNull()
    })
})

describe('routeToHash', () => {
    it('menghasilkan hash kanonis', () => {
        expect(routeToHash({ category: 'anime' })).toBe('#/anime')
        expect(routeToHash(DEFAULT_ROUTE)).toBe('#/movie')
    })

    it('default route adalah movie', () => {
        expect(DEFAULT_ROUTE.category).toBe('movie')
    })
})