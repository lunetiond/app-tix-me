import styles from './selection-toolbar.module.css'

interface SelectionToolbarProps {
    count: number
    onCancel: () => void
    onDelete: () => void
    onRemove?: () => void
}

export function SelectionToolbar({ count, onCancel, onDelete, onRemove }: SelectionToolbarProps) {
    return (
        <div className={styles.row}>
            <button type="button" className={styles.cancelButton} onClick={onCancel}>
                Cancel
            </button>
            <span className={styles.count} role="status" aria-live="polite">
                {count} selected
            </span>
            {onRemove && (
                <button
                    type="button"
                    className={styles.removeButton}
                    disabled={count === 0}
                    aria-label={`Remove ${count} selected items from folder`}
                    onClick={onRemove}
                >
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                            d="M10 5H6a2 2 0 00-2 2v10a2 2 0 002 2h4"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                        <path
                            d="M14 8l4 4-4 4M9.5 12H18"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>
                    Remove
                </button>
            )}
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
