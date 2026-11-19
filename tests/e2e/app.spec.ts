import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import JSZip from 'jszip'

const PNG_1PX = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
)

const WEBP_BYTES = Buffer.from([
    0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56,
    0x50, 0x38, 0x20, 0x00, 0x00, 0x00, 0x00,
])

function manifest(items: unknown[]) {
    return {
        app: 'personal-cinema',
        schema_version: 1,
        exported_at: Date.now(),
        items,
    }
}

function backupItem(overrides: Record<string, unknown> = {}) {
    return {
        id: '22222222-2222-4222-8222-222222222222',
        title: 'Imported Title',
        category: 'movie',
        rating: 9,
        cover_mime: '',
        cover_file: null,
        order_index: 0,
        created_at: 1700000000000,
        ...overrides,
    }
}

async function makeZipBuffer(withCover = false): Promise<Buffer> {
    const zip = new JSZip()
    const item = backupItem(
        withCover
            ? {
                cover_mime: 'image/webp',
                cover_file: 'covers/22222222-2222-4222-8222-222222222222.webp',
            }
            : {},
    )
    zip.file('database.json', JSON.stringify(manifest([item])))
    if (withCover) {
        zip.file('covers/22222222-2222-4222-8222-222222222222.webp', WEBP_BYTES)
    }
    return zip.generateAsync({ type: 'nodebuffer' })
}

async function addItem(page: Page, title: string, withCover = false) {
    await page.getByRole('button', { name: 'Add item' }).click()
    if (withCover) {
        await page.locator('input[accept="image/*"]').setInputFiles({
            name: 'cover.png',
            mimeType: 'image/png',
            buffer: PNG_1PX,
        })
        await expect(page.getByAltText('Cover preview')).toBeVisible()
    }
    await page.getByLabel('Title').fill(title)
    await page.getByRole('button', { name: 'Add to library' }).click()
    await expect(page.getByRole('button', { name: `Edit ${title}` })).toBeVisible()
}

function editCard(page: Page, title: string) {
    return page.getByRole('button', { name: `Edit ${title}`, exact: true })
}

async function openMenu(page: Page) {
    await page.getByRole('button', { name: 'Open actions menu' }).click()
}

test.beforeEach(async ({ page }) => {
    await page.goto('/')
})

test('refresh di semua route tidak blank dan route invalid kembali ke default', async ({
    page,
}) => {
    for (const [category, label] of [
        ['movie', 'Movie'],
        ['series', 'Series'],
        ['anime', 'Anime'],
    ] as const) {
        await page.goto(`/#/${category}`)
        await expect(page.getByRole('heading', { name: label })).toBeVisible()
        await page.reload()
        await expect(page.getByRole('heading', { name: label })).toBeVisible()
    }
    await page.goto('/#/tidak-valid')
    await expect(page.getByRole('heading', { name: 'Movie' })).toBeVisible()
    expect(page.url()).toContain('#/movie')
})

test('tambah item tanpa cover bertahan setelah reload', async ({ page }) => {
    await addItem(page, 'Spirited Away')
    await expect(page.getByText('Added to your library.')).toBeVisible()
    await page.reload()
    await expect(editCard(page, 'Spirited Away')).toBeVisible()
})

test('tambah item dengan cover menampilkan gambar', async ({ page }) => {
    await addItem(page, 'With Cover', true)
    const img = editCard(page, 'With Cover').getByRole('img')
    await expect(img).toHaveAttribute('src', /^blob:/)
    await page.reload()
    await expect(editCard(page, 'With Cover').getByRole('img')).toHaveAttribute(
        'src',
        /^blob:/,
    )
})

test('tap kartu membuka edit, pindah kategori memindah grid', async ({ page }) => {
    await addItem(page, 'Move Me')
    await editCard(page, 'Move Me').click()
    await expect(page.getByLabel('Title')).toHaveValue('Move Me')
    await page.getByLabel('Title').fill('Moved')
    await page.getByRole('radio', { name: 'Series' }).click()
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByRole('heading', { name: 'Series' })).toBeVisible()
    await expect(editCard(page, 'Moved')).toBeVisible()
    expect(page.url()).toContain('#/series')
    await page.goto('/#/movie')
    await expect(page.getByText('Nothing here yet.', { exact: false })).toBeVisible()
})

test('kontrol rating plus menaikkan 0,1', async ({ page }) => {
    await addItem(page, 'Rated')
    await editCard(page, 'Rated').click()
    await page.getByRole('button', { name: 'Increase rating by 0.1' }).click()
    await expect(page.locator('output')).toHaveText('7.1')
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(editCard(page, 'Rated')).toContainText('7.1')
})

test('seleksi, konfirmasi, dan hapus banyak', async ({ page }) => {
    await addItem(page, 'One')
    await addItem(page, 'Two')
    await openMenu(page)
    await page.getByRole('menuitem', { name: 'Select items' }).click()
    await expect(page.getByRole('button', { name: 'Add item' })).toBeHidden()
    await page.getByRole('button', { name: 'One, not selected' }).click()
    await page.getByRole('button', { name: 'Two, not selected' }).click()
    await expect(page.getByText('2 selected')).toBeVisible()
    await page.getByRole('button', { name: 'Delete 2 selected items' }).click()
    await expect(page.getByRole('alertdialog')).toContainText('2 items')
    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(page.getByText('2 items deleted.')).toBeVisible()
    await expect(page.getByText('Nothing here yet.', { exact: false })).toBeVisible()
    await page.reload()
    await expect(page.getByText('Nothing here yet.', { exact: false })).toBeVisible()
})

test('escape membatalkan mode seleksi', async ({ page }) => {
    await addItem(page, 'Esc')
    await openMenu(page)
    await page.getByRole('menuitem', { name: 'Select items' }).click()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Add item' })).toBeVisible()
})

test('toggle tema bertahan setelah reload', async ({ page }) => {
    const before = await page.locator('html').getAttribute('data-theme')
    await openMenu(page)
    await page.getByRole('menuitem', { name: /mode$/ }).click()
    const after = await page.locator('html').getAttribute('data-theme')
    expect(after).not.toBe(before)
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', after!)
})

test('export backup menghasilkan zip dengan manifest dan covers', async ({ page }) => {
    await addItem(page, 'Exported', true)
    await openMenu(page)
    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('menuitem', { name: 'Export backup' }).click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(
        /^personal-cinema-backup-\d{4}-\d{2}-\d{2}\.zip$/,
    )
    const path = await download.path()
    const zip = await JSZip.loadAsync(await readFile(path))
    const manifestRaw = JSON.parse(await zip.file('database.json')!.async('string'))
    expect(manifestRaw.app).toBe('personal-cinema')
    expect(manifestRaw.schema_version).toBe(1)
    expect(manifestRaw.items).toHaveLength(1)
    expect(manifestRaw.items[0].title).toBe('Exported')
    const coverName = manifestRaw.items[0].cover_file as string
    expect(coverName).toMatch(/^covers\/.+\.webp$/)
    expect(zip.file(coverName)).toBeTruthy()
})

test('import backup sah menambahkan item dan menampilkan ringkasan', async ({ page }) => {
    const buffer = await makeZipBuffer(true)
    await page.locator('input[accept*="zip"]').setInputFiles({
        name: 'backup.zip',
        mimeType: 'application/zip',
        buffer,
    })
    await expect(page.getByText('Import done : 1 added, 0 updated, 0 skipped.')).toBeVisible()
    await expect(editCard(page, 'Imported Title')).toBeVisible()
    await page.reload()
    await expect(editCard(page, 'Imported Title')).toBeVisible()
})

test('import zip rusak ditolak dan data lama tidak berubah', async ({ page }) => {
    await addItem(page, 'Safe Item')
    await page.locator('input[accept*="zip"]').setInputFiles({
        name: 'broken.zip',
        mimeType: 'application/zip',
        buffer: Buffer.from([1, 2, 3, 4, 5]),
    })
    await expect(page.getByText('The backup file is not a readable ZIP archive.')).toBeVisible()
    await expect(editCard(page, 'Safe Item')).toBeVisible()
})

test('drag long press mengubah urutan dan bertahan setelah reload', async ({ page }) => {
    await addItem(page, 'Alpha')
    await addItem(page, 'Beta')
    await addItem(page, 'Gamma')

    const first = editCard(page, 'Alpha')
    const third = editCard(page, 'Gamma')
    const from = (await first.boundingBox())!
    const to = (await third.boundingBox())!

    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
    await page.mouse.down()
    await page.waitForTimeout(500)
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 })
    await page.waitForTimeout(150)
    await page.mouse.up()

    const cards = page.locator('main [role="button"]')
    await expect(cards.nth(0)).toContainText('Beta')
    await expect(cards.nth(2)).toContainText('Alpha')
    await page.reload()
    await expect(cards.nth(0)).toContainText('Beta')
    await expect(cards.nth(2)).toContainText('Alpha')
})

test('scroll cepat tidak memicu drag dan tidak membuka edit', async ({ page }) => {
    await addItem(page, 'Scroll Test')
    const card = editCard(page, 'Scroll Test')
    const box = (await card.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2, 10, { steps: 3 })
    await page.mouse.up()
    await expect(page.getByLabel('Title')).toBeHidden()
})

test('tidak ada permintaan jaringan eksternal', async ({ page }) => {
    const external: string[] = []
    page.on('request', (request) => {
        const url = request.url()
        if (
            !url.startsWith('http://localhost:4173') &&
            !url.startsWith('blob:') &&
            !url.startsWith('data:')
        ) {
            external.push(url)
        }
    })
    await page.reload()
    await addItem(page, 'Offline Check')
    await openMenu(page)
    await page.getByRole('menuitem', { name: /mode$/ }).click()
    expect(external).toEqual([])
})

test('koleksi 200 kartu : scroll, drag, lebar layar, dan backup besar', async ({ page }) => {
    await page.evaluate(async () => {
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
            const request = indexedDB.open('personal_cinema_db', 2)
            request.onsuccess = () => resolve(request.result)
            request.onerror = () => reject(request.error)
        })
        await new Promise<void>((resolve, reject) => {
            const tx = db.transaction('watchlist_items', 'readwrite')
            for (let i = 0; i < 200; i += 1) {
                tx.objectStore('watchlist_items').put({
                    id: `bulk-${i}`,
                    title: `Bulk Title ${i}`,
                    category: 'movie',
                    rating: 8,
                    cover_blob: null,
                    cover_mime: '',
                    order_index: i,
                    created_at: 1700000000000 + i,
                })
            }
            tx.oncomplete = () => resolve()
            tx.onerror = () => reject(tx.error)
        })
        db.close()
    })
    await page.reload()
    const cards = page.locator('main [role="button"]')
    await expect(cards).toHaveCount(200)

    for (const width of [360, 390, 412, 1280]) {
        await page.setViewportSize({ width, height: 844 })
        const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth > window.innerWidth,
        )
        expect(overflow).toBe(false)
    }
    await page.setViewportSize({ width: 390, height: 844 })

    await page.mouse.wheel(0, 6000)
    await page.waitForTimeout(200)
    await page.mouse.wheel(0, -6000)
    await page.waitForTimeout(200)

    const first = editCard(page, 'Bulk Title 0')
    const second = editCard(page, 'Bulk Title 1')
    const from = (await first.boundingBox())!
    const to = (await second.boundingBox())!
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
    await page.mouse.down()
    await page.waitForTimeout(500)
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 })
    await page.mouse.up()
    await expect(cards.nth(0)).toContainText('Bulk Title 1')

    await openMenu(page)
    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('menuitem', { name: 'Export backup' }).click()
    const download = await downloadPromise
    const zip = await JSZip.loadAsync(await readFile(await download.path()))
    const manifestRaw = JSON.parse(await zip.file('database.json')!.async('string'))
    expect(manifestRaw.items).toHaveLength(200)

    const buffer = await zip.generateAsync({ type: 'nodebuffer' })
    await page.locator('input[accept*="zip"]').setInputFiles({
        name: 'big-backup.zip',
        mimeType: 'application/zip',
        buffer,
    })
    await expect(
        page.getByText('Import done : 0 added, 200 updated, 0 skipped.'),
    ).toBeVisible()
    await expect(cards).toHaveCount(200)
})