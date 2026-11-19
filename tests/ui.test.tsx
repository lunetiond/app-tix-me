import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ActionMenu } from '../src/components/navigation/action-menu'
import { SelectionToolbar } from '../src/features/selection/selection-toolbar'
import { ItemForm } from '../src/features/watchlist/item-form'
import type { WatchlistItem } from '../src/types/watchlist'

const noop = () => { }

describe('menu titik tiga', () => {
    it('urutan menu : select items, tema, export, import', () => {
        render(
            <ActionMenu
                open
                theme="dark"
                onToggleTheme={noop}
                onClose={noop}
                onSelectItems={noop}
                onExportBackup={noop}
                onImportBackup={noop}
            />,
        )
        const labels = screen.getAllByRole('menuitem').map((node) => node.textContent)
        expect(labels).toEqual(['Select items', 'Dark mode', 'Export backup', 'Import backup'])
    })

    it('baris tema menampilkan mode aktif dan memanggil toggle', () => {
        const onToggleTheme = vi.fn()
        render(
            <ActionMenu open theme="light" onToggleTheme={onToggleTheme} onClose={noop} />,
        )
        fireEvent.click(screen.getByText('Light mode'))
        expect(onToggleTheme).toHaveBeenCalledTimes(1)
    })

    it('aksi tanpa handler dinonaktifkan', () => {
        render(<ActionMenu open theme="dark" onToggleTheme={noop} onClose={noop} />)
        expect(screen.getByText('Select items').closest('button')).toBeDisabled()
        expect(screen.getByText('Export backup').closest('button')).toBeDisabled()
        expect(screen.getByText('Import backup').closest('button')).toBeDisabled()
    })
})

describe('toolbar seleksi', () => {
    it('tombol hapus nonaktif saat belum ada pilihan', () => {
        render(<SelectionToolbar count={0} onCancel={noop} onDelete={noop} />)
        expect(screen.getByText('0 selected')).toBeTruthy()
        expect(screen.getByRole('button', { name: /delete 0 selected/i })).toBeDisabled()
    })

    it('menampilkan jumlah terpilih dan tombol hapus aktif', () => {
        const onDelete = vi.fn()
        render(<SelectionToolbar count={3} onCancel={noop} onDelete={onDelete} />)
        expect(screen.getByText('3 selected')).toBeTruthy()
        fireEvent.click(screen.getByRole('button', { name: /delete 3 selected/i }))
        expect(onDelete).toHaveBeenCalledTimes(1)
    })
})

describe('form item', () => {
    const editItem: WatchlistItem = {
        id: 'abc',
        title: 'Old Movie',
        category: 'series',
        rating: 8.5,
        cover_blob: null,
        cover_mime: '',
        order_index: 0,
        created_at: 1000,
    }

    it('mode tambah memakai kategori aktif dan rating default', () => {
        render(
            <ItemForm open item={null} defaultCategory="anime" onClose={noop} onSave={vi.fn()} />,
        )
        expect(screen.getByRole('radio', { name: 'Anime' }).getAttribute('aria-checked')).toBe('true')
        expect(screen.getByText('7.0')).toBeTruthy()
    })

    it('validasi judul wajib tampil di dekat field', async () => {
        const onSave = vi.fn()
        render(
            <ItemForm open item={null} defaultCategory="movie" onClose={noop} onSave={onSave} />,
        )
        fireEvent.click(screen.getByRole('button', { name: 'Add to library' }))
        expect(await screen.findByText('Title is required.')).toBeTruthy()
        expect(onSave).not.toHaveBeenCalled()
    })

    it('submit sah memanggil onSave dengan data ternormalisasi', async () => {
        const onSave = vi.fn().mockResolvedValue(undefined)
        render(
            <ItemForm open item={null} defaultCategory="movie" onClose={noop} onSave={onSave} />,
        )
        fireEvent.change(screen.getByLabelText('Title'), { target: { value: '  My   Movie ' } })
        fireEvent.click(screen.getByRole('button', { name: 'Add to library' }))
        await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1))
        expect(onSave.mock.calls[0][0]).toMatchObject({
            title: 'My Movie',
            category: 'movie',
            rating: 7,
            cover_blob: null,
            cover_mime: '',
        })
        expect(onSave.mock.calls[0][1]).toBeNull()
    })

    it('mode edit mengisi seluruh field dari data lama', () => {
        render(
            <ItemForm open item={editItem} defaultCategory="movie" onClose={noop} onSave={vi.fn()} />,
        )
        expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('Old Movie')
        expect(screen.getByRole('radio', { name: 'Series' }).getAttribute('aria-checked')).toBe('true')
        expect(screen.getByText('8.5')).toBeTruthy()
        expect(screen.getByRole('button', { name: 'Save changes' })).toBeTruthy()
    })

    it('tombol plus menaikkan rating 0,1', () => {
        render(
            <ItemForm open item={editItem} defaultCategory="movie" onClose={noop} onSave={vi.fn()} />,
        )
        fireEvent.click(screen.getByRole('button', { name: 'Increase rating by 0.1' }))
        expect(screen.getByText('8.6')).toBeTruthy()
    })

    it('submit edit mengirim id item', async () => {
        const onSave = vi.fn().mockResolvedValue(undefined)
        render(
            <ItemForm open item={editItem} defaultCategory="movie" onClose={noop} onSave={onSave} />,
        )
        fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
        await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1))
        expect(onSave.mock.calls[0][1]).toBe('abc')
    })
})