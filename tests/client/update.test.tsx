// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { checkVersion } from '../../src/client/api/version.api.js'
import { NcmUpdateModal } from '../../src/client/components/common/update-modal.js'
import { NcmSettingsSection } from '../../src/client/components/common/settings.js'
import { NcmPanel } from '../../src/client/panel.js'
import { getAuthStatus, getMe, logout as requestLogout } from '../../src/client/api/account.api.js'
import { getSettings } from '../../src/client/api/settings.api.js'
import { getPlayerState } from '../../src/client/player/engine.js'
import {
  dismissAutoCheck,
  shouldAutoCheck,
  useUpdateCheck,
} from '../../src/client/hooks/use-update-check.js'

vi.mock('../../src/client/api/settings.api.js', () => ({
  getSettings: vi.fn(async () => ({ showFollowStats: true })),
  saveSettings: vi.fn(),
}))
vi.mock('../../src/client/api/account.api.js', () => ({
  getAuthStatus: vi.fn(),
  getMe: vi.fn(),
  logout: vi.fn(),
}))
vi.mock('../../src/client/api/playlist.api.js', () => ({
  getMyPlaylists: vi.fn(async () => ({ liked: null, playlists: [], collections: [] })),
  getPlaylistSongs: vi.fn(async () => []),
}))
vi.mock('../../src/client/player/engine.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/client/player/engine.js')>()
  return {
    ...actual,
    getPlayerState: vi.fn(() => ({
      current: null,
      queue: [],
      index: -1,
      playing: false,
      loading: false,
      currentTime: 0,
      duration: 0,
      volume: 0.8,
      muted: false,
      shuffle: false,
      hasVip: false,
      isSvip: false,
      quality: 'exhigh',
      stream: null,
      commentCount: null,
      likedIds: [],
      busy: false,
      error: null,
      unavailable: {},
    })),
    loadLikedSongs: vi.fn(async () => {}),
    playSongs: vi.fn(),
    playerNotice: { subscribe: () => () => {} },
    setVipStatus: vi.fn(),
    stopPlayback: vi.fn(),
  }
})

vi.mock('../../src/client/api/version.api.js', () => ({
  checkVersion: vi.fn(async () => ({ version: null, source: null, url: null, checkedAt: '' })),
  VersionApiPath: { Version: '/api/ncm/version' },
}))

vi.mock('../../src/client/constants/version.js', () => ({ PLUGIN_VERSION: '9.8.7' }))
vi.mock('../../src/client/constants/links.js', () => ({ ISSUES_URL: '' }))
const checkVersionMock = vi.mocked(checkVersion)

beforeEach(() => {
  window.sessionStorage.clear()
  window.localStorage.clear()
  checkVersionMock.mockReset()
  vi.mocked(getAuthStatus).mockResolvedValue({ loggedIn: false })
  vi.mocked(getMe).mockResolvedValue({} as never)
  vi.mocked(getSettings).mockResolvedValue({ showFollowStats: true })
  vi.mocked(requestLogout).mockResolvedValue({ loggedIn: false })
  vi.mocked(getPlayerState).mockReturnValue({
    current: null,
    queue: [],
    index: -1,
    playing: false,
    loading: false,
    currentTime: 0,
    duration: 0,
    volume: 0.8,
    muted: false,
    shuffle: false,
    hasVip: false,
    isSvip: false,
    quality: 'exhigh',
    stream: null,
    commentCount: null,
    likedIds: [],
    busy: false,
    error: null,
    unavailable: {},
  })
  document.body.replaceChildren()
})

describe('更新提醒弹窗', () => {
  it('展示升级命令与版本说明链接', () => {
    render(
      <NcmUpdateModal
        open
        version="v1.3.0"
        currentVersion="1.2.1"
        url="https://example.com/release"
        packageName="@dylanzbot/dsh-netease-music"
        onClose={() => {}}
      />,
    )

    expect(screen.getAllByText('发现新版本').length).toBeGreaterThan(0)
    expect(screen.getByText('当前 v1.2.1')).toBeTruthy()
    expect(screen.getByText('v1.3.0')).toBeTruthy()
    expect(screen.getAllByText(/dsh plugin --profile (web|desktop) add --save-prod @dylanzbot\/dsh-netease-music/).length).toBe(2)
    expect(screen.getByRole('link', { name: '查看版本说明' }).getAttribute('href')).toBe('https://example.com/release')
  })
})

describe('自动更新探测', () => {
  it('未选择冷却时每次检查都允许发起请求', () => {
    expect(shouldAutoCheck()).toBe(true)
    expect(shouldAutoCheck()).toBe(true)
  })

  it('用户选择 7 天内不再提醒后跳过自动检查', () => {
    dismissAutoCheck()
    expect(shouldAutoCheck()).toBe(false)
  })

  it('冷却到期后恢复自动检查', () => {
    window.localStorage.setItem(
      'ncm:update-dismissed',
      String(Date.now() - 1000),
    )
    expect(shouldAutoCheck()).toBe(true)
  })

  it('发现新版本时触发回调', async () => {
    checkVersionMock.mockResolvedValue({
      version: 'v1.3.0',
      source: 'github',
      url: null,
      checkedAt: '',
      current: '1.2.1',
      packageName: '@dylanzbot/dsh-netease-music',
      updateAvailable: true,
    })
    const onUpdate = vi.fn()
    function Harness() {
      useUpdateCheck(onUpdate)
      return null
    }
    render(<Harness />)

    await waitFor(() =>
      expect(onUpdate).toHaveBeenCalledWith({
        version: 'v1.3.0',
        currentVersion: '1.2.1',
        url: null,
        packageName: '@dylanzbot/dsh-netease-music',
      }),
    )
  })
})

describe('设置页手动检查', () => {
  it('访问插件主面板时自动检查，不依赖设置页', async () => {
    render(<NcmPanel />)

    await waitFor(() => expect(checkVersionMock).toHaveBeenCalled())
  })

  it('每次进入插件页面都会重新请求版本接口', async () => {
    render(<NcmPanel />)
    await waitFor(() => expect(checkVersionMock).toHaveBeenCalledTimes(1))

    const secondPanel = render(<NcmPanel />)
    await waitFor(() => expect(checkVersionMock).toHaveBeenCalledTimes(2))

    secondPanel.unmount()
    expect(screen.queryByText('发现新版本')).toBeNull()
  })

  it('检查到新版本时弹出提醒，并把提示显示在版本更新区', async () => {
    checkVersionMock.mockResolvedValue({
      version: 'v1.3.0',
      source: 'npm',
      url: null,
      checkedAt: '',
      current: '9.8.7',
      packageName: '@dylanzbot/dsh-netease-music',
      updateAvailable: true,
    })
    render(<NcmSettingsSection />)

    fireEvent.click(screen.getByRole('button', { name: '检查更新' }))

    await waitFor(() => expect(screen.getByText('发现新版本')).toBeTruthy())
    const section = screen.getByText('版本更新').closest('.ncm-settings__section')
    expect(section?.textContent).toContain('发现新版本 v1.3.0，已弹出更新提醒')
    expect(section?.querySelector('.ncm-settings__notice--inline')).not.toBeNull()
    expect(screen.queryByText('接口返回了非 JSON 响应（HTTP 404）')).toBeNull()
  })

  it('手动检查按钮可再次触发探测', async () => {
    checkVersionMock.mockResolvedValue({ version: null, source: null, url: null, checkedAt: '' })
    render(<NcmSettingsSection />)

    fireEvent.click(screen.getByRole('button', { name: '检查更新' }))

    await waitFor(() => expect(checkVersionMock).toHaveBeenCalledTimes(1))
  })

  it('手动检查进行中时禁止重复点击', async () => {
    let resolveCheck: ((value: { version: null; source: null; url: null; checkedAt: string }) => void) | undefined
    checkVersionMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveCheck = resolve
        }),
    )
    render(<NcmSettingsSection />)

    const button = screen.getByRole('button', { name: '检查更新' })
    fireEvent.click(button)
    fireEvent.click(button)
    fireEvent.click(button)

    expect(checkVersionMock).toHaveBeenCalledTimes(1)
    expect((button as HTMLButtonElement).disabled).toBe(true)
    expect(button.textContent).toBe('检查中…')

    resolveCheck?.({ version: null, source: null, url: null, checkedAt: '' })
    await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false))
  })

  it('探测不可用时提示稍后再试', async () => {
    checkVersionMock.mockResolvedValue({ version: null, source: null, url: null, checkedAt: '' })
    render(<NcmSettingsSection />)

    fireEvent.click(screen.getByRole('button', { name: '检查更新' }))

    await waitFor(() => expect(screen.getByText('暂时无法检查更新，请稍后再试')).toBeTruthy())
  })
})
