import { exportBackup } from '../../lib/backup-export'
import { importBackup, type ImportSummary } from '../../lib/backup-import'
import { getAllItems } from '../../db/watchlist-repository'
import { storageErrorMessage } from '../../db/database'
import { CATEGORIES, type Category } from '../../types/watchlist'

export async function runExportBackup(): Promise<number> {
    try {
        return await exportBackup()
    } catch (error) {
        if (error instanceof Error) throw error
        throw new Error(storageErrorMessage(error))
    }
}

export async function runImportBackup(file: File): Promise<ImportSummary> {
    try {
        return await importBackup(file)
    } catch (error) {
        if (error instanceof Error) throw error
        throw new Error(storageErrorMessage(error))
    }
}

export async function firstNonEmptyCategory(): Promise<Category | null> {
    const items = await getAllItems()
    for (const category of CATEGORIES) {
        if (items.some((item) => item.category === category)) return category
    }
    return null
}