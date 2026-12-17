/** 宿主探测到的最新版本；version 为 null 表示当前没有可用的版本源。 */
export interface NcmVersionDTO {
  readonly version: string | null
  readonly source: 'github' | 'npm' | null
  readonly url: string | null
  readonly checkedAt: string
  readonly current?: string
  /** 更新提示里使用的 npm 包名，由宿主从 package.json 注入。 */
  readonly packageName?: string
  readonly updateAvailable?: boolean
}
