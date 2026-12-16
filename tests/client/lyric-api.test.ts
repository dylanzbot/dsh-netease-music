import { describe, expect, it, vi } from 'vitest'
import type { LyricLineVO } from '../../src/types/lyric.js'
import { getSongLyric, LyricApiPath } from '../../src/client/api/lyric.api.js'
import { findLyricIndex } from '../../src/client/utils/lyric.js'
import { request } from '../../src/client/utils/request.js'

vi.mock('../../src/client/utils/request.js', () => ({ request: { get: vi.fn() } }))

const lines: readonly LyricLineVO[] = [
  { time: 0, text: '第一行' },
  { time: 2, text: '第二行' },
  { time: 5, text: '第三行' },
]

describe('歌词接口与定位', () => {
  it('按歌曲 id 请求歌词并透传 signal', async () => {
    const getMock = vi.mocked(request.get)
    const signal = new AbortController().signal
    await getSongLyric(42, signal)
    expect(getMock).toHaveBeenCalledWith(`${LyricApiPath.SongLyric}?id=42`, signal)
  })

  it('findLyricIndex 二分定位当前行', () => {
    expect(findLyricIndex(lines, -1)).toBe(-1)
    expect(findLyricIndex(lines, 0)).toBe(0)
    expect(findLyricIndex(lines, 1.9)).toBe(0)
    expect(findLyricIndex(lines, 2)).toBe(1)
    expect(findLyricIndex(lines, 99)).toBe(2)
    expect(findLyricIndex([], 1)).toBe(-1)
  })
})
