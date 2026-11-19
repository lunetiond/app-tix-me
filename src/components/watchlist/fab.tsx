import styles from './fab.module.css'

interface FabProps {
    onClick: () => void
}

export function Fab({ onClick }: FabProps) {
    return (
        <button type="button" className={styles.fab} aria-label="Add item" onClick={onClick}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
        </button>
    )
}