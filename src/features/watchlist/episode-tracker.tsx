import { BottomSheet } from '../../components/ui/bottom-sheet'
import {
    normalizeWatchedEpisodes,
    watchedCount,
    type WatchlistItem,
} from '../../types/watchlist'
import styles from './episode-tracker.module.css'

interface EpisodeTrackerProps {
    item: WatchlistItem | null
    onClose: () => void
    onToggle: (episode: number) => void
    onMarkAll: () => void
    onReset: () => void
}

export function EpisodeTracker({
    item,
    onClose,
    onToggle,
    onMarkAll,
    onReset,
}: EpisodeTrackerProps) {
    const watched = item ? watchedCount(item) : 0
    const total = item?.total_episodes ?? 0
    const watchedSet = new Set(
        item ? normalizeWatchedEpisodes(item.watched_episodes, item.total_episodes) : [],
    )
    const progress = total > 0 ? Math.round((watched / total) * 100) : 0
    const complete = total > 0 && watched >= total

    return (
        <BottomSheet open={Boolean(item)} title="Episodes" onClose={onClose}>
            {item && (
                <div className={styles.body}>
                    <div className={styles.summary}>
                        <div className={styles.summaryText}>
                            <p className={styles.itemTitle}>{item.title}</p>
                            <p
                                className={
                                    complete
                                        ? `${styles.status} ${styles.statusDone}`
                                        : styles.status
                                }
                            >
                                {complete && (
                                    <svg
                                        width="14"
                                        height="14"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        aria-hidden="true"
                                    >
                                        <path
                                            d="M5 12.5l4.5 4.5L19 7.5"
                                            stroke="currentColor"
                                            strokeWidth="3"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        />
                                    </svg>
                                )}
                                {watched} of {total} watched
                            </p>
                        </div>
                        <span className={styles.percent}>{progress}%</span>
                    </div>

                    <div
                        className={styles.progress}
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={total}
                        aria-valuenow={watched}
                        aria-label={`${watched} of ${total} episodes watched`}
                    >
                        <span className={styles.progressFill} style={{ width: `${progress}%` }} />
                    </div>

                    <div className={styles.actions}>
                        <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={onMarkAll}
                            disabled={complete}
                        >
                            Mark all watched
                        </button>
                        <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={onReset}
                            disabled={watched === 0}
                        >
                            Reset
                        </button>
                    </div>

                    <div className={styles.grid} role="group" aria-label="Episode checklist">
                        {Array.from({ length: total }, (_, index) => index + 1).map((episode) => {
                            const on = watchedSet.has(episode)
                            return (
                                <button
                                    key={episode}
                                    type="button"
                                    className={on ? `${styles.episode} ${styles.episodeOn}` : styles.episode}
                                    aria-pressed={on}
                                    aria-label={`Episode ${episode}, ${on ? 'watched' : 'not watched'}`}
                                    onClick={() => onToggle(episode)}
                                >
                                    {episode}
                                </button>
                            )
                        })}
                    </div>
                </div>
            )}
        </BottomSheet>
    )
}
