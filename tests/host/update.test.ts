import { beforeEach, describe, expect, it, vi } from 'vitest'
import { checkLatestVersion, clearUpdateCache, isNewerVersion } from '../../src/host/services/update.js'

function jsonResponse(body: unknown, ok = true): Response {
  return Response.json(body, { status: ok ? 200 : 500 })
}

beforeEach(() => {
  clearUpdateCache()
})

describe('版本比较', () => {
  it('按数字三段比较版本', () => {
    expect(isNewerVersion('v1.2.2', '1.2.1')).toBe(true)
    expect(isNewerVersion('1.3.0', 'v1.2.9')).toBe(true)
    expect(isNewerVersion('2.0.0', '1.99.99')).toBe(true)
    expect(isNewerVersion('1.2.1', 'v1.2.1')).toBe(false)
    expect(isNewerVersion('1.2.0', '1.2.1')).toBe(false)
  })
})

describe('最新版本探测', () => {
  it('优先使用 GitHub stable release', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ tag_name: 'v9.9.9', html_url: 'https://example.com/release', prerelease: false }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await checkLatestVersion()

    expect(result.version).toBe('v9.9.9')
    expect(result.source).toBe('github')
    expect(result.url).toBe('https://example.com/release')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('api.github.com/repos/dylanzbot/dsh-netease-music/releases/latest')
  })

  it('GitHub 失败时回退到 npm registry', async () => {
    const fetchMock = vi.fn(async (url: string) =>
      url.includes('api.github.com') ? jsonResponse({}, false) : jsonResponse({ version: '8.8.8' }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await checkLatestVersion()

    expect(result.version).toBe('8.8.8')
    expect(result.source).toBe('npm')
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain('registry.npmjs.org')
  })

  it('两个源都失败时返回 null，不抛异常', async () => {
    const fetchMock = vi.fn(async () => {
      throw new Error('offline')
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await checkLatestVersion()

    expect(result).toEqual({ version: null, source: null, url: null, checkedAt: expect.any(String) })
  })

  it('缓存内不重复请求外部服务', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ tag_name: 'v1.2.2' }))
    vi.stubGlobal('fetch', fetchMock)

    await checkLatestVersion()
    await checkLatestVersion()

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
