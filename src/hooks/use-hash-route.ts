import { useCallback, useEffect, useRef, useState } from 'react'
import { isCategory, type Category } from '../types/watchlist'

export type RouteView = 'category' | 'settings' | 'search'

export interface HashRoute {
    view: RouteView
    category: Category
    folderId: string | null
}

export const DEFAULT_ROUTE: HashRoute = {
    view: 'category',
    category: 'movie',
    folderId: null,
}

const FOLDER_PATTERN = /^folders\/([A-Za-z0-9-]+)$/

export function routeToHash(route: HashRoute): string {
    if (route.view === 'settings') return '#/settings'
    if (route.view === 'search') return `#/${route.category}/search`
    if (route.folderId) return `#/${route.category}/folders/${route.folderId}`
    return `#/${route.category}`
}

export function parseHash(hash: string): HashRoute | null {
    if (hash === '#/settings') {
        return { view: 'settings', category: DEFAULT_ROUTE.category, folderId: null }
    }
    const match = /^#\/([a-z]+)(?:\/(.+))?$/.exec(hash)
    if (!match) return null
    const [, category, rest] = match
    if (!isCategory(category)) return null
    if (!rest) return { view: 'category', category, folderId: null }
    if (rest === 'search') return { view: 'search', category, folderId: null }
    const folder = FOLDER_PATTERN.exec(rest)
    if (folder) return { view: 'category', category, folderId: folder[1] }
    return null
}

function readRoute(): HashRoute {
    return parseHash(window.location.hash) ?? DEFAULT_ROUTE
}

export function useHashRoute() {
    const [route, setRoute] = useState<HashRoute>(readRoute)
    const routeRef = useRef(route)

    useEffect(() => {
        routeRef.current = route
    }, [route])

    useEffect(() => {
        const canonical = routeToHash(readRoute())
        if (window.location.hash !== canonical) {
            window.history.replaceState(null, '', canonical)
        }

        const onHashChange = () => {
            const next = parseHash(window.location.hash)
            if (!next) {
                window.history.replaceState(null, '', routeToHash(DEFAULT_ROUTE))
                setRoute(DEFAULT_ROUTE)
                return
            }
            setRoute(next)
        }

        window.addEventListener('hashchange', onHashChange)
        return () => window.removeEventListener('hashchange', onHashChange)
    }, [])

    const navigate = useCallback((patch: Partial<HashRoute>) => {
        const next: HashRoute = { ...routeRef.current, ...patch }
        const hash = routeToHash(next)
        if (window.location.hash === hash) return
        window.history.replaceState(
            window.history.state,
            '',
            `${window.location.pathname}${window.location.search}${hash}`,
        )
        routeRef.current = next
        setRoute(next)
    }, [])

    return { route, navigate }
}
