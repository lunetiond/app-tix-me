import { CATEGORY_LABELS, type Category } from '../../types/watchlist'
import styles from './category-header.module.css'

interface CategoryHeaderProps {
    category: Category
    onOpenSidebar: () => void
    onOpenMenu: () => void
}

export function CategoryHeader({
    category,
    onOpenSidebar,
    onOpenMenu,
}: CategoryHeaderProps) {
    return (
        <div className={styles.row}>
            <button
                type="button"
                className={styles.iconButton}
                aria-label="Open category menu"
                onClick={onOpenSidebar}
            >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                        d="M4 7h16M4 12h16M4 17h16"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                    />
                </svg>
            </button>
            <h1 className={styles.title}>{CATEGORY_LABELS[category]}</h1>
            <button
                type="button"
                className={styles.iconButton}
                aria-label="Open actions menu"
                onClick={onOpenMenu}
            >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <circle cx="12" cy="5" r="1.8" />
                    <circle cx="12" cy="12" r="1.8" />
                    <circle cx="12" cy="19" r="1.8" />
                </svg>
            </button>
        </div>
    )
}