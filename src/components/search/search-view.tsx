import { useMemo, useRef, useState } from 'react'
import { PosterGrid } from '../watchlist/poster-grid'
import { PosterCardVisual } from '../watchlist/poster-card'
import { CATEGORY_LABELS, normalizeTitle, type Category, type WatchlistItem } from '../../types/watchlist'
import styles from './search-view.module.css'

interface SearchViewProps {
    category: Category
    items: WatchlistItem[]
    onBack: () => void
    onPreview: (item: WatchlistItem) => void
}

export function SearchView({ category, items, onBack, onPreview }: SearchViewProps) {
    const [query, setQuery] = useState('')
    const inputRef = useRef<HTMLInputElement>(null)
    const trimmed = normalizeTitle(query).toLowerCase()

    const results = useMemo(() => {
        if (trimmed.length === 0) return []
        return items.filter((item) => item.title.toLowerCase().includes(trimmed))
    }, [items, trimmed])

    return (
        <div className={styles.root}>
            <header className={styles.header}>
                <button
                    type="button"
                    className={styles.iconButton}
                    aria-label="Back to category"
                    onClick={onBack}
                >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                            d="M14.5 5L8 12l6.5 7"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>
                </button>
                <div className={styles.searchBox}>
                    <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                        className={styles.searchIcon}
                    >
                        <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="2" />
                        <path
                            d="M16 16l4 4"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                        />
                    </svg>
                    <input
                        ref={inputRef}
                        type="search"
                        className={styles.searchInput}
                        placeholder={`Search ${CATEGORY_LABELS[category]}`}
                        aria-label={`Search ${CATEGORY_LABELS[category]} titles`}
                        value={query}
                        autoFocus
                        autoComplete="off"
                        onChange={(event) => setQuery(event.target.value)}
                    />
                    {query.length > 0 && (
                        <button
                            type="button"
                            className={styles.clearButton}
                            aria-label="Clear search"
                            onClick={() => {
                                setQuery('')
                                inputRef.current?.focus()
                            }}
                        >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                <path
                                    d="M6 6l12 12M18 6L6 18"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                />
                            </svg>
                        </button>
                    )}
                </div>
            </header>

            <div className={styles.content}>
                {trimmed.length === 0 && (
                    <p className={styles.hint} role="status">
                        Type a title to search this category only.
                    </p>
                )}
                {trimmed.length > 0 && results.length === 0 && (
                    <p className={styles.hint} role="status">
                        No {CATEGORY_LABELS[category].toLowerCase()} matches “{query.trim()}”.
                    </p>
                )}
                {results.length > 0 && (
                    <>
                        <p className={styles.count} role="status">
                            {results.length} {results.length === 1 ? 'result' : 'results'}
                        </p>
                        <PosterGrid>
                            {results.map((item) => (
                                <button
                                    key={item.id}
                                    type="button"
                                    className={styles.result}
                                    aria-label={`Open ${item.title}`}
                                    onClick={() => onPreview(item)}
                                >
                                    <PosterCardVisual
                                        item={item}
                                        selectionMode={false}
                                        selected={false}
                                    />
                                </button>
                            ))}
                        </PosterGrid>
                    </>
                )}
            </div>
        </div>
    )
}
