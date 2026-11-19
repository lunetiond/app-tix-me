import type { ReactNode } from 'react'
import styles from './poster-grid.module.css'

interface PosterGridProps {
    children: ReactNode
}

export function PosterGrid({ children }: PosterGridProps) {
    return <div className={styles.grid}>{children}</div>
}