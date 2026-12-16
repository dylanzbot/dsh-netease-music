/* 歌词同步纯函数。 */

import type { LyricLineVO } from '../../types/lyric.js'

/** 按播放时间找到当前歌词行下标；时间早于首行返回 -1。 */
export function findLyricIndex(lines: readonly LyricLineVO[], time: number): number {
  if (lines.length === 0 || time < 0) return -1
  let left = 0
  let right = lines.length - 1
  let result = -1
  while (left <= right) {
    const middle = (left + right) >> 1
    const line = lines[middle]
    if (line === undefined) break
    if (line.time <= time) {
      result = middle
      left = middle + 1
    } else {
      right = middle - 1
    }
  }
  return result
}
