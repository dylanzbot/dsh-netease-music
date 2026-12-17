import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import type { Logger } from '../../src/types/cordis-host.js'
import { createHostRouters } from '../../src/host/routes/index.js'
import { HostApiPath } from '../../src/host/routes/paths.js'
import { clearUpdateCache } from '../../src/host/services/update.js'

const noopLogger = {} as Logger
const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string }

describe('版本路由', () => {
  it('返回当前版本与是否有更新', async () => {
    clearUpdateCache()
    const fetchMock = vi.fn(async () => Response.json({ tag_name: 'v99.0.0' }))
    vi.stubGlobal('fetch', fetchMock)

    const route = createHostRouters(noopLogger).find((item) => item.def.path === HostApiPath.Version)
    expect(route).toBeDefined()
    const response = await route?.def.fetch(new Request(`http://localhost${HostApiPath.Version}`))
    const body = (await response?.json()) as { value?: { current?: string; updateAvailable?: boolean } }

    expect(body.value?.current).toBe(pkg.version)
    expect(body.value?.updateAvailable).toBe(true)
  })
})
