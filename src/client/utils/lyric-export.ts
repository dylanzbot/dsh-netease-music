/* 歌词导出：生成 LRC 文本并触发浏览器下载。 */

import type { LyricLineVO } from '../../types/lyric.js'

/** 歌词导出范围。 */
export type LyricExportMode = 'original' | 'translation' | 'both'

/** 导出歌词所需的歌曲信息。 */
export interface LyricExportMeta {
  readonly title: string
  readonly artists: string
}

/** 秒数转 LRC 时间标签。 */
export function formatLrcTime(time: number): string {
  const centiseconds = Math.max(0, Math.round(time * 100))
  const minutes = Math.floor(centiseconds / 6000)
  const seconds = Math.floor((centiseconds % 6000) / 100)
  const fraction = centiseconds % 100
  return `[${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(fraction).padStart(2, '0')}]`
}

/** 清理写入 LRC 元数据或文件名的文本。 */
function cleanText(value: string, fallback: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim() || fallback
}

/** 生成歌词文件内容。 */
export function buildLyricExport(
  lines: readonly LyricLineVO[],
  meta: LyricExportMeta,
  mode: LyricExportMode,
): string {
  const header = [
    `[ar:${cleanText(meta.artists, '未知歌手')}]`,
    `[ti:${cleanText(meta.title, '歌曲')}]`,
    '[by:dsh-netease-music]',
    '[offset:0]',
    '',
  ]
  const body = lines.flatMap((line) => {
    const stamp = formatLrcTime(line.time)
    if (mode === 'original') return line.text === '' ? [] : [`${stamp}${line.text}`]
    if (mode === 'translation') return line.translation === undefined || line.translation === '' ? [] : [`${stamp}${line.translation}`]
    return [
      ...(line.text === '' ? [] : [`${stamp}${line.text}`]),
      ...(line.translation === undefined || line.translation === '' ? [] : [`${stamp}${line.translation}`]),
    ]
  })
  return [...header, ...body].join('\n')
}

/** 生成安全文件名。 */
export function buildLyricFileName(meta: LyricExportMeta, mode: LyricExportMode): string {
  const title = cleanText(meta.title, '歌曲').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').trim() || '歌曲'
  const artists = cleanText(meta.artists, '未知歌手').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').trim() || '未知歌手'
  const suffix = mode === 'original' ? '原文' : mode === 'translation' ? '翻译' : '原文+翻译'
  return `${title} - ${artists}（${suffix}）.lrc`
}

/** 触发浏览器下载歌词文件。 */
export function downloadLyrics(
  lines: readonly LyricLineVO[],
  meta: LyricExportMeta,
  mode: LyricExportMode,
): void {
  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') return
  const blob = new Blob([buildLyricExport(lines, meta, mode)], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = buildLyricFileName(meta, mode)
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000)
}
