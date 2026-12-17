/* 插件加载后的静默更新探测。 */

import { useEffect } from 'react'
import { checkVersion } from '../api/version.api.js'
import { logInfo, logWarn } from '../utils/logger.js'

/** 用户点「7 天内不再提醒」后记录冷却截止时间；手动检查不受影响。 */
const DISMISSED_KEY = 'ncm:update-dismissed'
/** 用户接受的“稍后”时长：7 天。 */
const SNOOZE_DURATION_MS = 7 * 24 * 60 * 60 * 1000

/** 每次进入页面都允许自动探测；仅在用户选择的 7 天冷却期内跳过。 */
export function shouldAutoCheck(): boolean {
  try {
    const dismissedAt = Number(window.localStorage.getItem(DISMISSED_KEY) ?? '0')
    return !(Number.isFinite(dismissedAt) && dismissedAt > Date.now());
  } catch {
    return true
  }
}

/** 标记用户已选择 7 天内不再提醒；手动检查仍可再次弹窗。 */
export function dismissAutoCheck(): void {
  try {
    window.localStorage.setItem(DISMISSED_KEY, String(Date.now() + SNOOZE_DURATION_MS))
  } catch {
    // 隐私模式下 localStorage 可能不可用，忽略即可。
  }
}

/**
 * 在插件挂载时探测一次新版本；失败只记日志，不影响面板启动。
 *
 * @param onUpdate 发现新版本时的回调。
 */
export interface UpdateNotice {
  readonly version: string
  readonly currentVersion: string
  readonly url: string | null
  readonly packageName: string
}

/** 在插件挂载时探测一次新版本；失败只记日志，不影响面板启动。 */
export function useUpdateCheck(onUpdate: (latest: UpdateNotice) => void): void {
  useEffect(() => {
    const controller = new AbortController()
    if (!shouldAutoCheck()) return

    checkVersion(controller.signal)
      .then((result) => {
        if (result.updateAvailable === true && result.version !== null) {
          logInfo('update/available', '发现新版本', { version: result.version, source: result.source })
          onUpdate({
            version: result.version,
            currentVersion: result.current ?? __NCM_PACKAGE_METADATA__.version,
            url: result.url,
            packageName: result.packageName ?? __NCM_PACKAGE_METADATA__.name,
          })
        }
      })
      .catch((caught: unknown) => {
        logWarn('update/check', '检查更新失败', {
          message: caught instanceof Error ? caught.message : String(caught),
        })
      })
    return () => controller.abort()
  }, [onUpdate])
}
