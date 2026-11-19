import styles from './selection-toolbar.module.css'

interface EditPickToolbarProps {
    onCancel: () => void
}

export function EditPickToolbar({ onCancel }: EditPickToolbarProps) {
    return (
        <div className={styles.row}>
            <button type="button" className={styles.cancelButton} onClick={onCancel}>
                Cancel
            </button>
            <span className={styles.count} role="status">
                Tap an item to edit
            </span>
        </div>
    )
}
