/**
 * 版本探测路由（宿主侧代理外部版本源）。
 *
 * GET /api/ncm/version → 成功时始终返回 Envelope，探测失败返回 version: null。
 *
 * @module @dylanzbot/dsh-netease-music/host/routes/version
 */

import type { Logger } from '../../types/cordis-host.js'
import { checkLatestVersion, isNewerVersion } from '../services/update.js'
import { ok } from '../utils/response.js'
import { getRoute, type HostRoute } from './shared.js'
import { HostApiPath } from './paths.js'

/** 组装版本探测路由。 */
export function createVersionRouter(_logger: Logger): HostRoute[] {
  return [
    getRoute(HostApiPath.Version, async () => {
      const latest = await checkLatestVersion()
      const current = __NCM_PACKAGE_METADATA__.version
      return ok({
        ...latest,
        current,
        updateAvailable: latest.version !== null && isNewerVersion(latest.version, current),
        packageName: __NCM_PACKAGE_METADATA__.name,
      })
    }),
  ]
}
