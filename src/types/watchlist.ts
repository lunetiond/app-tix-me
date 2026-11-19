export const CATEGORIES = ['movie', 'series', 'anime'] as const
export type Category = (typeof CATEGORIES)[number]

export const CATEGORY_LABELS: Record<Category, string> = {
    movie: 'Movie',
    series: 'Series',
    anime: 'Anime',
}

export const MAX_EPISODES = 999

export interface WatchlistItem {
    id: string
    title: string
    category: Category
    rating: number
    cover_blob: Blob | null
    cover_mime: string
    order_index: number
    created_at: number
    folder_id: string | null
    total_episodes: number
    watched_episodes: number[]
}

export interface WatchlistFolder {
    id: string
    name: string
    category: Category
    cover_blob: Blob | null
    cover_mime: string
    order_index: number
    created_at: number
}

export function usesEpisodes(category: Category): boolean {
    return category === 'series' || category === 'anime'
}

export function normalizeEpisodeCount(value: number): number {
    if (!Number.isFinite(value)) return 0
    return Math.min(MAX_EPISODES, Math.max(0, Math.round(value)))
}

export function normalizeWatchedEpisodes(
    watched: readonly number[],
    totalEpisodes: number,
): number[] {
    if (totalEpisodes <= 0) return []
    const unique = new Set<number>()
    for (const value of watched) {
        if (!Number.isInteger(value) || value < 1 || value > totalEpisodes) continue
        unique.add(value)
    }
    return [...unique].sort((a, b) => a - b)
}

export function watchedCount(item: WatchlistItem): number {
    return normalizeWatchedEpisodes(item.watched_episodes, item.total_episodes).length
}

export function isEpisodeComplete(item: WatchlistItem): boolean {
    return item.total_episodes > 0 && watchedCount(item) >= item.total_episodes
}

export function episodeProgress(item: WatchlistItem): number {
    if (item.total_episodes <= 0) return 0
    return Math.min(1, watchedCount(item) / item.total_episodes)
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

export function validateTotalEpisodes(value: number): string | null {
    if (!Number.isInteger(value)) return 'Episodes must be a whole number.'
    if (value < 1 || value > MAX_EPISODES) {
        return `Episodes must be between 1 and ${MAX_EPISODES}.`
    }
    return null
}

export function validateFolderName(raw: string): string | null {
    const name = normalizeTitle(raw)
    if (name.length === 0) return 'Folder name is required.'
    if (name.length > 60) return 'Folder name must be 60 characters or fewer.'
    return null
}

export function formatRating(value: number): string {
    return value.toFixed(1)
}