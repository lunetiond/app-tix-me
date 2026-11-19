import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useTheme } from '../src/hooks/use-theme'

function mockSystemPrefersDark(dark: boolean) {
    Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: vi.fn().mockImplementation((query: string) => ({
            matches: dark && query.includes('prefers-color-scheme: dark'),
            media: query,
            onchange: null,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })),
    })
}

describe('useTheme', () => {
    it('tema bawaan adalah light mode', () => {
        mockSystemPrefersDark(false)
        const { result } = renderHook(() => useTheme())
        expect(result.current.theme).toBe('light')
        expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    })

    it('tetap light meski preferensi sistem gelap', () => {
        mockSystemPrefersDark(true)
        const { result } = renderHook(() => useTheme())
        expect(result.current.theme).toBe('light')
    })

    it('menyimpan pilihan ke localstorage dan menerapkan atribut', () => {
        mockSystemPrefersDark(false)
        const { result } = renderHook(() => useTheme())
        act(() => result.current.setTheme('dark'))
        expect(result.current.theme).toBe('dark')
        expect(localStorage.getItem('personal-cinema-theme')).toBe('dark')
        expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    })

    it('tidak kembali ke default saat aplikasi dibuka ulang', () => {
        mockSystemPrefersDark(false)
        const first = renderHook(() => useTheme())
        act(() => first.result.current.setTheme('dark'))
        first.unmount()

        const second = renderHook(() => useTheme())
        expect(second.result.current.theme).toBe('dark')
        expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    })

    it('membaca tema tersimpan saat mount ulang', () => {
        mockSystemPrefersDark(true)
        localStorage.setItem('personal-cinema-theme', 'light')
        const { result } = renderHook(() => useTheme())
        expect(result.current.theme).toBe('light')
    })

    it('toggle membalik tema aktif', () => {
        mockSystemPrefersDark(false)
        const { result } = renderHook(() => useTheme())
        expect(result.current.theme).toBe('light')
        act(() => result.current.toggleTheme())
        expect(result.current.theme).toBe('dark')
        act(() => result.current.toggleTheme())
        expect(result.current.theme).toBe('light')
    })
})
