import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { storageErrorMessage } from '../../db/database'
import { getByCategory, type UpdateItemInput } from '../../db/watchlist-repository'
import { useHashRoute } from '../../hooks/use-hash-route'
import { useAppBackHandler, type BackAction } from '../../hooks/use-app-back-handler'
import { useTheme } from '../../hooks/use-theme'
import {
    CATEGORY_LABELS,
    normalizeWatchedEpisodes,
    type Category,
    type WatchlistFolder,
    type WatchlistItem,
} from '../../types/watchlist'
import { CategoryHeader } from '../navigation/category-header'
import { Sidebar } from '../navigation/sidebar'
import { ActionMenu } from '../navigation/action-menu'
import { EmptyState } from '../watchlist/empty-state'
import { Fab } from '../watchlist/fab'
import { ItemPreview } from '../watchlist/item-preview'
import { FolderView } from '../watchlist/folder-view'
import { Toast, type ToastData } from '../ui/toast'
import { ConfirmDialog } from '../ui/confirm-dialog'
import { SettingsView } from '../settings/settings-view'
import { SearchView } from '../search/search-view'
import { ItemForm } from '../../features/watchlist/item-form'
import { EpisodeTracker } from '../../features/watchlist/episode-tracker'
import { useWatchlist } from '../../features/watchlist/use-watchlist'
import { SortableGrid } from '../../features/reorder/sortable-grid'
import { FolderForm } from '../../features/folder/folder-form'
import { ViewAllGrid } from '../../features/view-all/view-all-grid'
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
    const { theme, setTheme } = useTheme()
    const scopeFolderId = route.view === 'category' ? route.folderId : null
    const {
        items,
        categoryItems,
        folders,
        status,
        error,
        refresh,
        add,
        edit,
        remove,
        reorder,
        reorderFolders,
        setEpisodes,
        createFolder,
        removeFolders,
        moveToFolder,
        removeFromFolder,
    } = useWatchlist(route.category, scopeFolderId)

    const [sidebarOpen, setSidebarOpen] = useState(false)
    const [menuOpen, setMenuOpen] = useState(false)
    const [selectionMode, setSelectionMode] = useState(false)
    const [editPickMode, setEditPickMode] = useState(false)
    const [previewItem, setPreviewItem] = useState<WatchlistItem | null>(null)
    const [trackerItem, setTrackerItem] = useState<WatchlistItem | null>(null)
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
    const [formOpen, setFormOpen] = useState(false)
    const [editingItem, setEditingItem] = useState<WatchlistItem | null>(null)
    const [folderFormOpen, setFolderFormOpen] = useState(false)
    const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
    const [viewAll, setViewAll] = useState(false)
    const [focusItemId, setFocusItemId] = useState<string | null>(null)
    const [busy, setBusy] = useState(false)
    const [toast, setToast] = useState<ToastData | null>(null)
    const importInputRef = useRef<HTMLInputElement>(null)

    const activeFolder =
        route.view === 'category' && route.folderId
            ? (folders.find((folder) => folder.id === route.folderId) ?? null)
            : null
    const inFolder = activeFolder !== null
    const rootItems = categoryItems.filter((item) => !item.folder_id)
    const viewAllItems = inFolder ? items : categoryItems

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
    const closeTracker = useCallback(() => setTrackerItem(null), [])

    useEffect(() => {
        setPreviewItem(null)
        setTrackerItem(null)
        exitSelection()
        setEditPickMode(false)
        setMenuOpen(false)
        setViewAll(false)
    }, [route.category, route.folderId, exitSelection])

    useEffect(() => {
        if (route.view !== 'category' || !route.folderId || status !== 'ready') return
        if (!folders.some((folder) => folder.id === route.folderId)) {
            navigate({ folderId: null })
        }
    }, [route.view, route.folderId, status, folders, navigate])

    const selectCategory = (category: Category) => {
        navigate({ view: 'category', category, folderId: null })
        setSidebarOpen(false)
    }

    const openFolder = (folder: WatchlistFolder) => {
        exitSelection()
        setMenuOpen(false)
        navigate({ view: 'category', category: route.category, folderId: folder.id })
    }

    const backToCategory = () => {
        navigate({ view: 'category', folderId: null })
    }

    useEffect(() => {
        if (!selectionMode && !editPickMode) return
        if (formOpen || confirmDeleteOpen || sidebarOpen || menuOpen) return
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return
            exitSelection()
            setEditPickMode(false)
        }
        document.addEventListener('keydown', onKeyDown)
        return () => document.removeEventListener('keydown', onKeyDown)
    }, [selectionMode, editPickMode, formOpen, confirmDeleteOpen, sidebarOpen, menuOpen, exitSelection])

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

    const handleBackAction = useCallback(
        (action: BackAction) => {
            switch (action) {
                case 'dismiss-confirm':
                    setConfirmDeleteOpen(false)
                    break
                case 'close-form':
                    closeForm()
                    break
                case 'close-folder-form':
                    setFolderFormOpen(false)
                    break
                case 'close-tracker':
                    closeTracker()
                    break
                case 'close-preview':
                    closePreview()
                    break
                case 'close-sidebar':
                    closeSidebar()
                    break
                case 'close-view-all':
                    setViewAll(false)
                    break
                case 'close-menu':
                    closeMenu()
                    break
                case 'exit-edit-pick':
                    exitEditPick()
                    break
                case 'exit-selection':
                    exitSelection()
                    break
                case 'back-to-category':
                    closeMenu()
                    closeSidebar()
                    backToCategory()
                    break
            }
        },
        [
            backToCategory,
            closeForm,
            closeMenu,
            closePreview,
            closeSidebar,
            closeTracker,
            exitEditPick,
            exitSelection,
        ],
    )

    useAppBackHandler({
        snapshot: {
            route,
            confirmDeleteOpen,
            formOpen,
            folderFormOpen,
            trackerOpen: trackerItem !== null,
            previewOpen: previewItem !== null,
            viewAllOpen: viewAll,
            sidebarOpen,
            menuOpen,
            selectionMode,
            editPickMode,
        },
        onAction: handleBackAction,
        onExitIntent: () => showToast('info', 'Press back again to exit.'),
    })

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

    const openSettings = () => {
        setSidebarOpen(false)
        setMenuOpen(false)
        navigate({ view: 'settings' })
    }

    const handleReorder = (orderedIds: string[]) => {
        void reorder(orderedIds).catch(() => {
            showToast('error', 'Could not save the new order. Previous order restored.')
        })
    }

    const handleReorderFolders = (orderedIds: string[]) => {
        void reorderFolders(orderedIds).catch(() => {
            showToast('error', 'Could not save the folder order. Previous order restored.')
        })
    }

    const handleMoveItemsToFolder = (folderId: string, itemIds: string[]) => {
        void moveToFolder(folderId, itemIds)
            .then(() => {
                exitSelection()
                showToast(
                    'success',
                    `${itemIds.length} ${itemIds.length === 1 ? 'item' : 'items'} moved to the folder.`,
                )
            })
            .catch(() => {
                showToast('error', 'Could not move the items into that folder.')
            })
    }

    const handleRemoveFromFolder = () => {
        const ids = [...selectedIds]
        if (ids.length === 0) return
        void removeFromFolder(ids)
            .then(() => {
                exitSelection()
                showToast(
                    'success',
                    `${ids.length} ${ids.length === 1 ? 'item' : 'items'} moved back to ${CATEGORY_LABELS[route.category]}.`,
                )
            })
            .catch(() => {
                showToast('error', 'Could not remove the items from this folder.')
            })
    }

    const syncPreview = (updated: WatchlistItem) => {
        setPreviewItem((previous) => (previous?.id === updated.id ? updated : previous))
        setTrackerItem((previous) => (previous?.id === updated.id ? updated : previous))
    }

    const toggleEpisode = (episode: number) => {
        if (!trackerItem) return
        const watched = new Set(
            normalizeWatchedEpisodes(
                trackerItem.watched_episodes,
                trackerItem.total_episodes,
            ),
        )
        if (watched.has(episode)) {
            watched.delete(episode)
        } else {
            watched.add(episode)
        }
        void setEpisodes(trackerItem.id, [...watched])
            .then((updated) => {
                if (updated) syncPreview(updated)
            })
            .catch((err: unknown) => showToast('error', storageErrorMessage(err)))
    }

    const markAllEpisodes = () => {
        if (!trackerItem) return
        const all = Array.from(
            { length: trackerItem.total_episodes },
            (_, index) => index + 1,
        )
        void setEpisodes(trackerItem.id, all)
            .then((updated) => {
                if (updated) syncPreview(updated)
            })
            .catch((err: unknown) => showToast('error', storageErrorMessage(err)))
    }

    const resetEpisodes = () => {
        if (!trackerItem) return
        void setEpisodes(trackerItem.id, [])
            .then((updated) => {
                if (updated) syncPreview(updated)
            })
            .catch((err: unknown) => showToast('error', storageErrorMessage(err)))
    }

    const selectedFolderIds = folders
        .filter((folder) => selectedIds.has(folder.id))
        .map((folder) => folder.id)
    const selectedItemIds = [...selectedIds].filter(
        (id) => !selectedFolderIds.includes(id),
    )

    const confirmDelete = async () => {
        setConfirmDeleteOpen(false)
        try {
            if (selectedItemIds.length > 0) await remove(selectedItemIds)
            if (selectedFolderIds.length > 0) await removeFolders(selectedFolderIds)
            const total = selectedItemIds.length + selectedFolderIds.length
            exitSelection()
            showToast('success', `${total} ${total === 1 ? 'entry' : 'entries'} deleted.`)
        } catch (err) {
            showToast('error', storageErrorMessage(err))
        }
    }

    const deleteMessage = (() => {
        const parts: string[] = []
        if (selectedItemIds.length > 0) {
            parts.push(
                `${selectedItemIds.length} ${selectedItemIds.length === 1 ? 'item' : 'items'}`,
            )
        }
        if (selectedFolderIds.length > 0) {
            parts.push(
                `${selectedFolderIds.length} ${selectedFolderIds.length === 1 ? 'folder' : 'folders'}`,
            )
        }
        const base = `${parts.join(' and ')} will be permanently removed from this device.`
        const extra =
            selectedFolderIds.length > 0
                ? ` Titles inside deleted folders return to ${CATEGORY_LABELS[route.category]}.`
                : ''
        return `${base}${extra} This cannot be undone.`
    })()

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
            navigate({ view: 'category', folderId: null })
            const activeItems = await getByCategory(route.category)
            if (activeItems.length === 0) {
                const remaining = await firstNonEmptyCategory()
                if (remaining && remaining !== route.category) {
                    navigate({ view: 'category', category: remaining, folderId: null })
                }
            }
            const folderNote =
                summary.folders_added + summary.folders_updated > 0
                    ? ` Folders : ${summary.folders_added} added, ${summary.folders_updated} updated.`
                    : ''
            showToast(
                'success',
                `Import done : ${summary.added} added, ${summary.updated} updated, ${summary.skipped} skipped.${folderNote}`,
            )
        } catch (err) {
            showToast('error', err instanceof Error ? err.message : 'Import failed.')
        } finally {
            setBusy(false)
        }
    }

    const handleCreateFolder = async (
        input: Parameters<typeof createFolder>[0],
        itemIds: string[],
    ) => {
        try {
            await createFolder(input, itemIds)
            setFolderFormOpen(false)
            showToast('success', 'Folder created.')
        } catch (err) {
            throw new Error(storageErrorMessage(err))
        }
    }

    const openViewAll = () => {
        setViewAll(true)
        setMenuOpen(false)
    }

    const jumpToItem = (item: WatchlistItem) => {
        setViewAll(false)
        navigate({
            view: 'category',
            category: route.category,
            folderId: item.folder_id ?? null,
        })
        setFocusItemId(null)
        window.requestAnimationFrame(() => setFocusItemId(item.id))
        window.setTimeout(() => setFocusItemId(null), 2400)
    }

    const dragDisabled =
        formOpen || confirmDeleteOpen || busy || status !== 'ready' || editPickMode

    const grid =
        status === 'ready' ? (
            <SortableGrid
                key={`${route.category}-${route.folderId ?? 'root'}`}
                items={items}
                folders={inFolder ? [] : folders}
                categoryItems={categoryItems}
                mode={selectionMode ? 'select' : editPickMode ? 'edit' : 'browse'}
                selectedIds={selectedIds}
                dragDisabled={dragDisabled}
                focusItemId={focusItemId}
                onToggleSelect={toggleSelect}
                onPickForEdit={openEditForm}
                onPreview={openPreview}
                onOpenTracker={setTrackerItem}
                onOpenFolder={openFolder}
                onReorder={handleReorder}
                onReorderFolders={handleReorderFolders}
                onMoveItemsToFolder={handleMoveItemsToFolder}
            />
        ) : null

    const statusNotice = (
        <>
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
        </>
    )

    const importInput = (
        <input
            ref={importInputRef}
            type="file"
            accept="application/zip,application/x-zip-compressed,.zip"
            className={styles.hiddenInput}
            aria-label="Import backup file"
            onChange={handleImportFile}
        />
    )

    if (route.view === 'settings') {
        return (
            <div className={styles.shell}>
                <SettingsView
                    theme={theme}
                    busy={busy}
                    onBack={() => navigate({ view: 'category', folderId: null })}
                    onThemeChange={setTheme}
                    onExportBackup={() => void handleExport()}
                    onImportBackup={() => importInputRef.current?.click()}
                />
                {importInput}
                <Toast toast={toast} onDismiss={dismissToast} />
            </div>
        )
    }

    if (route.view === 'search') {
        return (
            <div className={styles.shell}>
                <SearchView
                    category={route.category}
                    items={categoryItems}
                    onBack={backToCategory}
                    onPreview={openPreview}
                />
                <ItemPreview item={previewItem} onClose={closePreview} />
                {importInput}
                <Toast toast={toast} onDismiss={dismissToast} />
            </div>
        )
    }

    if (inFolder) {
        return (
            <div className={styles.shell}>
                <FolderView
                    folder={activeFolder}
                    itemCount={items.length}
                    loading={status !== 'ready'}
                    menuOpen={menuOpen}
                    onOpenMenu={() => setMenuOpen((open) => !open)}
                    showFab={!selectionMode && !editPickMode}
                    toolbar={
                        selectionMode ? (
                            <SelectionToolbar
                                count={selectedIds.size}
                                onCancel={exitSelection}
                                onDelete={() => setConfirmDeleteOpen(true)}
                                onRemove={handleRemoveFromFolder}
                            />
                        ) : editPickMode ? (
                            <EditPickToolbar onCancel={exitEditPick} />
                        ) : undefined
                    }
                    onBack={backToCategory}
                    onAddItem={openAddForm}
                >
                    {statusNotice}
                    {grid}
                </FolderView>

                {!selectionMode && !editPickMode && (
                    <ActionMenu
                        open={menuOpen}
                        onClose={closeMenu}
                        onEditItem={items.length > 0 ? enterEditPick : undefined}
                        onSelectItems={items.length > 0 ? enterSelection : undefined}
                        onViewAll={items.length > 0 ? openViewAll : undefined}
                        hideCreateFolder
                    />
                )}

                <ItemPreview item={previewItem} onClose={closePreview} />
                <EpisodeTracker
                    item={trackerItem}
                    onClose={closeTracker}
                    onToggle={toggleEpisode}
                    onMarkAll={markAllEpisodes}
                    onReset={resetEpisodes}
                />
                {viewAll && (
                    <ViewAllGrid
                        category={route.category}
                        items={viewAllItems}
                        onSelect={jumpToItem}
                        onClose={() => setViewAll(false)}
                    />
                )}
                <ItemForm
                    open={formOpen}
                    item={editingItem}
                    defaultCategory={route.category}
                    folderId={route.folderId}
                    onClose={closeForm}
                    onSave={handleSave}
                />
                <ConfirmDialog
                    open={confirmDeleteOpen}
                    title="Delete selected"
                    message={deleteMessage}
                    confirmLabel="Delete"
                    danger
                    onConfirm={() => void confirmDelete()}
                    onCancel={() => setConfirmDeleteOpen(false)}
                />
                {importInput}
                <Toast toast={toast} onDismiss={dismissToast} />
            </div>
        )
    }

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
                        menuOpen={menuOpen}
                        onOpenSidebar={() => setSidebarOpen(true)}
                        onToggleMenu={() => setMenuOpen((open) => !open)}
                        onOpenSearch={() => navigate({ view: 'search', folderId: null })}
                    />
                )}
                {!selectionMode && !editPickMode && (
                    <ActionMenu
                        open={menuOpen}
                        onClose={closeMenu}
                        onEditItem={items.length > 0 ? enterEditPick : undefined}
                        onSelectItems={
                            items.length + folders.length > 0 ? enterSelection : undefined
                        }
                        onViewAll={categoryItems.length > 0 ? openViewAll : undefined}
                        onCreateFolder={() => setFolderFormOpen(true)}
                    />
                )}
            </header>

            <main className={styles.content}>
                {statusNotice}
                {status === 'ready' && items.length === 0 && folders.length === 0 && (
                    <EmptyState message="Nothing here yet. Tap + to add your first title." />
                )}
                {status === 'ready' && (items.length > 0 || folders.length > 0) && grid}
            </main>

            {!selectionMode && !editPickMode && <Fab onClick={openAddForm} />}

            <ItemPreview item={previewItem} onClose={closePreview} />
            <EpisodeTracker
                item={trackerItem}
                onClose={closeTracker}
                onToggle={toggleEpisode}
                onMarkAll={markAllEpisodes}
                onReset={resetEpisodes}
            />
            <FolderForm
                open={folderFormOpen}
                category={route.category}
                items={rootItems}
                onClose={() => setFolderFormOpen(false)}
                onSave={handleCreateFolder}
            />
            {viewAll && (
                <ViewAllGrid
                    category={route.category}
                    items={viewAllItems}
                    onSelect={jumpToItem}
                    onClose={() => setViewAll(false)}
                />
            )}

            {importInput}

            <Sidebar
                open={sidebarOpen}
                activeCategory={route.category}
                onSelect={selectCategory}
                onOpenSettings={openSettings}
                onClose={closeSidebar}
            />

            <ItemForm
                open={formOpen}
                item={editingItem}
                defaultCategory={route.category}
                folderId={null}
                onClose={closeForm}
                onSave={handleSave}
            />

            <ConfirmDialog
                open={confirmDeleteOpen}
                title="Delete selected"
                message={deleteMessage}
                confirmLabel="Delete"
                danger
                onConfirm={() => void confirmDelete()}
                onCancel={() => setConfirmDeleteOpen(false)}
            />

            <Toast toast={toast} onDismiss={dismissToast} />
        </div>
    )
}
