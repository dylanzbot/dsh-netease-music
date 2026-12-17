/**
 * 最新版本探测（宿主侧）。
 *
 * 先从 GitHub Releases 读 stable 版本，失败回退 npm registry；两个源都失败时
 * 返回 null，让插件静默降级为「无法检查更新」，不影响音乐功能。
 *
 * @module @dylanzbot/dsh-netease-music/host/services/update
 */

import type { NcmVersionDTO } from '../../types/index.js'
import {
  CONTENT_TYPE_JSON,
  HEADER_ACCEPT,
  HEADER_USER_AGENT,
} from '../../constants/http.js'
import { withTimeout } from '../utils/request.js'

/** 正常探测结果的有效期。 */
export const UPDATE_CACHE_TTL_MS = 6 * 60 * 60 * 1000

/** 探测失败后的冷却期，避免页面反复打开时高频打外部 API。 */
export const UPDATE_FAILURE_COOLDOWN_MS = 30 * 60 * 1000

/** GitHub Releases API 的版本字段。 */
interface GitHubRelease {
  readonly tag_name?: unknown
  readonly draft?: unknown
  readonly prerelease?: unknown
  readonly html_url?: unknown
}

/** npm registry 最新包元数据的版本字段。 */
interface NpmLatest {
  readonly version?: unknown
}

/** 缓存条目：成功结果或一次失败探测时间。 */
interface CacheEntry {
  readonly value: NcmVersionDTO | null
  readonly expiresAt: number
}

let cache: CacheEntry | undefined

/** 清空版本探测缓存（测试用）。 */
export function clearUpdateCache(): void {
  cache = undefined
}

/** 把原始版本串规范成可比较的数字三元组（忽略 v 前缀与预发布后缀）。 */
function parseVersion(raw: string): readonly number[] | null {
  const matched = /^v?(\d+)\.(\d+)\.(\d+)/.exec(raw.trim())
  if (matched === null) return null
  return [Number(matched[1]), Number(matched[2]), Number(matched[3])]
}

/** a 是否严格大于 b；版本串不合法时按字符串兜底比较。 */
export function isNewerVersion(candidate: string, current: string): boolean {
  const left = parseVersion(candidate)
  const right = parseVersion(current)
  if (left !== null && right !== null) {
    for (let index = 0; index < 3; index += 1) {
      const a = left[index] ?? 0
      const b = right[index] ?? 0
      if (a > b) return true
      if (a < b) return false
    }
    return false
  }
  return candidate.trim() !== current.trim()
}

/** 读取 JSON 响应；非 2xx 或非 JSON 一律视为本次探测失败。 */
async function fetchJson(url: string, accept: string, userAgent: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: { [HEADER_ACCEPT]: accept, [HEADER_USER_AGENT]: userAgent },
    signal: withTimeout(undefined, 6000),
  })
  if (!response.ok) return null
  return await response.json().catch(() => null)
}

/** GitHub 最新 stable release → 版本 DTO。 */
async function checkGitHub(): Promise<NcmVersionDTO | null> {
  const metadata = __NCM_PACKAGE_METADATA__
  const url = `https://api.github.com/repos/${metadata.repository}/releases/latest`
  const body = await fetchJson(url, 'application/vnd.github+json', metadata.name)
  if (body === null || typeof body !== 'object') return null
  const release = body as GitHubRelease
  if (release.draft === true || release.prerelease === true) return null
  const tag = typeof release.tag_name === 'string' ? release.tag_name : ''
  if (parseVersion(tag) === null) return null
  return {
    version: tag,
    source: 'github',
    url: typeof release.html_url === 'string' ? release.html_url : null,
    checkedAt: new Date().toISOString(),
  }
}

/** npm registry 的 latest 标签 → 版本 DTO。 */
async function checkNpm(): Promise<NcmVersionDTO | null> {
  const metadata = __NCM_PACKAGE_METADATA__
  const url = `https://registry.npmjs.org/${encodeURIComponent(metadata.name)}/latest`
  const body = await fetchJson(url, CONTENT_TYPE_JSON, metadata.name)
  if (body === null || typeof body !== 'object') return null
  const latest = body as NpmLatest
  const version = typeof latest.version === 'string' ? latest.version : ''
  if (parseVersion(version) === null) return null
  return {
    version,
    source: 'npm',
    url: `https://www.npmjs.com/package/${metadata.name}`,
    checkedAt: new Date().toISOString(),
  }
}

/** 带 TTL 的最近版本探测；失败只做短冷却，不把失败暴露为接口错误。 */
export async function checkLatestVersion(): Promise<NcmVersionDTO> {
  const now = Date.now()
  if (cache !== undefined && cache.expiresAt > now && cache.value !== null) return cache.value

  let value: NcmVersionDTO | null = null
  try {
    value = await checkGitHub()
  } catch {
    value = null
  }
  if (value === null) {
    try {
      value = await checkNpm()
    } catch {
      value = null
    }
  }

  cache = {
    value,
    expiresAt: now + (value === null ? UPDATE_FAILURE_COOLDOWN_MS : UPDATE_CACHE_TTL_MS),
  }
  return value ?? { version: null, source: null, url: null, checkedAt: new Date().toISOString() }
}
