/* 版本探测接口（浏览器侧，走宿主同源代理）。 */

import type { NcmVersionDTO } from '../../types/index.js'
import { request } from '../utils/request.js'

/** 版本接口路径。 */
export enum VersionApiPath {
  /** 读取最近发布的稳定版本。 */
  Version = '/api/ncm/version',
}

/** 检查是否有新版本；网络异常由调用方静默处理。 */
export function checkVersion(signal?: AbortSignal): Promise<NcmVersionDTO> {
  return request.get<NcmVersionDTO>(VersionApiPath.Version, signal)
}
