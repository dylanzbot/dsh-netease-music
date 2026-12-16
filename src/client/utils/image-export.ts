/* 专辑图导出：读取原图字节并交给 dsh 的文件保存能力。 */

/** 浏览器侧暴露的桌面文件保存接口。 */
export interface DshDesktopFileSaver {
  save(request: {
    url: string
    name?: string
    mediaType?: string
    mode: 'download' | 'saveAs'
  }): Promise<unknown>
}

/** 专辑图导出所需的歌曲信息。 */
export interface AlbumImageExportMeta {
  readonly title: string
  readonly artists: string
}

/** 清理文件名文本。 */
function cleanFileNamePart(value: string, fallback: string): string {
  return value.replace(/[\r\n]+/g, ' ').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').trim() || fallback
}

/** 生成安全文件名。 */
export function buildAlbumImageFileName(meta: AlbumImageExportMeta): string {
  const title = cleanFileNamePart(meta.title, '歌曲')
  const artists = cleanFileNamePart(meta.artists, '未知歌手')
  return `${title} - ${artists}（专辑图）.jpg`
}

/** 读取 dsh Desktop 注入的文件保存接口；非 Desktop 环境返回 undefined。 */
export function getDshFileSaver(): DshDesktopFileSaver | undefined {
  if (typeof window === 'undefined') return undefined
  const desktop = (window as Window & {
    dshDesktop?: { readonly fileActions?: DshDesktopFileSaver }
  }).dshDesktop
  return desktop?.fileActions
}

/** 读取原图字节。网易云图片 CDN 允许跨域读取，返回 blob 后由 dsh 原样保存。 */
export async function fetchAlbumImageBlob(src: string): Promise<Blob> {
  const response = await fetch(src, { referrerPolicy: 'no-referrer' })
  if (!response.ok) throw new Error(`专辑图读取失败（HTTP ${response.status}）`)
  return response.blob()
}

/**
 * 导出专辑图。
 *
 * Desktop 下使用 blob URL + dsh 原生保存接口，避免 `dsh-app:` 页面无法把
 * 站内下载链接交给 Chromium；浏览器环境回退到 blob URL + `<a download>`。
 */
export async function downloadAlbumImage(src: string, meta: AlbumImageExportMeta): Promise<void> {
  if (src === '' || typeof document === 'undefined') return
  const name = buildAlbumImageFileName(meta)
  const blob = await fetchAlbumImageBlob(src)
  const objectUrl = URL.createObjectURL(blob)
  let saved = false
  try {
    const saver = getDshFileSaver()
    if (saver !== undefined) {
      await saver.save({ url: objectUrl, name, mediaType: blob.type || 'image/jpeg', mode: 'download' })
      saved = true
      return
    }
    const link = document.createElement('a')
    link.href = objectUrl
    link.download = name
    document.body.appendChild(link)
    link.click()
    link.remove()
    saved = true
  } catch (error) {
    throw error
  } finally {
    if (saved) window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1_000)
    else URL.revokeObjectURL(objectUrl)
  }
}
