import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SearchView } from '../src/components/search/search-view'
import type { WatchlistItem } from '../src/types/watchlist'

function item(id: string, title: string, category: 'movie' | 'series' = 'movie'): WatchlistItem {
    return {
        id,
        title,
        category,
        rating: 8,
        cover_blob: null,
        cover_mime: '',
        order_index: 0,
        created_at: 1000,
        folder_id: null,
        total_episodes: 0,
        watched_episodes: [],
    }
}

const movieItems = [
    item('1', 'Dune'),
    item('2', 'Dune Part Two'),
    item('3', 'Arrival'),
]

describe('pencarian kategori', () => {
    it('menampilkan petunjuk saat query masih kosong', () => {
        render(
            <SearchView category="movie" items={movieItems} onBack={() => { }} onPreview={() => { }} />,
        )
        expect(screen.getByText('Type a title to search this category only.')).toBeTruthy()
        expect(screen.queryByRole('button', { name: 'Open Dune' })).toBeNull()
    })

    it('memfilter judul tanpa peduli huruf besar kecil', () => {
        render(
            <SearchView category="movie" items={movieItems} onBack={() => { }} onPreview={() => { }} />,
        )
        fireEvent.change(screen.getByLabelText('Search Movie titles'), {
            target: { value: '  DU ' },
        })
        expect(screen.getByRole('button', { name: 'Open Dune' })).toBeTruthy()
        expect(screen.getByRole('button', { name: 'Open Dune Part Two' })).toBeTruthy()
        expect(screen.queryByText('Arrival')).toBeNull()
        expect(screen.getByText('2 results')).toBeTruthy()
    })

    it('menampilkan pesan kosong ketika tidak ada judul yang cocok', () => {
        render(
            <SearchView category="series" items={movieItems} onBack={() => { }} onPreview={() => { }} />,
        )
        fireEvent.change(screen.getByLabelText('Search Series titles'), {
            target: { value: 'naruto' },
        })
        expect(screen.getByText('No series matches “naruto”.')).toBeTruthy()
    })

    it('membuka preview item yang dipilih', () => {
        const onPreview = vi.fn()
        render(
            <SearchView
                category="movie"
                items={movieItems}
                onBack={() => { }}
                onPreview={onPreview}
            />,
        )
        fireEvent.change(screen.getByLabelText('Search Movie titles'), {
            target: { value: 'arrival' },
        })
        fireEvent.click(screen.getByRole('button', { name: 'Open Arrival' }))
        expect(onPreview).toHaveBeenCalledTimes(1)
        expect(onPreview.mock.calls[0][0].title).toBe('Arrival')
    })

    it('tombol clear mengosongkan query', () => {
        render(
            <SearchView category="movie" items={movieItems} onBack={() => { }} onPreview={() => { }} />,
        )
        fireEvent.change(screen.getByLabelText('Search Movie titles'), {
            target: { value: 'dune' },
        })
        fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
        expect(screen.getByText('Type a title to search this category only.')).toBeTruthy()
    })
})
