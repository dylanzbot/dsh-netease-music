// @vitest-environment jsdom
import type { NcmMeDTO, NcmSongDTO } from '../../src/types/index.js'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getAuthStatus, getMe, logout as requestLogout } from '../../src/client/api/account.api.js'
import { getSettings } from '../../src/client/api/settings.api.js'
import { NcmPanel } from '../../src/client/panel.js'
import { getPlayerState } from '../../src/client/player/engine.js'
import { getSongLyric } from '../../src/client/api/lyric.api.js'

vi.mock('../../src/client/api/lyric.api.js', () => ({ getSongLyric: vi.fn() }))
vi.mock('../../src/client/api/version.api.js', () => ({
  checkVersion: vi.fn(async () => ({ version: null, source: null, url: null, checkedAt: '' })),
  VersionApiPath: { Version: '/api/ncm/version' },
}))
vi.mock('../../src/client/hooks/use-update-check.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/client/hooks/use-update-check.js')>()
  return { ...actual, useUpdateCheck: vi.fn() }
})

vi.mock('../../src/client/api/account.api.js', () => ({
  getAuthStatus: vi.fn(),
  getMe: vi.fn(),
  logout: vi.fn(),
}))
vi.mock('../../src/client/api/settings.api.js', () => ({ getSettings: vi.fn() }))
vi.mock('../../src/client/api/playlist.api.js', () => ({
  getMyPlaylists: vi.fn(async () => ({ liked: null, playlists: [], collections: [] })),
  getPlaylistSongs: vi.fn(async () => []),
}))
vi.mock('../../src/client/player/engine.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/client/player/engine.js')>()
  return {
    ...actual,
    getPlayerState: vi.fn(),
    subscribePlayer: vi.fn(() => () => {}),
    loadLikedSongs: vi.fn(async () => {}),
    playSongs: vi.fn(),
    playerNotice: { subscribe: () => () => {} },
    setVipStatus: vi.fn(),
    stopPlayback: vi.fn(),
  }
})

const me = {
  profile: {
    userId: 1,
    nickname: 'tester',
    avatarUrl: '',
    backgroundUrl: '',
    signature: '',
    gender: 0,
    level: 1,
    listenSongs: 10,
    vipType: 0,
    follows: 0,
    followeds: 0,
    playlistCount: 0,
    createTime: 0,
  },
  liked: null,
  playlists: [],
  collections: [],
} as unknown as NcmMeDTO

const song: NcmSongDTO = {
  id: 1,
  name: '上邪',
  artists: ['小曲儿'],
  artistIds: [1],
  album: '上邪',
  durationMs: 240_000,
  coverUrl: 'https://p1.music.126.net/cover.jpg',
  coverLargeUrl: 'https://p1.music.126.net/cover-large.jpg',
  fee: 0,
}

const basePlayerState = {
  current: song,
  queue: [song],
  index: 0,
  playing: true,
  loading: false,
  currentTime: 12,
  duration: 240,
  volume: 0.8,
  muted: false,
  shuffle: false,
  hasVip: false,
  isSvip: false,
  quality: 'exhigh' as const,
  stream: null,
  commentCount: null,
  likedIds: [],
  busy: false,
  error: null,
  unavailable: {},
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(getAuthStatus).mockResolvedValue({ loggedIn: true })
  vi.mocked(getMe).mockResolvedValue(me)
  vi.mocked(getSettings).mockResolvedValue({ showFollowStats: true })
  vi.mocked(requestLogout).mockResolvedValue({ loggedIn: false })
  vi.mocked(getPlayerState).mockReturnValue(basePlayerState)
  vi.mocked(getSongLyric).mockResolvedValue({
    songId: 1,
    instrumental: false,
    lines: [
      { time: 0, text: '第一句歌词', translation: 'first lyric line' },
      { time: 10, text: '第二句歌词' },
    ],
  })
})

afterEach(() => cleanup())

describe('歌曲播放层', () => {
  it('点击封面展开，再点封面收起，并恢复触发入口焦点', async () => {
    const { container } = render(<NcmPanel />)
    await screen.findByText('tester')

    const cover = screen.getByRole('button', { name: '展开歌曲播放页：上邪' })
    const content = container.querySelector('.ncm-shell__content')
    const nav = container.querySelector('.ncm-nav-rail')
    expect(content?.hasAttribute('inert')).toBe(false)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(cover.querySelector('.ncm-player__cover-overlay')).not.toBeNull()
    expect(nav?.getAttribute('data-hidden')).toBeNull()

    fireEvent.click(cover)

    const dialog = screen.getByRole('dialog', { name: '上邪' })
    expect(within(dialog).getByText('小曲儿')).toBeTruthy()
    expect(await within(dialog).findByText('第一句歌词')).toBeTruthy()
    expect(dialog.querySelector('img')?.getAttribute('src')).toBe(song.coverLargeUrl)
    expect(within(dialog).getByText('first lyric line')).toBeTruthy()
    expect(within(dialog).getByRole('button', { name: '导出' })).toBeTruthy()
    expect(within(dialog).getByRole('button', { name: '收起歌曲播放页' })).toBe(document.activeElement)
    expect(cover.getAttribute('aria-expanded')).toBe('true')
    expect(dialog.getAttribute('data-open')).toBe('true')
    expect(content?.hasAttribute('inert')).toBe(true)
    expect(content?.getAttribute('aria-hidden')).toBe('true')
    expect(nav?.getAttribute('data-hidden')).toBe('true')
    expect(nav?.getAttribute('aria-hidden')).toBe('true')

    fireEvent.click(cover)

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(cover.getAttribute('aria-expanded')).toBe('false')
    expect(content?.hasAttribute('inert')).toBe(false)
    expect(content?.getAttribute('aria-hidden')).toBeNull()
    expect(cover).toBe(document.activeElement)
    expect(nav?.getAttribute('data-hidden')).toBeNull()
    expect(nav?.getAttribute('aria-hidden')).toBeNull()
  })

  it('导出菜单提供原文、翻译与合并歌词', async () => {
    vi.stubGlobal('Blob', class {
      constructor(public readonly parts: readonly string[]) {}
    })
    const createObjectURL = vi.fn(() => 'blob:lyric')
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL })
    const click = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(click)

    render(<NcmPanel />)
    await screen.findByText('tester')
    fireEvent.click(screen.getByRole('button', { name: '展开歌曲播放页：上邪' }))
    await screen.findByText('first lyric line')

    fireEvent.click(screen.getByRole('button', { name: '导出' }))
    const menu = screen.getByRole('menu', { name: '导出' })
    fireEvent.click(within(menu).getByRole('menuitem', { name: '导出歌词原文+翻译' }))

    expect(click).toHaveBeenCalledTimes(1)
    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('menu', { name: '导出' })).toBeNull()
  })

  it('导出菜单提供专辑图下载', async () => {
    const save = vi.fn(async () => ({ status: 'requested' }))
    ;(window as Window & { dshDesktop?: unknown }).dshDesktop = { fileActions: { save } }
    vi.stubGlobal('fetch', vi.fn(async () => new Response(new Blob([new Uint8Array([1])]), { status: 200 })))
    vi.stubGlobal('URL', {
      createObjectURL: () => 'blob:cover',
      revokeObjectURL: vi.fn(),
    })

    render(<NcmPanel />)
    await screen.findByText('tester')
    fireEvent.click(screen.getByRole('button', { name: '展开歌曲播放页：上邪' }))
    await screen.findByText('first lyric line')

    fireEvent.click(screen.getByRole('button', { name: '导出' }))
    const menu = screen.getByRole('menu', { name: '导出' })
    fireEvent.click(within(menu).getByRole('menuitem', { name: '导出专辑图' }))

    await waitFor(() => {
      expect(save).toHaveBeenCalledTimes(1)
    })
    expect(save.mock.calls[0]?.[0]).toMatchObject({
      url: 'blob:cover',
      name: '小曲儿 - 上邪（封面图）.jpg',
      mediaType: 'image/jpeg',
      mode: 'download',
    })
    expect(screen.queryByRole('menu', { name: '导出' })).toBeNull()
  })

  it('按 Esc 收起播放层并把焦点还给封面', async () => {
    render(<NcmPanel />)
    await screen.findByText('tester')

    const cover = screen.getByRole('button', { name: '展开歌曲播放页：上邪' })
    fireEvent.click(cover)
    expect(screen.getByRole('dialog')).toBeTruthy()

    fireEvent.keyDown(window, { key: 'Escape' })

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(cover).toBe(document.activeElement)
  })

  it('点击右上角关闭按钮收起播放层', async () => {
    render(<NcmPanel />)
    await screen.findByText('tester')

    const cover = screen.getByRole('button', { name: '展开歌曲播放页：上邪' })
    fireEvent.click(cover)
    fireEvent.click(screen.getByRole('button', { name: '收起歌曲播放页' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(cover).toBe(document.activeElement)
  })

  it('没有当前歌曲时禁用封面入口', async () => {
    vi.mocked(getPlayerState).mockReturnValue({
      ...basePlayerState,
      current: null,
      queue: [],
      index: -1,
      playing: false,
      duration: 0,
    })

    render(<NcmPanel />)
    await screen.findByText('tester')

    const cover = screen.getByRole('button', { name: '播放歌曲后可展开歌曲播放页' })
    expect(cover.hasAttribute('disabled')).toBe(true)
    expect(cover.getAttribute('aria-expanded')).toBe('false')
    expect(cover.querySelector('.ncm-player__cover-overlay')).toBeNull()
  })
})
