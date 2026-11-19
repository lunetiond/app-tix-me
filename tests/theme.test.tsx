import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useTheme } from '../src/hooks/use-theme'

describe('useTheme', () => {
    it('default mengikuti preferensi sistem (mock gelap)', () => {
        const { result } = renderHook(() => useTheme())
        expect(result.current.theme).toBe('dark')
        expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    })

    it('menyimpan pilihan ke localstorage dan menerapkan atribut', () => {
        const { result } = renderHook(() => useTheme())
        act(() => result.current.setTheme('light'))
        expect(result.current.theme).toBe('light')
        expect(localStorage.getItem('personal-cinema-theme')).toBe('light')
        expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    })

    it('membaca tema tersimpan saat mount ulang', () => {
        localStorage.setItem('personal-cinema-theme', 'light')
        const { result } = renderHook(() => useTheme())
        expect(result.current.theme).toBe('light')
    })

    it('toggle membalik tema aktif', () => {
        const { result } = renderHook(() => useTheme())
        act(() => result.current.toggleTheme())
        expect(result.current.theme).toBe('light')
        act(() => result.current.toggleTheme())
        expect(result.current.theme).toBe('dark')
    })
})