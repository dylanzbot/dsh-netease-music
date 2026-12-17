// @vitest-environment jsdom
import type { NcmSongDTO, SongUrlResultDTO } from '../../src/types/index.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getSongUrl } from '../../src/client/api/song.api.js'
import { getPlayerState, next, playSongs, playerNotice, stopPlayback } from '../../src/client/player/engine.js'

vi.mock('../../src/client/api/song.api.js', () => ({
  DEFAULT_SONG_QUALITY: 'higher',
  SONG_QUALITY_OPTIONS: [{ level: 'higher', label: '较高', desc: '', tier: 'free' }],
  getLikedSongIds: vi.fn(async () => []),
  getSongUrl: vi.fn(),
  setSongLike: vi.fn(),
}))
vi.mock('../../src/client/api/comment.api.js', () => ({
  getComments: vi.fn(async () => ({ comments: [], total: 0, more: false })),
}))
const getSongUrlMock = vi.mocked(getSongUrl)

function makeSong(id: number, fee = 0): NcmSongDTO {
  return {
    id,
    name: `song-${id}`,
    durationMs: 60_000,
    fee,
    artists: [],
    album: '',
  } as unknown as NcmSongDTO
}

function playable(id: number): SongUrlResultDTO {
  return { url: `https://x/${id}.mp3`, br: 192000, type: 'mp3', size: 1, level: 'higher' }
}

describe('自动连播：不可播歌曲', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    getSongUrlMock.mockReset()
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    stopPlayback()
  })

  it('自然结束后跳过会员歌与版权歌，直到下一首可播', async () => {
    const notices: string[] = []
    const unsubscribe = playerNotice.subscribe((message) => notices.push(message))
    getSongUrlMock
      .mockResolvedValueOnce(playable(1))
      .mockResolvedValueOnce({ ...playable(2), url: '' })
      .mockResolvedValueOnce({ ...playable(3), url: '' })
      .mockResolvedValueOnce(playable(4))

    playSongs([makeSong(1), makeSong(2, 1), makeSong(3), makeSong(4)])
    await vi.waitFor(() => expect(getPlayerState().current?.id).toBe(1))

    next({ autoSkip: true })
    await vi.waitFor(() => expect(getPlayerState().current?.id).toBe(4))

    expect(getSongUrlMock).toHaveBeenCalledTimes(4)
    expect(notices).toEqual([
      '《song-2》需要黑胶会员，暂时无法播放',
      '《song-3》无版权，暂时无法播放',
    ])
    expect(getPlayerState().unavailable[2]).toBe('vip')
    unsubscribe()
  })

  it('手动下一首遇到不可播歌曲时不自动继续', async () => {
    const unsubscribe = playerNotice.subscribe(() => {})
    getSongUrlMock
      .mockResolvedValueOnce(playable(1))
      .mockResolvedValueOnce({ ...playable(2), url: '' })
      .mockResolvedValueOnce(playable(3))

    playSongs([makeSong(1), makeSong(2, 1), makeSong(3)])
    await vi.waitFor(() => expect(getPlayerState().current?.id).toBe(1))

    next()
    await vi.waitFor(() => expect(getSongUrlMock).toHaveBeenCalledTimes(2))
    expect(getPlayerState().current?.id).toBe(1)
    expect(getSongUrlMock).toHaveBeenCalledTimes(2)
    unsubscribe()
  })
})
