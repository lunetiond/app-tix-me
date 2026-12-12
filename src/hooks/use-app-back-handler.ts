import { useCallback, useEffect, useRef } from 'react'
import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { routeToHash, type HashRoute } from './use-hash-route'

export const EXIT_WINDOW_MS = 2000

const GUARD_STATE_KEY = '__appBackGuard'

export type BackAction =
    | 'dismiss-confirm'
    | 'close-form'
    | 'close-folder-form'
    | 'close-tracker'
    | 'close-preview'
    | 'close-sidebar'
    | 'close-view-all'
    | 'close-menu'
    | 'exit-edit-pick'
    | 'exit-selection'
    | 'back-to-category'

export interface BackSnapshot {
    route: HashRoute
    confirmDeleteOpen: boolean
    formOpen: boolean
    folderFormOpen: boolean
    trackerOpen: boolean
    previewOpen: boolean
    viewAllOpen: boolean
    sidebarOpen: boolean
    menuOpen: boolean
    selectionMode: boolean
    editPickMode: boolean
}

export function resolveBackAction(snapshot: BackSnapshot): BackAction | null {
    if (snapshot.confirmDeleteOpen) return 'dismiss-confirm'
    if (snapshot.formOpen) return 'close-form'
    if (snapshot.folderFormOpen) return 'close-folder-form'
    if (snapshot.trackerOpen) return 'close-tracker'
    if (snapshot.previewOpen) return 'close-preview'
    if (snapshot.sidebarOpen) return 'close-sidebar'
    if (snapshot.viewAllOpen) return 'close-view-all'
    if (snapshot.menuOpen) return 'close-menu'
    if (snapshot.editPickMode) return 'exit-edit-pick'
    if (snapshot.selectionMode) return 'exit-selection'
    if (snapshot.route.view !== 'category' || snapshot.route.folderId) return 'back-to-category'
    return null
}

function buildResetKey(snapshot: BackSnapshot): string {
    return [
        snapshot.route.view,
        snapshot.route.category,
        snapshot.route.folderId ?? '',
        snapshot.confirmDeleteOpen,
        snapshot.formOpen,
        snapshot.folderFormOpen,
        snapshot.trackerOpen,
        snapshot.previewOpen,
        snapshot.viewAllOpen,
        snapshot.sidebarOpen,
        snapshot.menuOpen,
        snapshot.selectionMode,
        snapshot.editPickMode,
    ].join('|')
}

interface UseAppBackHandlerOptions {
    snapshot: BackSnapshot
    onAction: (action: BackAction) => void
    onExitIntent: () => void
    exitWindowMs?: number
}

export function useAppBackHandler({
    snapshot,
    onAction,
    onExitIntent,
    exitWindowMs = EXIT_WINDOW_MS,
}: UseAppBackHandlerOptions) {
    const snapshotRef = useRef(snapshot)
    const onActionRef = useRef(onAction)
    const onExitIntentRef = useRef(onExitIntent)
    const exitWindowRef = useRef(exitWindowMs)
    const armedUntilRef = useRef(0)

    useEffect(() => {
        snapshotRef.current = snapshot
    })

    useEffect(() => {
        onActionRef.current = onAction
    }, [onAction])

    useEffect(() => {
        onExitIntentRef.current = onExitIntent
    }, [onExitIntent])

    useEffect(() => {
        exitWindowRef.current = exitWindowMs
    }, [exitWindowMs])

    const resetKey = buildResetKey(snapshot)
    useEffect(() => {
        armedUntilRef.current = 0
    }, [resetKey])

    const pushGuard = useCallback(() => {
        if (Capacitor.isNativePlatform()) return
        const state = window.history.state as Record<string, unknown> | null
        if (state && state[GUARD_STATE_KEY]) return
        window.history.pushState({ ...state, [GUARD_STATE_KEY]: true }, '')
    }, [])

    const exitApp = useCallback(() => {
        if (Capacitor.isNativePlatform()) {
            void App.exitApp()
            return
        }
        window.history.back()
    }, [])

    const syncCurrentEntry = useCallback(() => {
        if (Capacitor.isNativePlatform()) return
        const canonical = routeToHash(snapshotRef.current.route)
        if (window.location.hash === canonical) return
        window.history.replaceState(
            window.history.state,
            '',
            `${window.location.pathname}${window.location.search}${canonical}`,
        )
    }, [])

    const handleBack = useCallback(() => {
        syncCurrentEntry()
        const action = resolveBackAction(snapshotRef.current)
        if (action) {
            armedUntilRef.current = 0
            onActionRef.current(action)
            pushGuard()
            return
        }
        const now = Date.now()
        if (now < armedUntilRef.current) {
            armedUntilRef.current = 0
            exitApp()
            return
        }
        armedUntilRef.current = now + exitWindowRef.current
        onExitIntentRef.current()
        pushGuard()
    }, [exitApp, pushGuard, syncCurrentEntry])

    const handleBackRef = useRef(handleBack)
    useEffect(() => {
        handleBackRef.current = handleBack
    }, [handleBack])

    useEffect(() => {
        if (Capacitor.isNativePlatform()) return
        pushGuard()
        const onPopState = () => handleBackRef.current()
        window.addEventListener('popstate', onPopState)
        return () => window.removeEventListener('popstate', onPopState)
    }, [pushGuard])

    useEffect(() => {
        if (!Capacitor.isNativePlatform()) return
        let disposed = false
        let removeListener: (() => void) | undefined
        void App.addListener('backButton', () => handleBackRef.current()).then((handle) => {
            if (disposed) {
                void handle.remove()
                return
            }
            removeListener = () => void handle.remove()
        })
        return () => {
            disposed = true
            removeListener?.()
        }
    }, [])
}
