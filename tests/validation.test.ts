import { describe, expect, it } from 'vitest'
import {
    isCategory,
    isRating,
    normalizeTitle,
    validateRating,
    validateTitle,
} from '../src/types/watchlist'
import { uuidv4 } from '../src/lib/uuid'

describe('validasi judul', () => {
    it('menolak judul kosong dan hanya spasi', () => {
        expect(validateTitle('')).not.toBeNull()
        expect(validateTitle('   ')).not.toBeNull()
    })

    it('merapikan spasi berlebih', () => {
        expect(normalizeTitle('  spirited   away ')).toBe('spirited away')
    })

    it('menolak judul lebih dari 100 karakter', () => {
        expect(validateTitle('a'.repeat(101))).not.toBeNull()
        expect(validateTitle('a'.repeat(100))).toBeNull()
    })

    it('mengizinkan judul duplikat (tanpa aturan keunikan)', () => {
        expect(validateTitle('Duplicate')).toBeNull()
        expect(validateTitle('Duplicate')).toBeNull()
    })
})

describe('validasi rating', () => {
    it('menerima rentang 1 sampai 10 dengan satu desimal', () => {
        expect(isRating(1)).toBe(true)
        expect(isRating(10)).toBe(true)
        expect(isRating(7.5)).toBe(true)
        expect(isRating(8.3)).toBe(true)
    })

    it('menolak nilai di luar rentang atau lebih dari satu desimal', () => {
        expect(isRating(0.9)).toBe(false)
        expect(isRating(10.1)).toBe(false)
        expect(isRating(7.25)).toBe(false)
        expect(isRating(Number.NaN)).toBe(false)
        expect(isRating('8' as unknown as number)).toBe(false)
    })

    it('validateRating memberi pesan untuk nilai tidak sah', () => {
        expect(validateRating(0)).not.toBeNull()
        expect(validateRating(9.1)).toBeNull()
    })
})

describe('validasi kategori', () => {
    it('hanya menerima movie, series, anime', () => {
        expect(isCategory('movie')).toBe(true)
        expect(isCategory('series')).toBe(true)
        expect(isCategory('anime')).toBe(true)
        expect(isCategory('lune')).toBe(false)
        expect(isCategory('')).toBe(false)
        expect(isCategory(null)).toBe(false)
    })
})

describe('uuid v4', () => {
    it('menghasilkan format uuid v4', () => {
        const value = uuidv4()
        expect(value).toMatch(
            /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
        )
    })

    it('tetap berfungsi tanpa crypto.randomUUID', () => {
        const original = crypto.randomUUID
        // @ts-expect-error
        crypto.randomUUID = undefined
        try {
            const value = uuidv4()
            expect(value).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
        } finally {
            crypto.randomUUID = original
        }
    })
})