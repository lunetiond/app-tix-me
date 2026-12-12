import { describe, expect, it } from 'vitest'
import {
    resolveBackAction,
    type BackSnapshot,
} from '../src/hooks/use-app-back-handler'
import type { HashRoute } from '../src/hooks/use-hash-route'

const ROOT_ROUTE: HashRoute = { view: 'category', category: 'movie', folderId: null }

function snapshot(patch: Partial<BackSnapshot> = {}): BackSnapshot {
    return {
        route: ROOT_ROUTE,
        confirmDeleteOpen: false,
        formOpen: false,
        folderFormOpen: false,
        trackerOpen: false,
        previewOpen: false,
        viewAllOpen: false,
        sidebarOpen: false,
        menuOpen: false,
        selectionMode: false,
        editPickMode: false,
        ...patch,
    }
}

describe('resolveBackAction', () => {
    it('menutup panel mengikuti tumpukan visual dari atas', () => {
        expect(resolveBackAction(snapshot({ confirmDeleteOpen: true }))).toBe(
            'dismiss-confirm',
        )
        expect(
            resolveBackAction(
                snapshot({ confirmDeleteOpen: true, formOpen: true, previewOpen: true }),
            ),
        ).toBe('dismiss-confirm')
        expect(
            resolveBackAction(snapshot({ formOpen: true, previewOpen: true })),
        ).toBe('close-form')
        expect(
            resolveBackAction(snapshot({ folderFormOpen: true, previewOpen: true })),
        ).toBe('close-folder-form')
        expect(
            resolveBackAction(snapshot({ trackerOpen: true, previewOpen: true })),
        ).toBe('close-tracker')
        expect(
            resolveBackAction(snapshot({ previewOpen: true, sidebarOpen: true })),
        ).toBe('close-preview')
        expect(
            resolveBackAction(snapshot({ sidebarOpen: true, viewAllOpen: true })),
        ).toBe('close-sidebar')
        expect(
            resolveBackAction(snapshot({ viewAllOpen: true, menuOpen: true })),
        ).toBe('close-view-all')
        expect(resolveBackAction(snapshot({ menuOpen: true }))).toBe('close-menu')
    })

    it('keluar dari mode pilihan sebelum kembali antar route', () => {
        expect(
            resolveBackAction(snapshot({ editPickMode: true, selectionMode: true })),
        ).toBe('exit-edit-pick')
        expect(
            resolveBackAction(
                snapshot({ selectionMode: true, route: { ...ROOT_ROUTE, folderId: 'f-1' } }),
            ),
        ).toBe('exit-selection')
    })

    it('kembali ke category dari settings, search, dan folder', () => {
        expect(
            resolveBackAction(snapshot({ route: { ...ROOT_ROUTE, view: 'settings' } })),
        ).toBe('back-to-category')
        expect(
            resolveBackAction(snapshot({ route: { ...ROOT_ROUTE, view: 'search' } })),
        ).toBe('back-to-category')
        expect(
            resolveBackAction(snapshot({ route: { ...ROOT_ROUTE, folderId: 'f-1' } })),
        ).toBe('back-to-category')
    })

    it('tidak ada aksi saat halaman utama tanpa panel', () => {
        expect(resolveBackAction(snapshot())).toBeNull()
    })
})
