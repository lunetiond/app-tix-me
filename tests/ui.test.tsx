import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ActionMenu } from '../src/components/navigation/action-menu'
import { SelectionToolbar } from '../src/features/selection/selection-toolbar'
import { ItemForm } from '../src/features/watchlist/item-form'
import {
    folderDropId,
    resolveDragOutcome,
} from '../src/features/reorder/drag-resolution'
import type { WatchlistItem } from '../src/types/watchlist'

const noop = () => { }

describe('menu titik tiga', () => {
    it('urutan menu mengikuti fitur terbaru', () => {
        render(
            <ActionMenu
                open
                onClose={noop}
                onEditItem={noop}
                onSelectItems={noop}
                onViewAll={noop}
                onCreateFolder={noop}
            />,
        )
        const labels = screen.getAllByRole('menuitem').map((node) => node.textContent)
        expect(labels).toEqual(['Edit item', 'Select items', 'View all', 'Create folder'])
    })

    it('aksi tanpa handler dinonaktifkan', () => {
        render(<ActionMenu open onClose={noop} />)
        for (const label of ['Edit item', 'Select items', 'View all', 'Create folder']) {
            expect(screen.getByText(label).closest('button')).toBeDisabled()
        }
    })

    it('menjalankan aksi lalu menutup menu', () => {
        const onClose = vi.fn()
        const onCreateFolder = vi.fn()
        render(
            <ActionMenu
                open
                onClose={onClose}
                onCreateFolder={onCreateFolder}
            />,
        )
        fireEvent.click(screen.getByText('Create folder'))
        expect(onCreateFolder).toHaveBeenCalledTimes(1)
        expect(onClose).toHaveBeenCalledTimes(1)
    })

    it('menyembunyikan opsi create folder saat berada di dalam folder', () => {
        render(
            <ActionMenu
                open
                onClose={noop}
                onEditItem={noop}
                onSelectItems={noop}
                onViewAll={noop}
                hideCreateFolder
            />,
        )
        const labels = screen.getAllByRole('menuitem').map((node) => node.textContent)
        expect(labels).toEqual(['Edit item', 'Select items', 'View all'])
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

    it('menampilkan tombol remove saat dipakai di dalam folder', () => {
        const onRemove = vi.fn()
        render(
            <SelectionToolbar
                count={2}
                onCancel={noop}
                onDelete={noop}
                onRemove={onRemove}
            />,
        )
        fireEvent.click(
            screen.getByRole('button', { name: /remove 2 selected items from folder/i }),
        )
        expect(onRemove).toHaveBeenCalledTimes(1)
    })

    it('tombol remove tidak tampil di luar folder', () => {
        render(<SelectionToolbar count={2} onCancel={noop} onDelete={noop} />)
        expect(screen.queryByRole('button', { name: /remove/i })).toBeNull()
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
        folder_id: null,
        total_episodes: 12,
        watched_episodes: [1, 2, 3],
    }

    it('mode tambah memakai kategori aktif dan rating default', () => {
        render(
            <ItemForm open item={null} defaultCategory="anime" onClose={noop} onSave={vi.fn()} />,
        )
        expect(screen.getByText('7.0')).toBeTruthy()
        expect(screen.getByLabelText('Total episodes')).toBeTruthy()
    })

    it('kategori movie menyembunyikan field episode', () => {
        render(
            <ItemForm open item={null} defaultCategory="movie" onClose={noop} onSave={vi.fn()} />,
        )
        expect(screen.queryByLabelText('Total episodes')).toBeNull()
    })

    it('validasi judul wajib tampil di dekat field', async () => {
        const onSave = vi.fn()
        render(
            <ItemForm open item={null} defaultCategory="movie" onClose={noop} onSave={onSave} />,
        )
        fireEvent.click(screen.getByRole('button', { name: 'Save' }))
        expect(await screen.findByText('Title is required.')).toBeTruthy()
        expect(onSave).not.toHaveBeenCalled()
    })

    it('menolak jumlah episode di luar batas', async () => {
        const onSave = vi.fn()
        render(
            <ItemForm open item={null} defaultCategory="anime" onClose={noop} onSave={onSave} />,
        )
        fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'One Piece' } })
        fireEvent.change(screen.getByLabelText('Total episodes'), { target: { value: '1000' } })
        fireEvent.click(screen.getByRole('button', { name: 'Save' }))
        expect(await screen.findByText('Episodes must be between 1 and 999.')).toBeTruthy()
        expect(onSave).not.toHaveBeenCalled()
    })

    it('submit sah memanggil onSave dengan data ternormalisasi', async () => {
        const onSave = vi.fn().mockResolvedValue(undefined)
        render(
            <ItemForm open item={null} defaultCategory="movie" onClose={noop} onSave={onSave} />,
        )
        fireEvent.change(screen.getByLabelText('Title'), { target: { value: '  My   Movie ' } })
        fireEvent.click(screen.getByRole('button', { name: 'Save' }))
        await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1))
        expect(onSave.mock.calls[0][0]).toMatchObject({
            title: 'My Movie',
            category: 'movie',
            rating: 7,
            cover_blob: null,
            cover_mime: '',
            folder_id: null,
            total_episodes: 0,
            watched_episodes: [],
        })
        expect(onSave.mock.calls[0][1]).toBeNull()
    })

    it('submit series menyimpan jumlah episode dan mempertahankan progres', async () => {
        const onSave = vi.fn().mockResolvedValue(undefined)
        render(
            <ItemForm open item={null} defaultCategory="series" onClose={noop} onSave={onSave} />,
        )
        fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'New Series' } })
        fireEvent.change(screen.getByLabelText('Total episodes'), { target: { value: '10' } })
        fireEvent.click(screen.getByRole('button', { name: 'Save' }))
        await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1))
        expect(onSave.mock.calls[0][0]).toMatchObject({
            category: 'series',
            total_episodes: 10,
            watched_episodes: [],
        })
    })

    it('mode edit mengisi seluruh field dari data lama', () => {
        render(
            <ItemForm open item={editItem} defaultCategory="movie" onClose={noop} onSave={vi.fn()} />,
        )
        expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('Old Movie')
        expect(screen.getByText('8.5')).toBeTruthy()
        expect((screen.getByLabelText('Total episodes') as HTMLInputElement).value).toBe('12')
        expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy()
    })

    it('tombol plus menaikkan rating 0,1', () => {
        render(
            <ItemForm open item={editItem} defaultCategory="movie" onClose={noop} onSave={vi.fn()} />,
        )
        fireEvent.click(screen.getByRole('button', { name: 'Increase rating by 0.1' }))
        expect(screen.getByText('8.6')).toBeTruthy()
    })

    it('submit edit mengirim id item dan folder tetap', async () => {
        const onSave = vi.fn().mockResolvedValue(undefined)
        render(
            <ItemForm open item={editItem} defaultCategory="movie" onClose={noop} onSave={onSave} />,
        )
        fireEvent.click(screen.getByRole('button', { name: 'Save' }))
        await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1))
        expect(onSave.mock.calls[0][1]).toBe('abc')
        expect(onSave.mock.calls[0][0]).toMatchObject({
            total_episodes: 12,
            watched_episodes: [1, 2, 3],
        })
    })
})

describe('resolusi drag folder dan multi-item', () => {
    const folderIds = ['f1', 'f2', 'f3']
    const itemIds = ['i1', 'i2', 'i3']

    it('mengurutkan album saat dijatuhkan di atas album lain', () => {
        expect(
            resolveDragOutcome({
                activeId: 'f1',
                overId: 'f3',
                folderIds,
                itemIds,
                bulkIds: null,
            }),
        ).toEqual({ type: 'reorder-folders', ids: ['f2', 'f3', 'f1'] })
    })

    it('memindahkan tumpukan item terpilih ke folder tujuan', () => {
        expect(
            resolveDragOutcome({
                activeId: 'i1',
                overId: folderDropId('f2'),
                folderIds,
                itemIds,
                bulkIds: ['i1', 'i3'],
            }),
        ).toEqual({ type: 'move-to-folder', folderId: 'f2', itemIds: ['i1', 'i3'] })
    })

    it('memindahkan satu item terpilih ke folder tujuan saat mode select', () => {
        expect(
            resolveDragOutcome({
                activeId: 'i1',
                overId: 'f2',
                folderIds,
                itemIds,
                bulkIds: null,
                allowSingleItemToFolder: true,
            }),
        ).toEqual({ type: 'move-to-folder', folderId: 'f2', itemIds: ['i1'] })
    })

    it('tidak memindahkan item tunggal ke folder saat mode browse', () => {
        expect(
            resolveDragOutcome({
                activeId: 'i1',
                overId: 'f2',
                folderIds,
                itemIds,
                bulkIds: null,
            }),
        ).toEqual({ type: 'none' })
    })

    it('mengabaikan tumpukan yang dilepas di luar folder', () => {
        expect(
            resolveDragOutcome({
                activeId: 'i1',
                overId: 'i2',
                folderIds,
                itemIds,
                bulkIds: ['i1', 'i3'],
            }),
        ).toEqual({ type: 'none' })
    })

    it('mengurutkan item saat dijatuhkan di atas item lain', () => {
        expect(
            resolveDragOutcome({
                activeId: 'i1',
                overId: 'i3',
                folderIds,
                itemIds,
                bulkIds: null,
            }),
        ).toEqual({ type: 'reorder-items', ids: ['i2', 'i3', 'i1'] })
    })
})
