import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { storageErrorMessage } from '../../db/database'
import { getByCategory, type UpdateItemInput } from '../../db/watchlist-repository'
import { useHashRoute } from '../../hooks/use-hash-route'
import { useTheme } from '../../hooks/use-theme'
import type { Category, WatchlistItem } from '../../types/watchlist'
import { CategoryHeader } from '../navigation/category-header'
import { Sidebar } from '../navigation/sidebar'
import { ActionMenu } from '../navigation/action-menu'
import { EmptyState } from '../watchlist/empty-state'
import { Fab } from '../watchlist/fab'
import { ItemPreview } from '../watchlist/item-preview'
import { Toast, type ToastData } from '../ui/toast'
import { ConfirmDialog } from '../ui/confirm-dialog'
import { ItemForm } from '../../features/watchlist/item-form'
import { useWatchlist } from '../../features/watchlist/use-watchlist'
import { SortableGrid } from '../../features/reorder/sortable-grid'
import { SelectionToolbar } from '../../features/selection/selection-toolbar'
import { EditPickToolbar } from '../../features/selection/edit-pick-toolbar'
import {
    firstNonEmptyCategory,
    runExportBackup,
    runImportBackup,
} from '../../features/backup/backup-actions'
import styles from './app-shell.module.css'

export function AppShell() {
    const { route, navigate } = useHashRoute()
    const { theme, toggleTheme } = useTheme()
    const { items, status, error, refresh, add, edit, remove, reorder } = useWatchlist(
        route.category,
    )

    const [sidebarOpen, setSidebarOpen] = useState(false)
    const [menuOpen, setMenuOpen] = useState(false)
    const [selectionMode, setSelectionMode] = useState(false)
    const [editPickMode, setEditPickMode] = useState(false)
    const [previewItem, setPreviewItem] = useState<WatchlistItem | null>(null)
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
    const [formOpen, setFormOpen] = useState(false)
    const [editingItem, setEditingItem] = useState<WatchlistItem | null>(null)
    const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
    const [busy, setBusy] = useState(false)
    const [toast, setToast] = useState<ToastData | null>(null)
    const importInputRef = useRef<HTMLInputElement>(null)

    const showToast = useCallback((kind: ToastData['kind'], message: string) => {
        setToast({ id: Date.now(), kind, message })
    }, [])
    const dismissToast = useCallback(() => setToast(null), [])
    const closeSidebar = useCallback(() => setSidebarOpen(false), [])
    const closeMenu = useCallback(() => setMenuOpen(false), [])

    const exitSelection = useCallback(() => {
        setSelectionMode(false)
        setSelectedIds(new Set())
    }, [])

    const exitEditPick = useCallback(() => setEditPickMode(false), [])
    const closePreview = useCallback(() => setPreviewItem(null), [])

    useEffect(() => {
        setPreviewItem(null)
    }, [route.category])

    const selectCategory = (category: Category) => {
        navigate({ category })
        setSidebarOpen(false)
        exitSelection()
        setEditPickMode(false)
        setPreviewItem(null)
    }

    useEffect(() => {
        if (!selectionMode && !editPickMode) return
        if (formOpen || confirmDeleteOpen || sidebarOpen || menuOpen || previewItem) return
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return
            exitSelection()
            setEditPickMode(false)
        }
        document.addEventListener('keydown', onKeyDown)
        return () => document.removeEventListener('keydown', onKeyDown)
    }, [
        selectionMode,
        editPickMode,
        formOpen,
        confirmDeleteOpen,
        sidebarOpen,
        menuOpen,
        previewItem,
        exitSelection,
    ])

    const openAddForm = () => {
        setEditingItem(null)
        setFormOpen(true)
    }

    const openEditForm = (item: WatchlistItem) => {
        setEditPickMode(false)
        setEditingItem(item)
        setFormOpen(true)
    }

    const closeForm = useCallback(() => {
        setFormOpen(false)
        setEditingItem(null)
    }, [])

    const handleSave = async (input: UpdateItemInput, id: string | null) => {
        try {
            if (id) {
                await edit(id, input)
                showToast('success', 'Changes saved.')
            } else {
                await add(input)
                showToast('success', 'Added to your library.')
            }
            closeForm()
        } catch (err) {
            throw new Error(storageErrorMessage(err))
        }
    }

    const toggleSelect = useCallback((id: string) => {
        setSelectedIds((previous) => {
            const next = new Set(previous)
            if (next.has(id)) {
                next.delete(id)
            } else {
                next.add(id)
            }
            return next
        })
    }, [])

    const enterSelection = () => {
        setSelectedIds(new Set())
        setSelectionMode(true)
        setEditPickMode(false)
        setPreviewItem(null)
    }

    const enterEditPick = () => {
        setSelectedIds(new Set())
        setSelectionMode(false)
        setEditPickMode(true)
        setPreviewItem(null)
    }

    const openPreview = useCallback((item: WatchlistItem) => setPreviewItem(item), [])

    const handleReorder = (orderedIds: string[]) => {
        void reorder(orderedIds).catch(() => {
            showToast('error', 'Could not save the new order. Previous order restored.')
        })
    }

    const confirmDelete = async () => {
        const ids = [...selectedIds]
        setConfirmDeleteOpen(false)
        try {
            await remove(ids)
            exitSelection()
            showToast('success', `${ids.length} ${ids.length === 1 ? 'item' : 'items'} deleted.`)
        } catch (err) {
            showToast('error', storageErrorMessage(err))
        }
    }

    const handleExport = async () => {
        if (busy) return
        setBusy(true)
        showToast('info', 'Exporting backup…')
        try {
            const count = await runExportBackup()
            showToast('success', `Backup exported with ${count} ${count === 1 ? 'item' : 'items'}.`)
        } catch (err) {
            showToast('error', err instanceof Error ? err.message : 'Export failed.')
        } finally {
            setBusy(false)
        }
    }

    const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (!file || busy) return
        setBusy(true)
        showToast('info', 'Importing backup…')
        try {
            const summary = await runImportBackup(file)
            await refresh()
            const activeItems = await getByCategory(route.category)
            if (activeItems.length === 0) {
                const remaining = await firstNonEmptyCategory()
                if (remaining && remaining !== route.category) {
                    navigate({ category: remaining })
                }
            }
            showToast(
                'success',
                `Import done : ${summary.added} added, ${summary.updated} updated, ${summary.skipped} skipped.`,
            )
        } catch (err) {
            showToast('error', err instanceof Error ? err.message : 'Import failed.')
        } finally {
            setBusy(false)
        }
    }

    const dragDisabled =
        formOpen || confirmDeleteOpen || busy || status !== 'ready' || editPickMode

    return (
        <div className={styles.shell}>
            <header className={styles.header}>
                {editPickMode ? (
                    <EditPickToolbar onCancel={exitEditPick} />
                ) : selectionMode ? (
                    <SelectionToolbar
                        count={selectedIds.size}
                        onCancel={exitSelection}
                        onDelete={() => setConfirmDeleteOpen(true)}
                    />
                ) : (
                    <CategoryHeader
                        category={route.category}
                        onOpenSidebar={() => setSidebarOpen(true)}
                        onOpenMenu={() => setMenuOpen(true)}
                    />
                )}
                {!selectionMode && !editPickMode && (
                    <ActionMenu
                        open={menuOpen}
                        theme={theme}
                        onToggleTheme={toggleTheme}
                        onClose={closeMenu}
                        onEditItem={items.length > 0 ? enterEditPick : undefined}
                        onSelectItems={enterSelection}
                        onExportBackup={() => void handleExport()}
                        onImportBackup={() => importInputRef.current?.click()}
                    />
                )}
            </header>

            <main className={styles.content}>
                {status === 'loading' && (
                    <p className={styles.statusText} role="status">
                        Loading your library…
                    </p>
                )}
                {status === 'error' && (
                    <div className={styles.errorBox} role="alert">
                        <p className={styles.errorMessage}>{error}</p>
                        <button type="button" className={styles.retryButton} onClick={() => void refresh()}>
                            Try again
                        </button>
                    </div>
                )}
                {status === 'ready' && items.length === 0 && (
                    <EmptyState message="Nothing here yet. Tap + to add your first title." />
                )}
                {status === 'ready' && items.length > 0 && (
                    <SortableGrid
                        key={route.category}
                        items={items}
                        mode={selectionMode ? 'select' : editPickMode ? 'edit' : 'browse'}
                        selectedIds={selectedIds}
                        dragDisabled={dragDisabled}
                        onToggleSelect={toggleSelect}
                        onPickForEdit={openEditForm}
                        onPreview={openPreview}
                        onReorder={handleReorder}
                    />
                )}
            </main>

            {!selectionMode && !editPickMode && <Fab onClick={openAddForm} />}

            <ItemPreview item={previewItem} onClose={closePreview} />

            <input
                ref={importInputRef}
                type="file"
                accept="application/zip,application/x-zip-compressed,.zip"
                className={styles.hiddenInput}
                aria-label="Import backup file"
                onChange={handleImportFile}
            />

            <Sidebar
                open={sidebarOpen}
                activeCategory={route.category}
                onSelect={selectCategory}
                onClose={closeSidebar}
            />

            <ItemForm
                open={formOpen}
                item={editingItem}
                defaultCategory={route.category}
                onClose={closeForm}
                onSave={handleSave}
            />

            <ConfirmDialog
                open={confirmDeleteOpen}
                title="Delete items"
                message={`${selectedIds.size} ${selectedIds.size === 1 ? 'item' : 'items'} will be permanently deleted from this device. This cannot be undone.`}
                confirmLabel="Delete"
                danger
                onConfirm={() => void confirmDelete()}
                onCancel={() => setConfirmDeleteOpen(false)}
            />

            <Toast toast={toast} onDismiss={dismissToast} />
        </div>
    )
}