import emptyIllustration from '../../assets/empty-state.svg'
import styles from './empty-state.module.css'

interface EmptyStateProps {
    message: string
}

export function EmptyState({ message }: EmptyStateProps) {
    return (
        <div className={styles.root}>
            <img src={emptyIllustration} alt="" width={120} height={120} className={styles.icon} />
            <p className={styles.message}>{message}</p>
        </div>
    )
}