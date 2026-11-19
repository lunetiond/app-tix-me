export const MAX_SOURCE_BYTES = 15 * 1024 * 1024
export const MAX_WIDTH = 600
export const WEBP_QUALITY = 0.82

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export interface CompressedCover {
    blob: Blob
    mime: string
}

export function validateImageFile(file: File): string | null {
    if (!ALLOWED_TYPES.includes(file.type)) {
        return 'Only JPEG, PNG, or WebP images are supported.'
    }
    if (file.size > MAX_SOURCE_BYTES) {
        return 'Image is too large. Choose a file under 15 MB.'
    }
    return null
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string): Promise<Blob> {
    return new Promise((resolve, reject) => {
        canvas.toBlob(
            (blob) => {
                if (blob && blob.type === mime) {
                    resolve(blob)
                } else {
                    reject(new Error('Image compression failed.'))
                }
            },
            mime,
            WEBP_QUALITY,
        )
    })
}

export async function compressCover(file: File): Promise<CompressedCover> {
    const invalid = validateImageFile(file)
    if (invalid) throw new Error(invalid)

    let bitmap: ImageBitmap
    try {
        bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    } catch {
        throw new Error('This image could not be read. Try a different file.')
    }

    try {
        const scale = Math.min(1, MAX_WIDTH / bitmap.width)
        const width = Math.max(1, Math.round(bitmap.width * scale))
        const height = Math.max(1, Math.round(bitmap.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const context = canvas.getContext('2d')
        if (!context) throw new Error('Image compression failed.')
        context.drawImage(bitmap, 0, 0, width, height)

        let blob: Blob
        let mime: string
        try {
            blob = await canvasToBlob(canvas, 'image/webp')
            mime = 'image/webp'
        } catch {
            blob = await canvasToBlob(canvas, 'image/jpeg')
            mime = 'image/jpeg'
        }
        return { blob, mime }
    } finally {
        bitmap.close()
    }
}