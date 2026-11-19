import { memo, type CSSProperties } from 'react'
import { useObjectUrl } from '../../hooks/use-object-url'
import type { WatchlistItem } from '../../types/watchlist'
import placeholder from '../../assets/poster-placeholder.svg'
import styles from './drag-stack.module.css'

const MAX_LAYERS = 3

const StackLayer = memo(function StackLayer({
    item,
    depth,
}: {
    item: WatchlistItem
    depth: number
}) {
    const coverUrl = useObjectUrl(item.cover_blob)
    return (
        <span
            className={styles.layer}
            style={{ '--depth': depth } as CSSProperties}
        >
            <img src={coverUrl ?? placeholder} alt="" draggable={false} />
        </span>
    )
})

export const DragStack = memo(function DragStack({ items }: { items: WatchlistItem[] }) {
    const layers = items.slice(0, MAX_LAYERS)
    return (
        <div className={styles.stack} aria-hidden="true">
            {[...layers].reverse().map((item, reversedIndex) => (
                <StackLayer
                    key={item.id}
                    item={item}
                    depth={layers.length - 1 - reversedIndex}
                />
            ))}
            <span className={styles.count}>{items.length}</span>
        </div>
    )
})
