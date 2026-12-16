/* 歌词接口与 LRC 同步能力（浏览器侧）。 */

import type { LyricLineVO, SongLyricVO } from '../../types/lyric.js'
import { request } from '../utils/request.js'
import { findLyricIndex } from '../utils/lyric.js'

/** 歌词接口路径。 */
export enum LyricApiPath {
  SongLyric = '/api/ncm/song/lyric',
}

/** 获取标准化歌词。 */
export function getSongLyric(id: number, signal?: AbortSignal): Promise<SongLyricVO> {
  return request.get<SongLyricVO>(`${LyricApiPath.SongLyric}?id=${id}`, signal)
}

export { findLyricIndex }
