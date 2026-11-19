import { useEffect, useState } from 'react'

export type PresencePhase = 'enter' | 'exit'

interface PresenceState {
    mounted: boolean
    phase: PresencePhase
}

const EXIT_BUFFER = 60

export function usePresence(open: boolean, duration = 240): PresenceState {
    const [mounted, setMounted] = useState(open)
    const [phase, setPhase] = useState<PresencePhase>(open ? 'enter' : 'exit')

    useEffect(() => {
        if (open) {
            setMounted(true)
            setPhase('enter')
            return
        }
        setPhase('exit')
        const timer = window.setTimeout(() => setMounted(false), duration + EXIT_BUFFER)
        return () => window.clearTimeout(timer)
    }, [open, duration])

    return { mounted, phase }
}
