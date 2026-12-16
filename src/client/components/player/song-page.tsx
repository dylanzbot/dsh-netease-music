/* 覆盖主内容区的歌曲播放层。 */

import { useEffect, useId, useRef, useState } from 'react'
import { useNcmPlayer } from '../../hooks/use-player.js'
import { useSongLyric } from '../../hooks/use-song-lyric.js'
import { NcmCloseIcon, NcmDownloadIcon } from '../base/icons.js'
import { NcmImage } from '../base/image.js'
import { NcmPopover } from '../base/popover.js'
import { downloadAlbumImage } from '../../utils/image-export.js'
import { downloadLyrics, type LyricExportMode } from '../../utils/lyric-export.js'
import { logError } from '../../utils/logger.js'
import { LyricsView } from './lyrics-view.js'
import './song-page.css'

/** 歌曲播放层 props。 */
export interface NcmSongPageProps {
  /** 是否展开。 */
  readonly open: boolean
  /** 收起播放层。 */
  readonly onClose: () => void
}

/** 歌曲播放层。 */
export function NcmSongPage({ open, onClose }: NcmSongPageProps) {
  const state = useNcmPlayer()
  const current = state.current
  const titleId = useId()
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)
  const exportButtonRef = useRef<HTMLButtonElement | null>(null)
  const lyricState = useSongLyric(current?.id ?? null, open)
  const [exportOpen, setExportOpen] = useState(false)

  const title = current?.name ?? '歌曲播放'
  const artists = current !== null ? current.artists.join(' / ') || '未知歌手' : ''
  const lyricLines = lyricState.lyric?.lines ?? []
  const canExport = lyricLines.length > 0
  const hasTranslation = lyricLines.some((line) => line.translation !== undefined && line.translation !== '')
  const coverSource = current?.coverLargeUrl ?? current?.coverUrl ?? ''

  useEffect(() => {
    setExportOpen(false)
  }, [current?.id, open])

  const handleExport = (mode: LyricExportMode) => {
    downloadLyrics(lyricLines, { title, artists }, mode)
    setExportOpen(false)
  }

  const handleExportAlbumImage = () => {
    void downloadAlbumImage(coverSource, { title, artists }).catch((error: unknown) => {
      logError('song-page/album-export', '专辑图导出失败', {
        message: error instanceof Error ? error.message : String(error),
      })
    })
    setExportOpen(false)
  }

  // 打开时把焦点移入播放层；收起后的焦点归还由面板按关闭来源决定。
  useEffect(() => {
    if (open) closeButtonRef.current?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  return (
    <section
      className="ncm-song-page"
      data-open={open ? 'true' : 'false'}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      aria-hidden={!open}
    >
      <div className="ncm-song-page__inner">
        <button
          ref={closeButtonRef}
          type="button"
          className="ncm-song-page__close ncm-icon-btn"
          aria-label="收起歌曲播放页"
          tabIndex={open ? 0 : -1}
          onClick={onClose}
        >
          <NcmCloseIcon size={19} />
        </button>

        <div className="ncm-song-page__layout">
          <div className="ncm-song-page__left">
            <div className="ncm-song-page__art">
              <NcmImage
                src={current?.coverLargeUrl ?? current?.coverUrl}
                alt={current !== null ? `${current.name} 专辑封面` : ''}
                variant="player"
                loading="eager"
              />
            </div>
            <div className="ncm-song-page__export">
              <button
                ref={exportButtonRef}
                type="button"
                className="ncm-song-page__export-btn ncm-icon-btn"
                aria-label="导出"
                aria-haspopup="menu"
                aria-expanded={exportOpen}
                disabled={!canExport}
                onClick={() => setExportOpen((value) => !value)}
              >
                <NcmDownloadIcon size={22} />
              </button>
              <NcmPopover
                open={exportOpen}
                onClose={() => setExportOpen(false)}
                anchorRef={exportButtonRef}
                className="ncm-song-page__export-menu"
                role="menu"
                ariaLabel="导出"
              >
                <button type="button" role="menuitem" disabled={coverSource === ''} onClick={handleExportAlbumImage}>导出专辑图</button>
                <button type="button" role="menuitem" onClick={() => handleExport('original')}>导出歌词</button>
                <button type="button" role="menuitem" disabled={!hasTranslation} onClick={() => handleExport('translation')}>导出歌词翻译</button>
                <button type="button" role="menuitem" disabled={!hasTranslation} onClick={() => handleExport('both')}>导出歌词原文+翻译</button>
              </NcmPopover>
            </div>
          </div>

          <div className="ncm-song-page__content">
            <header className="ncm-song-page__header">
              <div className="ncm-song-page__heading">
                <h2 id={titleId} className="ncm-song-page__title">
                  {title}
                </h2>
                <p className="ncm-song-page__artist">{artists || '从搜索或歌单里选一首歌开始'}</p>
              </div>
            </header>
            <div className="ncm-song-page__lyrics">
              {lyricState.loading ? (
                <p className="ncm-song-page__lyric-hint">歌词加载中…</p>
              ) : lyricState.failed ? (
                <p className="ncm-song-page__lyric-hint">歌词加载失败</p>
              ) : lyricState.lyric?.instrumental === true ? (
                <p className="ncm-song-page__lyric-hint">纯音乐，无歌词</p>
              ) : lyricState.lyric !== null && lyricState.lyric.lines.length > 0 ? (
                <LyricsView lines={lyricState.lyric.lines} currentTime={state.currentTime} />
              ) : (
                <p className="ncm-song-page__lyric-hint">暂无歌词</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
