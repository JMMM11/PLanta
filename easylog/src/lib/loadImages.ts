/**
 * Fetches the images, reporting progress in 0..1 (bytes against Content-Length when every file has one,
 * otherwise finished files), and decodes them to ImageBitmaps. Progress never goes backwards.
 */
export async function loadImages(
  urls: string[],
  onProgress: (progress: number) => void,
  signal: AbortSignal,
): Promise<ImageBitmap[]> {
  const loaded = urls.map(() => 0)
  const totals: (number | null)[] = urls.map(() => null) // null: headers not in yet, 0: no Content-Length
  let finished = 0
  let reported = 0

  const report = () => {
    const bytesKnown = totals.every((t) => t !== null && t > 0)
    const progress = bytesKnown
      ? loaded.reduce((a, b) => a + b, 0) / (totals as number[]).reduce((a, b) => a + b, 0)
      : finished / urls.length
    reported = Math.max(reported, Math.min(1, progress))
    onProgress(reported)
  }

  const blobs = await Promise.all(
    urls.map(async (url, i) => {
      const res = await fetch(url, { signal })
      if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`)
      const length = Number(res.headers.get('Content-Length'))
      totals[i] = length > 0 ? length : 0
      const type = res.headers.get('Content-Type') ?? ''

      let blob: Blob
      if (res.body) {
        const reader = res.body.getReader()
        const chunks: BlobPart[] = []
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          chunks.push(value)
          loaded[i] += value.byteLength
          report()
        }
        blob = new Blob(chunks, { type })
      } else {
        blob = await res.blob()
      }
      finished++
      report()
      return blob
    }),
  )

  return Promise.all(blobs.map((blob) => createImageBitmap(blob)))
}
