/* 读取当前歌曲歌词，并在切歌 / 关闭播放层时取消请求。 */

import { useEffect, useState } from 'react'
import type { SongLyricVO } from '../../types/lyric.js'
import { getSongLyric } from '../api/lyric.api.js'

/** 歌词加载状态。 */
export interface LyricState {
  readonly loading: boolean
  readonly failed: boolean
  readonly lyric: SongLyricVO | null
}

const INITIAL_STATE: LyricState = { loading: false, failed: false, lyric: null }

/** 获取当前歌曲歌词；enabled=false 时不请求。 */
export function useSongLyric(songId: number | null, enabled: boolean): LyricState {
  const [state, setState] = useState<LyricState>(INITIAL_STATE)

  useEffect(() => {
    if (!enabled || songId === null) {
      setState(INITIAL_STATE)
      return
    }
    const controller = new AbortController()
    setState({ loading: true, failed: false, lyric: null })
    getSongLyric(songId, controller.signal)
      .then((lyric) => {
        if (!controller.signal.aborted) setState({ loading: false, failed: false, lyric })
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ loading: false, failed: true, lyric: null })
      })
    return () => controller.abort()
  }, [songId, enabled])

  return state
}
