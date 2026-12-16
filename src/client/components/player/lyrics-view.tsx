/* 播放层歌词列表：按当前播放时间高亮并自动滚动。 */

import { useEffect, useRef } from 'react'
import type { LyricLineVO } from '../../../types/lyric.js'
import { findLyricIndex } from '../../utils/lyric.js'
import './lyrics-view.css'

/** 歌词视图 props。 */
export interface LyricsViewProps {
  readonly lines: readonly LyricLineVO[]
  readonly currentTime: number
}

/** 歌词视图。 */
export function LyricsView({ lines, currentTime }: LyricsViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const activeElementRef = useRef<HTMLParagraphElement | null>(null)
  const activeIndex = findLyricIndex(lines, currentTime)

  useEffect(() => {
    const container = containerRef.current
    const active = activeElementRef.current
    if (container === null || active === null) return
    const target = active.offsetTop - container.clientHeight / 2 + active.offsetHeight / 2
    const top = Math.max(0, target)
    if (typeof container.scrollTo === 'function') {
      container.scrollTo({ top, behavior: 'smooth' })
    } else {
      container.scrollTop = top
    }
  }, [activeIndex, lines])

  return (
    <div ref={containerRef} className="ncm-lyrics" aria-label="歌曲歌词">
      <div className="ncm-lyrics__inner">
        {lines.length === 0 ? null : lines.map((line, index) => (
          <div
            key={`${line.time}-${index}`}
            ref={index === activeIndex ? activeElementRef : undefined}
            className={`ncm-lyrics__line${index === activeIndex ? ' ncm-lyrics__line--active' : ''}`}
            aria-current={index === activeIndex ? 'true' : undefined}
          >
            <p className="ncm-lyrics__text">{line.text}</p>
            {line.translation === undefined || line.translation === '' ? null : (
              <p className="ncm-lyrics__translation">{line.translation}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
