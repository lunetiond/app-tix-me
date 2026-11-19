import { useCallback, useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'

const THEME_KEY = 'personal-cinema-theme'
const DEFAULT_THEME: Theme = 'light'

const THEME_COLORS: Record<Theme, string> = {
    light: '#f2f2f4',
    dark: '#1a1a1e',
}

function readStoredTheme(): Theme | null {
    try {
        const stored = localStorage.getItem(THEME_KEY)
        return stored === 'light' || stored === 'dark' ? stored : null
    } catch {
        return null
    }
}

function applyTheme(theme: Theme) {
    document.documentElement.setAttribute('data-theme', theme)

    document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', THEME_COLORS[theme])
}

export function useTheme() {
    const [theme, setThemeState] = useState<Theme>(
        () => readStoredTheme() ?? DEFAULT_THEME,
    )

    useEffect(() => {
        applyTheme(theme)
    }, [theme])

    const setTheme = useCallback((next: Theme) => {
        try {
            localStorage.setItem(THEME_KEY, next)
        } catch {
        }
        applyTheme(next)
        setThemeState(next)
    }, [])

    const toggleTheme = useCallback(() => {
        setTheme(theme === 'dark' ? 'light' : 'dark')
    }, [theme, setTheme])

    return { theme, setTheme, toggleTheme }
}