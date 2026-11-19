import styles from './selection-toolbar.module.css'

interface SelectionToolbarProps {
    count: number
    onCancel: () => void
    onDelete: () => void
}

export function SelectionToolbar({ count, onCancel, onDelete }: SelectionToolbarProps) {
    return (
        <div className={styles.row}>
            <button type="button" className={styles.cancelButton} onClick={onCancel}>
                Cancel
            </button>
            <span className={styles.count} role="status" aria-live="polite">
                {count} selected
            </span>
            <button
                type="button"
                className={styles.deleteButton}
                disabled={count === 0}
                aria-label={`Delete ${count} selected items`}
                onClick={onDelete}
            >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                        d="M4 7h16M9 7V5a1 1 0 011-1h4a1 1 0 011 1v2m-9 0l1 13h8l1-13"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
                Delete
            </button>
        </div>
    )
}