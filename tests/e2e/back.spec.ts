import { expect, test, type Page } from '@playwright/test'

async function pressBack(page: Page) {
    await page.evaluate(() => window.history.back())
    await page.waitForTimeout(150)
}

async function openMenu(page: Page) {
    await page.getByRole('button', { name: 'Open actions menu' }).click()
}

test.beforeEach(async ({ page }) => {
    await page.goto('/')
})

test('back menutup menu aksi lalu form tanpa keluar app', async ({ page }) => {
    await openMenu(page)
    await expect(page.getByRole('menuitem', { name: 'Select items' })).toBeVisible()
    await pressBack(page)
    await expect(page.getByRole('menuitem', { name: 'Select items' })).toBeHidden()
    expect(page.url()).toContain('#/movie')

    await page.getByRole('button', { name: 'Add item' }).click()
    await expect(page.getByRole('textbox', { name: 'Title' })).toBeVisible()
    await pressBack(page)
    await expect(page.getByRole('textbox', { name: 'Title' })).toBeHidden()
    await expect(page.getByRole('heading', { name: 'Movie' })).toBeVisible()
})

test('back keluar dari mode seleksi tanpa keluar app', async ({ page }) => {
    await page.getByRole('button', { name: 'Add item' }).click()
    await page.getByRole('textbox', { name: 'Title' }).fill('Back Test')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Preview Back Test' })).toBeVisible()
    await openMenu(page)
    await page.getByRole('menuitem', { name: 'Select items' }).click()
    await expect(page.getByText('0 selected')).toBeVisible()
    await pressBack(page)
    await expect(page.getByRole('button', { name: 'Add item' })).toBeVisible()
    await expect(page.getByRole('menuitem', { name: 'Select items' })).toBeHidden()
})

test('back menutup form folder yang sedang terbuka', async ({ page }) => {
    await openMenu(page)
    await page.getByRole('menuitem', { name: 'Create folder' }).click()
    await expect(page.getByLabel('Folder name')).toBeVisible()
    await pressBack(page)
    await expect(page.getByLabel('Folder name')).toBeHidden()
    expect(page.url()).toContain('#/movie')
})

test('back dari settings dan search kembali ke category', async ({ page }) => {
    await page.getByRole('button', { name: 'Open category menu' }).click()
    await page.getByRole('button', { name: 'Open settings' }).click()
    expect(page.url()).toContain('#/settings')
    await pressBack(page)
    await expect(page.getByRole('heading', { name: 'Movie' })).toBeVisible()
    expect(page.url()).toContain('#/movie')

    await page.getByRole('button', { name: 'Search titles' }).click()
    expect(page.url()).toContain('#/movie/search')
    await pressBack(page)
    await expect(page.getByRole('heading', { name: 'Movie' })).toBeVisible()
    expect(page.url()).toContain('#/movie')
})

test('back pertama di halaman utama hanya menampilkan isyarat, back kedua keluar', async ({
    page,
}) => {
    await pressBack(page)
    await expect(page.getByText('Press back again to exit.')).toBeVisible()
    expect(page.url()).toContain('#/movie')

    await pressBack(page)
    await expect.poll(() => page.url()).not.toContain('localhost')
})

test('membuka panel mereset jendela keluar', async ({ page }) => {
    await pressBack(page)
    await expect(page.getByText('Press back again to exit.')).toBeVisible()

    await openMenu(page)
    await pressBack(page)
    await expect(page.getByRole('menuitem', { name: 'Select items' })).toBeHidden()

    // tekanan ini tidak boleh langsung keluar karena jendela keluar sudah direset
    await pressBack(page)
    expect(page.url()).toContain('localhost')
})

test('back menutup preview, sidebar, view all, mode edit, dan dialog konfirmasi', async ({
    page,
}) => {
    await page.getByRole('button', { name: 'Add item' }).click()
    await page.getByRole('textbox', { name: 'Title' }).fill('Back Test')
    await page.getByRole('button', { name: 'Save', exact: true }).click()

    await page.getByRole('button', { name: 'Preview Back Test' }).click()
    await expect(page.getByRole('dialog', { name: 'Back Test preview' })).toBeVisible()
    await pressBack(page)
    await expect(page.getByRole('dialog', { name: 'Back Test preview' })).toBeHidden()

    await page.getByRole('button', { name: 'Open category menu' }).click()
    await expect(page.getByRole('button', { name: 'Open settings' })).toBeVisible()
    await pressBack(page)
    await expect(page.getByRole('button', { name: 'Open settings' })).toBeHidden()

    await openMenu(page)
    await page.getByRole('menuitem', { name: 'View all' }).click()
    await expect(page.getByRole('dialog', { name: 'View all Movie' })).toBeVisible()
    await pressBack(page)
    await expect(page.getByRole('dialog', { name: 'View all Movie' })).toBeHidden()

    await openMenu(page)
    await page.getByRole('menuitem', { name: 'Edit item' }).click()
    await expect(page.getByText('Tap an item to edit')).toBeVisible()
    await pressBack(page)
    await expect(page.getByRole('button', { name: 'Add item' })).toBeVisible()

    await openMenu(page)
    await page.getByRole('menuitem', { name: 'Select items' }).click()
    await page.getByRole('button', { name: 'Back Test, not selected' }).click()
    await page.getByRole('button', { name: 'Delete 1 selected items' }).click()
    const dialog = page.getByRole('alertdialog')
    await expect(dialog).toBeVisible()
    await pressBack(page)
    await expect(dialog).toBeHidden()
    await expect(page.getByText('1 selected')).toBeVisible()
    await pressBack(page)
    await expect(page.getByRole('button', { name: 'Add item' })).toBeVisible()
})

test('back menutup episode tracker', async ({ page }) => {
    await page.getByRole('button', { name: 'Open category menu' }).click()
    await page.getByRole('button', { name: 'Series', exact: true }).click()
    await page.getByRole('button', { name: 'Add item' }).click()
    await page.getByRole('textbox', { name: 'Title' }).fill('Tracked')
    await page.getByLabel('Total episodes').fill('12')
    await page.getByRole('button', { name: 'Save', exact: true }).click()

    await page.getByRole('button', { name: /Open episode tracker/ }).click()
    await expect(page.getByRole('dialog', { name: 'Episodes' })).toBeVisible()

    await pressBack(page)
    await expect(page.getByRole('dialog', { name: 'Episodes' })).toBeHidden()
    expect(page.url()).toContain('#/series')
})

test('back dari folder kembali ke category yang sama', async ({ page }) => {
    await page.getByRole('button', { name: 'Add item' }).click()
    await page.getByRole('textbox', { name: 'Title' }).fill('Folder Item')
    await page.getByRole('button', { name: 'Save', exact: true }).click()

    await openMenu(page)
    await page.getByRole('menuitem', { name: 'Create folder' }).click()
    await page.getByLabel('Folder name').fill('Favorites')
    await page.getByRole('button', { name: 'Folder Item, not selected' }).click()
    await page.getByRole('button', { name: 'Create folder', exact: true }).click()

    await page.getByRole('button', { name: /Open Favorites folder/ }).click()
    expect(page.url()).toContain('#/movie/folders/')
    await pressBack(page)
    await expect(page.getByRole('heading', { name: 'Movie' })).toBeVisible()
    expect(page.url()).toContain('#/movie')
})
