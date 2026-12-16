import { describe, expect, it } from 'vitest'
import {
  buildLyricExport,
  buildLyricFileName,
  formatLrcTime,
  type LyricExportMode,
} from '../../src/client/utils/lyric-export.js'
import type { LyricLineVO } from '../../src/types/lyric.js'

const lines: readonly LyricLineVO[] = [
  { time: 0, text: '第一句', translation: 'first line' },
  { time: 65.25, text: '第二句' },
]
const meta = { title: '歌曲/名', artists: '歌手A / 歌手B' }

describe('歌词导出', () => {
  it('生成 LRC 时间标签', () => {
    expect(formatLrcTime(0)).toBe('[00:00.00]')
    expect(formatLrcTime(65.25)).toBe('[01:05.25]')
    expect(formatLrcTime(-1)).toBe('[00:00.00]')
  })

  it.each<readonly [LyricExportMode, string[]]>([
    ['original', ['[00:00.00]第一句', '[01:05.25]第二句']],
    ['translation', ['[00:00.00]first line']],
    ['both', ['[00:00.00]第一句', '[00:00.00]first line', '[01:05.25]第二句']],
  ])('%s 模式生成对应歌词行', (mode, expected) => {
    const text = buildLyricExport(lines, meta, mode)
    for (const line of expected) expect(text).toContain(line)
    expect(text.startsWith('[ar:歌手A / 歌手B]\n[ti:歌曲/名]')).toBe(true)
  })

  it('文件名清洗非法字符并带导出范围', () => {
    expect(buildLyricFileName(meta, 'original')).toBe('歌手A  歌手B - 歌曲名（原文）.lrc')
    expect(buildLyricFileName(meta, 'translation')).toBe('歌手A  歌手B - 歌曲名（翻译）.lrc')
    expect(buildLyricFileName(meta, 'both')).toBe('歌手A  歌手B - 歌曲名（原文+翻译）.lrc')
  })
})
