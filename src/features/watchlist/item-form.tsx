import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { BottomSheet } from '../../components/ui/bottom-sheet'
import { useObjectUrl } from '../../hooks/use-object-url'
import { usePresence } from '../../hooks/use-presence'
import { compressCover, validateImageFile } from '../../lib/image-compression'
import {
    formatRating,
    normalizeEpisodeCount,
    normalizeTitle,
    normalizeWatchedEpisodes,
    usesEpisodes,
    validateRating,
    validateTitle,
    validateTotalEpisodes,
    type Category,
    type WatchlistItem,
} from '../../types/watchlist'
import type { UpdateItemInput } from '../../db/watchlist-repository'
import styles from './item-form.module.css'

interface ItemFormProps {
    open: boolean
    item: WatchlistItem | null
    defaultCategory: Category
    folderId?: string | null
    onClose: () => void
    onSave: (input: UpdateItemInput, id: string | null) => Promise<void>
}

type CoverState = { status: 'unchanged' } | { status: 'set'; blob: Blob; mime: string }

interface FieldErrors {
    title?: string
    rating?: string
    episodes?: string
}

function clampRating(value: number): number {
    return Math.min(10, Math.max(1, Math.round(value * 10) / 10))
}

export function ItemForm({
    open,
    item,
    defaultCategory,
    folderId = null,
    onClose,
    onSave,
}: ItemFormProps) {
    const [title, setTitle] = useState('')
    const [rating, setRating] = useState(7)
    const [totalEpisodes, setTotalEpisodes] = useState('')
    const [cover, setCover] = useState<CoverState>({ status: 'unchanged' })
    const [compressing, setCompressing] = useState(false)
    const [coverError, setCoverError] = useState('')
    const [errors, setErrors] = useState<FieldErrors>({})
    const [saveError, setSaveError] = useState('')
    const [saving, setSaving] = useState(false)
    const [coverOpen, setCoverOpen] = useState(false)
    const lightbox = usePresence(coverOpen, 200)
    const fileInputRef = useRef<HTMLInputElement>(null)

    const category = item?.category ?? defaultCategory
    const isAdding = item === null
    const tracksEpisodes = usesEpisodes(category)

    useEffect(() => {
        if (!open) return
        setTitle(item?.title ?? '')
        setRating(item?.rating ?? 7)
        setTotalEpisodes(
            item && item.total_episodes > 0 ? String(item.total_episodes) : '',
        )
        setCover({ status: 'unchanged' })
        setCompressing(false)
        setCoverError('')
        setErrors({})
        setSaveError('')
        setSaving(false)
        setCoverOpen(false)
    }, [open, item, defaultCategory])

    const previewBlob = cover.status === 'set' ? cover.blob : (item?.cover_blob ?? null)
    const previewUrl = useObjectUrl(previewBlob)

    useEffect(() => {
        if (!coverOpen) return
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return
            event.stopPropagation()
            setCoverOpen(false)
        }
        document.addEventListener('keydown', onKeyDown, true)
        return () => document.removeEventListener('keydown', onKeyDown, true)
    }, [coverOpen])

    const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (!file) return
        const invalid = validateImageFile(file)
        if (invalid) {
            setCoverError(invalid)
            return
        }
        setCompressing(true)
        setCoverError('')
        try {
            const result = await compressCover(file)
            setCover({ status: 'set', blob: result.blob, mime: result.mime })
        } catch (error) {
            setCoverError(
                error instanceof Error ? error.message : 'This image could not be processed.',
            )
        } finally {
            setCompressing(false)
        }
    }

    const resolveCover = (): { blob: Blob | null; mime: string } => {
        if (cover.status === 'set') return { blob: cover.blob, mime: cover.mime }
        return { blob: item?.cover_blob ?? null, mime: item?.cover_mime ?? '' }
    }

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault()
        if (saving || compressing) return

        const nextErrors: FieldErrors = {}
        const titleError = validateTitle(title)
        if (titleError) nextErrors.title = titleError
        const ratingError = validateRating(rating)
        if (ratingError) nextErrors.rating = ratingError
        const episodesValue =
            tracksEpisodes && totalEpisodes.trim().length > 0
                ? Number(totalEpisodes)
                : 0
        const episodesError =
            tracksEpisodes && episodesValue > 0
                ? validateTotalEpisodes(episodesValue)
                : null
        if (episodesError) nextErrors.episodes = episodesError
        setErrors(nextErrors)
        if (Object.keys(nextErrors).length > 0) return

        const resolved = resolveCover()
        const total = tracksEpisodes ? normalizeEpisodeCount(episodesValue) : 0
        const previousWatched = item?.watched_episodes ?? []
        setSaving(true)
        setSaveError('')
        try {
            await onSave(
                {
                    title: normalizeTitle(title),
                    category,
                    rating,
                    cover_blob: resolved.blob,
                    cover_mime: resolved.mime,
                    folder_id: item?.folder_id ?? folderId,
                    total_episodes: total,
                    watched_episodes: normalizeWatchedEpisodes(previousWatched, total),
                },
                item?.id ?? null,
            )
        } catch (error) {
            setSaveError(
                error instanceof Error ? error.message : 'Saving failed. Please try again.',
            )
            setSaving(false)
        }
    }

    const coverClickable = isAdding && Boolean(previewUrl)

    return (
        <>
            <BottomSheet open={open} title={item ? 'Edit item' : 'Add item'} onClose={onClose}>
                <form className={styles.form} onSubmit={handleSubmit} noValidate>
                    <div className={styles.field}>
                        <span className={styles.label} id="cover-label">
                            Cover
                        </span>
                        <div className={styles.coverRow}>
                            <button
                                type="button"
                                className={styles.coverPreview}
                                aria-label="Open cover preview"
                                disabled={!coverClickable}
                                onClick={() => setCoverOpen(true)}
                            >
                                {previewUrl ? (
                                    <img
                                        src={previewUrl}
                                        alt="Cover preview"
                                        className={styles.coverImage}
                                    />
                                ) : (
                                    <span className={styles.coverEmpty}>No cover</span>
                                )}
                            </button>
                            <div className={styles.coverActions}>
                                <button
                                    type="button"
                                    className={styles.secondaryButton}
                                    disabled={compressing}
                                    onClick={() => fileInputRef.current?.click()}
                                >
                                    {compressing
                                        ? 'Processing…'
                                        : previewUrl
                                            ? 'Change image'
                                            : 'Choose image'}
                                </button>
                            </div>
                        </div>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            className={styles.hiddenInput}
                            aria-labelledby="cover-label"
                            onChange={handleFile}
                        />
                        {coverError && <p className={styles.errorText}>{coverError}</p>}
                    </div>

                    <div className={styles.field}>
                        <label className={styles.label} htmlFor="item-title">
                            Title
                        </label>
                        <input
                            id="item-title"
                            type="text"
                            className={styles.textInput}
                            value={title}
                            maxLength={120}
                            autoComplete="off"
                            onChange={(event) => setTitle(event.target.value)}
                        />
                        {errors.title && <p className={styles.errorText}>{errors.title}</p>}
                    </div>

                    <div className={styles.field}>
                        <span className={styles.label} id="rating-label">
                            Rating
                        </span>
                        <div className={styles.ratingRow}>
                            <button
                                type="button"
                                className={styles.stepButton}
                                aria-label="Decrease rating by 0.1"
                                onClick={() => setRating((value) => clampRating(value - 0.1))}
                            >
                                −
                            </button>
                            <output className={styles.ratingValue} aria-live="polite">
                                {formatRating(rating)}
                            </output>
                            <button
                                type="button"
                                className={styles.stepButton}
                                aria-label="Increase rating by 0.1"
                                onClick={() => setRating((value) => clampRating(value + 0.1))}
                            >
                                +
                            </button>
                        </div>
                        <input
                            type="range"
                            min={1}
                            max={10}
                            step={0.1}
                            value={rating}
                            className={styles.slider}
                            aria-labelledby="rating-label"
                            aria-valuetext={`${formatRating(rating)} out of 10`}
                            onChange={(event) => setRating(clampRating(Number(event.target.value)))}
                        />
                        {errors.rating && <p className={styles.errorText}>{errors.rating}</p>}
                    </div>

                    {tracksEpisodes && (
                        <div className={styles.field}>
                            <label className={styles.label} htmlFor="item-episodes">
                                Total episodes
                            </label>
                            <input
                                id="item-episodes"
                                type="number"
                                inputMode="numeric"
                                min={1}
                                max={999}
                                step={1}
                                className={styles.textInput}
                                value={totalEpisodes}
                                placeholder="Leave empty if not tracked"
                                onChange={(event) => setTotalEpisodes(event.target.value)}
                            />
                            <p className={styles.helperText}>
                                Episode progress is tracked from the poster badge.
                            </p>
                            {errors.episodes && (
                                <p className={styles.errorText}>{errors.episodes}</p>
                            )}
                        </div>
                    )}

                    {saveError && <p className={styles.errorText}>{saveError}</p>}

                    <button
                        type="submit"
                        className={styles.saveButton}
                        disabled={saving || compressing}
                    >
                        {saving ? 'Saving…' : 'Save'}
                    </button>
                </form>
            </BottomSheet>

            {open && coverClickable && lightbox.mounted && previewUrl && (
                <div
                    className={styles.lightbox}
                    data-phase={lightbox.phase}
                    role="dialog"
                    aria-modal="true"
                    aria-label="Cover preview"
                >
                    <div
                        className={styles.lightboxOverlay}
                        onClick={() => setCoverOpen(false)}
                        aria-hidden="true"
                    />
                    <img className={styles.lightboxImage} src={previewUrl} alt="Cover preview" />
                    <button
                        type="button"
                        className={styles.lightboxClose}
                        aria-label="Close cover preview"
                        onClick={() => setCoverOpen(false)}
                    >
                        <svg
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            aria-hidden="true"
                        >
                            <path
                                d="M6 6l12 12M18 6L6 18"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                            />
                        </svg>
                    </button>
                </div>
            )}
        </>
    )
}
