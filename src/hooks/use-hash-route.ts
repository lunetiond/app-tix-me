import { useCallback, useEffect, useState } from 'react'
import { isCategory, type Category } from '../types/watchlist'

export interface HashRoute {
    category: Category
}

export const DEFAULT_ROUTE: HashRoute = { category: 'movie' }

export function routeToHash(route: HashRoute): string {
    return `#/${route.category}`
}

export function parseHash(hash: string): HashRoute | null {
    const match = /^#\/([a-z]+)$/.exec(hash)
    if (!match) return null
    const [, category] = match
    if (!isCategory(category)) return null
    return { category }
}

function readRoute(): HashRoute {
    return parseHash(window.location.hash) ?? DEFAULT_ROUTE
}

export function useHashRoute() {
    const [route, setRoute] = useState<HashRoute>(readRoute)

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

    const navigate = useCallback((next: HashRoute) => {
        const hash = routeToHash(next)
        if (window.location.hash === hash) return
        window.location.hash = hash
    }, [])

    return { route, navigate }
}