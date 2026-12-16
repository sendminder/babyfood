import { newId, type Picture } from './model'

function compress(img: HTMLImageElement, edge: number, quality: number): Promise<Blob> {
  const scale = Math.min(edge / Math.max(img.naturalHeight, img.naturalWidth), 1)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('사진을 처리할 수 없어요. 다른 사진을 골라 주세요.')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(img, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => {
        canvas.width = canvas.height = 0
        if (blob) resolve(blob)
        else reject(new Error('사진 크기를 줄일 수 없어요. 다른 사진을 골라 주세요.'))
      },
      'image/jpeg',
      quality,
    ),
  )
}

export async function preparePicture(file: File): Promise<Picture> {
  if (file.size > 32 * 1024 * 1024) throw new Error('32 MB보다 작은 사진을 골라 주세요.')
  if (!/^image\/(png|jpe?g|webp|heic|heif|avif|gif)$/i.test(file.type))
    throw new Error('지원하지 않는 형식이에요. JPG나 PNG 사진을 골라 주세요.')
  const img = new Image()
  const url = URL.createObjectURL(file)
  try {
    img.src = url
    await img.decode()
    if (!img.naturalWidth || img.naturalWidth * img.naturalHeight > 60_000_000)
      throw new Error('사진 해상도가 너무 높아요. 작은 사진을 골라 주세요.')
    const image = await compress(img, 1200, 0.83)
    const thumb = await compress(img, 200, 0.74)
    return { id: newId(), image: await image.arrayBuffer(), thumb: await thumb.arrayBuffer() }
  } catch (error) {
    if (error instanceof Error && error.message.includes('사진')) throw error
    throw new Error('사진을 열 수 없어요. 다른 사진을 고르거나 사진 없이 남겨 주세요.')
  } finally {
    URL.revokeObjectURL(url)
    img.src = ''
  }
}
