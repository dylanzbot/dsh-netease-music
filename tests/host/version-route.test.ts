import { describe, expect, it, vi } from 'vitest'
import type { Logger } from '../../src/types/cordis-host.js'
import { createHostRouters } from '../../src/host/routes/index.js'
import { HostApiPath } from '../../src/host/routes/paths.js'

const noopLogger = {} as Logger

describe('版本路由', () => {
  it('返回当前版本与是否有更新', async () => {
    const fetchMock = vi.fn(async () => Response.json({ tag_name: 'v99.0.0' }))
    vi.stubGlobal('fetch', fetchMock)

    const route = createHostRouters(noopLogger).find((item) => item.def.path === HostApiPath.Version)
    expect(route).toBeDefined()
    const response = await route?.def.fetch(new Request(`http://localhost${HostApiPath.Version}`))
    const body = (await response?.json()) as { value?: { current?: string; updateAvailable?: boolean } }

    expect(body.value?.current).toBe('1.2.1')
    expect(body.value?.updateAvailable).toBe(true)
  })
})
