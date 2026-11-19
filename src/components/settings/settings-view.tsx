import type { Theme } from '../../hooks/use-theme'
import styles from './settings-view.module.css'

interface SettingsViewProps {
    theme: Theme
    busy: boolean
    onBack: () => void
    onThemeChange: (theme: Theme) => void
    onExportBackup: () => void
    onImportBackup: () => void
}

export function SettingsView({
    theme,
    busy,
    onBack,
    onThemeChange,
    onExportBackup,
    onImportBackup,
}: SettingsViewProps) {
    return (
        <div className={styles.root}>
            <header className={styles.header}>
                <button
                    type="button"
                    className={styles.iconButton}
                    aria-label="Back to library"
                    onClick={onBack}
                >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                            d="M14.5 5L8 12l6.5 7"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>
                </button>
                <h1 className={styles.title}>Settings</h1>
            </header>

            <div className={styles.content}>
                <section className={styles.section} aria-labelledby="settings-appearance">
                    <h2 className={styles.sectionTitle} id="settings-appearance">
                        Appearance
                    </h2>
                    <div className={styles.card}>
                        <div className={styles.row}>
                            <span className={styles.rowText}>
                                <span className={styles.rowTitle}>Theme</span>
                                <span className={styles.rowCaption}>
                                    Switch between light and dark colors
                                </span>
                            </span>
                            <span
                                className={styles.segmented}
                                role="group"
                                aria-label="Theme"
                                data-active={theme}
                            >
                                <span className={styles.pill} aria-hidden="true" />
                                <button
                                    type="button"
                                    className={
                                        theme === 'light'
                                            ? `${styles.segment} ${styles.segmentActive}`
                                            : styles.segment
                                    }
                                    aria-pressed={theme === 'light'}
                                    onClick={() => onThemeChange('light')}
                                >
                                    Light
                                </button>
                                <button
                                    type="button"
                                    className={
                                        theme === 'dark'
                                            ? `${styles.segment} ${styles.segmentActive}`
                                            : styles.segment
                                    }
                                    aria-pressed={theme === 'dark'}
                                    onClick={() => onThemeChange('dark')}
                                >
                                    Dark
                                </button>
                            </span>
                        </div>
                    </div>
                </section>

                <section className={styles.section} aria-labelledby="settings-backup">
                    <h2 className={styles.sectionTitle} id="settings-backup">
                        Backup
                    </h2>
                    <div className={styles.card}>
                        <button
                            type="button"
                            className={styles.rowButton}
                            disabled={busy}
                            onClick={onExportBackup}
                        >
                            <span className={styles.iconBox} aria-hidden="true">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                    <path
                                        d="M12 14V4m0 0L8 8m4-4l4 4M5 19h14"
                                        stroke="currentColor"
                                        strokeWidth="1.8"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                            </span>
                            <span className={styles.rowText}>
                                <span className={styles.rowTitle}>Export backup</span>
                                <span className={styles.rowCaption}>
                                    Save a .zip copy of your library
                                </span>
                            </span>
                        </button>
                        <button
                            type="button"
                            className={styles.rowButton}
                            disabled={busy}
                            onClick={onImportBackup}
                        >
                            <span className={styles.iconBox} aria-hidden="true">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                    <path
                                        d="M12 4v10m0 0l-4-4m4 4l4-4M5 19h14"
                                        stroke="currentColor"
                                        strokeWidth="1.8"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                            </span>
                            <span className={styles.rowText}>
                                <span className={styles.rowTitle}>Import backup</span>
                                <span className={styles.rowCaption}>
                                    Restore items and folders from a backup file
                                </span>
                            </span>
                        </button>
                    </div>
                </section>

                <section className={styles.section} aria-labelledby="settings-about">
                    <h2 className={styles.sectionTitle} id="settings-about">
                        About
                    </h2>
                    <div className={styles.card}>
                        <div className={styles.row}>
                            <span className={styles.rowText}>
                                <span className={styles.rowTitle}>TIX ME</span>
                                <span className={styles.rowCaption}>Version 0.1.0</span>
                            </span>
                        </div>
                    </div>
                </section>
            </div>
        </div>
    )
}
