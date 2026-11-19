import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { BottomSheet } from '../../components/ui/bottom-sheet'
import { useObjectUrl } from '../../hooks/use-object-url'
import { compressCover, validateImageFile } from '../../lib/image-compression'
import {
    normalizeTitle,
    validateFolderName,
    type Category,
    type WatchlistItem,
} from '../../types/watchlist'
import type { FolderInput } from '../../db/watchlist-repository'
import placeholder from '../../assets/poster-placeholder.svg'
import styles from './folder-form.module.css'

interface FolderFormProps {
    open: boolean
    category: Category
    items: WatchlistItem[]
    onClose: () => void
    onSave: (input: FolderInput, itemIds: string[]) => Promise<void>
}

type CoverState = { status: 'empty' } | { status: 'set'; blob: Blob; mime: string }

function PickerCard({
    item,
    selected,
    onToggle,
}: {
    item: WatchlistItem
    selected: boolean
    onToggle: (id: string) => void
}) {
    const coverUrl = useObjectUrl(item.cover_blob)
    return (
        <button
            type="button"
            className={selected ? `${styles.pick} ${styles.pickOn}` : styles.pick}
            aria-pressed={selected}
            aria-label={`${item.title}, ${selected ? 'selected' : 'not selected'}`}
            onClick={() => onToggle(item.id)}
        >
            <span className={styles.pickCover}>
                <img src={coverUrl ?? placeholder} alt="" loading="lazy" draggable={false} />
                {selected && (
                    <span className={styles.pickCheck} aria-hidden="true">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                            <path
                                d="M5 12.5l4.5 4.5L19 7.5"
                                stroke="currentColor"
                                strokeWidth="3.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                        </svg>
                    </span>
                )}
            </span>
            <span className={styles.pickTitle}>{item.title}</span>
        </button>
    )
}

export function FolderForm({ open, category, items, onClose, onSave }: FolderFormProps) {
    const [name, setName] = useState('')
    const [cover, setCover] = useState<CoverState>({ status: 'empty' })
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
    const [compressing, setCompressing] = useState(false)
    const [coverError, setCoverError] = useState('')
    const [nameError, setNameError] = useState('')
    const [saveError, setSaveError] = useState('')
    const [saving, setSaving] = useState(false)
    const fileInputRef = useRef<HTMLInputElement>(null)

    useEffect(() => {
        if (!open) return
        setName('')
        setCover({ status: 'empty' })
        setSelectedIds(new Set())
        setCompressing(false)
        setCoverError('')
        setNameError('')
        setSaveError('')
        setSaving(false)
    }, [open])

    const coverUrl = useObjectUrl(cover.status === 'set' ? cover.blob : null)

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

    const toggle = (id: string) => {
        setSelectedIds((previous) => {
            const next = new Set(previous)
            if (next.has(id)) {
                next.delete(id)
            } else {
                next.add(id)
            }
            return next
        })
    }

    const handleSubmit = async () => {
        if (saving || compressing) return
        const error = validateFolderName(name)
        setNameError(error ?? '')
        if (error) return
        setSaving(true)
        setSaveError('')
        try {
            await onSave(
                {
                    name: normalizeTitle(name),
                    category,
                    cover_blob: cover.status === 'set' ? cover.blob : null,
                    cover_mime: cover.status === 'set' ? cover.mime : '',
                },
                [...selectedIds],
            )
        } catch (err) {
            setSaveError(err instanceof Error ? err.message : 'Saving failed. Please try again.')
            setSaving(false)
        }
    }

    return (
        <BottomSheet open={open} title="Create folder" onClose={onClose}>
            <div className={styles.form}>
                <div className={styles.field}>
                    <span className={styles.label} id="folder-cover-label">
                        Folder cover
                    </span>
                    <div className={styles.coverRow}>
                        <div className={styles.coverPreview}>
                            {coverUrl ? (
                                <img src={coverUrl} alt="Folder cover preview" />
                            ) : (
                                <span className={styles.coverEmpty}>
                                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                                        <path
                                            d="M3.5 7.5A2.5 2.5 0 016 5h3.2l2 2.4H18a2.5 2.5 0 012.5 2.5v7.6A2.5 2.5 0 0118 20H6a2.5 2.5 0 01-2.5-2.5z"
                                            stroke="currentColor"
                                            strokeWidth="1.8"
                                            strokeLinejoin="round"
                                        />
                                    </svg>
                                </span>
                            )}
                        </div>
                        <div className={styles.coverActions}>
                            <button
                                type="button"
                                className={styles.secondaryButton}
                                disabled={compressing}
                                aria-labelledby="folder-cover-label"
                                onClick={() => fileInputRef.current?.click()}
                            >
                                {compressing
                                    ? 'Processing…'
                                    : coverUrl
                                        ? 'Change cover'
                                        : 'Choose cover'}
                            </button>
                            {coverUrl && (
                                <button
                                    type="button"
                                    className={styles.ghostButton}
                                    onClick={() => setCover({ status: 'empty' })}
                                >
                                    Remove cover
                                </button>
                            )}
                        </div>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            className={styles.hiddenInput}
                            aria-label="Choose folder cover"
                            onChange={handleFile}
                        />
                    </div>
                    {coverError && <p className={styles.errorText}>{coverError}</p>}
                </div>

                <div className={styles.field}>
                    <label className={styles.label} htmlFor="folder-name">
                        Folder name
                    </label>
                    <input
                        id="folder-name"
                        type="text"
                        className={styles.textInput}
                        value={name}
                        maxLength={80}
                        autoComplete="off"
                        onChange={(event) => setName(event.target.value)}
                    />
                    {nameError && <p className={styles.errorText}>{nameError}</p>}
                </div>

                <div className={styles.field}>
                    <div className={styles.pickerHeader}>
                        <span className={styles.label}>Add items</span>
                        <span className={styles.counter}>{selectedIds.size} selected</span>
                    </div>
                    {items.length === 0 ? (
                        <p className={styles.hint}>
                            Every item in this category is already inside a folder.
                        </p>
                    ) : (
                        <div className={styles.picker}>
                            {items.map((item) => (
                                <PickerCard
                                    key={item.id}
                                    item={item}
                                    selected={selectedIds.has(item.id)}
                                    onToggle={toggle}
                                />
                            ))}
                        </div>
                    )}
                </div>

                {saveError && <p className={styles.errorText}>{saveError}</p>}

                <button
                    type="button"
                    className={styles.saveButton}
                    disabled={saving || compressing}
                    onClick={() => void handleSubmit()}
                >
                    {saving ? 'Creating…' : 'Create folder'}
                </button>
            </div>
        </BottomSheet>
    )
}
