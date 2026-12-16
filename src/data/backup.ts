import { z } from 'zod'
import { db, pictureBytes, readDiary } from './store'
import { mealSchema, observationSchema, planSchema, profileSchema, type Diary, type Picture } from './model'
import { recipeById } from './food'

// v1: magic | 16-byte salt | 8-byte random nonce prefix | framed encrypted catalogue | images.
// Frame lengths are unsigned big-endian. Each authenticated frame uses a separate counter IV.
const signature = 'HANIP01!'
const sizeLimit = 384 * 1024 * 1024
const encoder = new TextEncoder()
const schema = z.object({
  format: z.literal(1),
  created: z.string().max(50),
  profile: profileSchema,
  meals: z.array(mealSchema).max(30000),
  plans: z.array(planSchema).max(30000),
  observations: z.array(observationSchema).max(50000),
  images: z.array(z.string().max(100)).max(30000),
})
type Catalogue = z.infer<typeof schema>
type Archive = { catalogue: Catalogue; pictures: Picture[] }
function supported() {
  if (!globalThis.crypto?.subtle) throw new Error('암호화 기능을 사용하려면 보안 연결에서 열어 주세요.')
}
function verify(d: Catalogue) {
  const unique = (xs: string[]) => new Set(xs).size === xs.length
  const mealIds = new Set(d.meals.map((m) => m.id))
  const photoIds = d.meals.flatMap((m) => (m.photoId ? [m.photoId] : []))
  if (
    !unique(d.plans.map((p) => p.id)) ||
    !unique(d.observations.map((o) => o.id)) ||
    mealIds.size !== d.meals.length ||
    !unique(d.meals.flatMap((m) => (m.planId ? [m.planId] : []))) ||
    d.observations.some((o) => !mealIds.has(o.mealId)) ||
    !unique(photoIds) ||
    !unique(d.images) ||
    photoIds.length !== d.images.length ||
    photoIds.some((id) => !d.images.includes(id)) ||
    d.plans.some((p) => !p.manual && !recipeById(p.recipeId))
  ) {
    throw new Error('백업에 빠지거나 중복된 항목이 있어요.')
  }
}
async function keyFor(pass: string, header: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(pass), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: header.slice(8, 24) },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}
function params(header: Uint8Array<ArrayBuffer>, counter: number) {
  const iv = new Uint8Array(12)
  iv.set(header.slice(24, 32))
  new DataView(iv.buffer).setUint32(8, counter)
  return { name: 'AES-GCM', iv, additionalData: header }
}

export async function exportArchive(password: string, progress?: (n: number) => void) {
  supported()
  if (password.length < 8) throw new Error('암호는 8자 이상으로 만들어 주세요.')
  // Snapshot IDs before reading individual immutable photos. Do not keep a second full album in memory.
  const { data, images } = await db.transaction('r', db.tables, async () => ({
    data: await readDiary(),
    images: await db.pictures.toCollection().primaryKeys(),
  }))
  const catalogue = schema.parse({ format: 1, created: new Date().toISOString(), ...data, images })
  verify(catalogue)
  const header = crypto.getRandomValues(new Uint8Array(32))
  header.set(encoder.encode(signature))
  const key = await keyFor(password, header)
  const parts: BlobPart[] = [header]
  let bytesWritten = header.byteLength
  let counter = 0
  async function pushFrame(data: ArrayBuffer) {
    const bytes = await crypto.subtle.encrypt(params(header, counter++), key, data)
    if (bytes.byteLength > 16 * 1024 * 1024) throw new Error('한 항목의 크기가 백업 한도를 넘었어요.')
    const length = new Uint8Array(4)
    new DataView(length.buffer).setUint32(0, bytes.byteLength)
    bytesWritten += length.byteLength + bytes.byteLength
    if (bytesWritten > sizeLimit)
      throw new Error('백업 파일이 384 MB를 넘었어요. 기존 기록은 그대로 유지됩니다.')
    parts.push(new Blob([length, bytes]))
  }
  await pushFrame(encoder.encode(JSON.stringify(catalogue)).buffer)
  for (const [i, id] of images.entries()) {
    const [image, thumb] = await Promise.all([pictureBytes(id, false), pictureBytes(id, true)])
    if (!image || !thumb) throw new Error('도중에 사진이 바뀌었어요. 다시 백업해 주세요.')
    await pushFrame(image)
    await pushFrame(thumb)
    progress?.(Math.round(((i + 1) / images.length) * 100))
  }
  const file = new Blob(parts, { type: 'application/octet-stream' })
  if (file.size > sizeLimit) throw new Error('백업 파일이 384 MB를 넘었어요. 기존 기록은 그대로 유지됩니다.')
  return file
}
export async function openArchive(
  file: Blob,
  password: string,
  progress?: (n: number) => void,
): Promise<Archive> {
  supported()
  if (file.size > sizeLimit || file.size < 52)
    throw new Error('올바른 크기의 한입달력 백업 파일을 선택해 주세요.')
  const header = new Uint8Array(await file.slice(0, 32).arrayBuffer())
  if (new TextDecoder().decode(header.slice(0, 8)) !== signature)
    throw new Error('이 버전에서 지원하는 한입달력 백업 파일이 아니에요.')
  const key = await keyFor(password, header)
  let cursor = 32,
    counter = 0
  async function next() {
    const length = new DataView(await file.slice(cursor, cursor + 4).arrayBuffer()).getUint32(0)
    cursor += 4
    if (length < 16 || length > 16 * 1024 * 1024 || cursor + length > file.size) throw new Error('frame')
    const bytes = await file.slice(cursor, cursor + length).arrayBuffer()
    cursor += length
    return crypto.subtle.decrypt(params(header, counter++), key, bytes)
  }
  async function image() {
    const buffer = await next()
    if (
      !new Uint8Array(buffer).slice(0, 3).every((x, i) => x === [255, 216, 255][i]) ||
      buffer.byteLength < 4
    )
      throw new Error('format')
    return buffer
  }
  try {
    const catalogue = schema.parse(JSON.parse(new TextDecoder().decode(await next())))
    verify(catalogue)
    const pictures: Picture[] = []
    for (const [i, id] of catalogue.images.entries()) {
      pictures.push({ id, image: await image(), thumb: await image() })
      progress?.(Math.round(((i + 1) / catalogue.images.length) * 100))
    }
    if (cursor !== file.size) throw new Error('length')
    return { catalogue, pictures }
  } catch {
    throw new Error('암호가 맞지 않거나 파일이 손상됐어요. 기존 기록은 그대로예요.')
  }
}
export async function restoreArchive({ catalogue, pictures }: Archive) {
  const data: Diary = schema.parse(catalogue)
  verify(catalogue)
  if (pictures.length !== catalogue.images.length || pictures.some((p, i) => p.id !== catalogue.images[i]))
    throw new Error('사진이 일치하지 않아요.')
  // One IndexedDB transaction. Any write failure rolls back the entire replacement.
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) await table.clear()
    await db.profiles.put(data.profile)
    await db.meals.bulkAdd(data.meals)
    await db.plans.bulkAdd(data.plans)
    await db.observations.bulkAdd(data.observations)
    await db.pictures.bulkAdd(pictures.map(({ id, image }) => ({ id, image })))
    await db.thumbnails.bulkAdd(pictures.map(({ id, thumb }) => ({ id, thumb })))
  })
}
export type OpenArchive = Awaited<ReturnType<typeof openArchive>>
