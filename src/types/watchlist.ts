export const CATEGORIES = ['movie', 'series', 'anime'] as const
export type Category = (typeof CATEGORIES)[number]

export const CATEGORY_LABELS: Record<Category, string> = {
    movie: 'Movie',
    series: 'Series',
    anime: 'Anime',
}

export interface WatchlistItem {
    id: string
    title: string
    category: Category
    rating: number
    cover_blob: Blob | null
    cover_mime: string
    order_index: number
    created_at: number
}

export function isCategory(value: unknown): value is Category {
    return (
        typeof value === 'string' && (CATEGORIES as readonly string[]).includes(value)
    )
}

export function isRating(value: unknown): value is number {
    if (typeof value !== 'number' || !Number.isFinite(value)) return false
    if (value < 1 || value > 10) return false
    return Math.abs(value * 10 - Math.round(value * 10)) < 1e-9
}

export function normalizeTitle(raw: string): string {
    return raw.trim().replace(/\s+/g, ' ')
}

export function validateTitle(raw: string): string | null {
    const title = normalizeTitle(raw)
    if (title.length === 0) return 'Title is required.'
    if (title.length > 100) return 'Title must be 100 characters or fewer.'
    return null
}

export function validateRating(value: number): string | null {
    if (!isRating(value)) return 'Rating must be between 1 and 10 with one decimal.'
    return null
}

export function formatRating(value: number): string {
    return value.toFixed(1)
}