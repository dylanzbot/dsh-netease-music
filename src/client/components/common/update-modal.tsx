/* 发现新版本时的更新提醒弹窗。 */

import { NcmModal } from '../base/modal.js'
import './update-modal.css'

/** 更新提醒弹窗 props。 */
export interface NcmUpdateModalProps {
  readonly open: boolean
  readonly version: string
  readonly currentVersion: string
  readonly url: string | null
  readonly packageName: string
  readonly onClose: () => void
}

/** 把命令渲染成只读代码块，并附上原生复制按钮（无 navigator.clipboard 时降级为提示手动复制）。 */
function CommandRow({ label = '', command }: { readonly label?: string; readonly command: string }) {
  return (
    <div className="ncm-update-modal__command">
      <span className="ncm-update-modal__command-label">{label}</span>
      <code className="ncm-update-modal__code">{command}</code>
      <button
        type="button"
        className="ncm-btn ncm-update-modal__copy"
        onClick={() => {
          void navigator.clipboard?.writeText(command).catch(() => {})
        }}
      >
        复制
      </button>
    </div>
  )
}

/** 更新提醒：告诉用户版本号、升级命令和刷新步骤。 */
export function NcmUpdateModal({ open, version, currentVersion, url, packageName, onClose }: NcmUpdateModalProps) {
  const latestWebCommand = `dsh plugin --profile web add --save-prod ${packageName}`
  const latestDesktopCommand = `dsh plugin --profile desktop add --save-prod ${packageName}`
  const displayVersion = (value: string) => value.replace(/^v/i, '')
  return (
    <NcmModal
      open={open}
      onClose={onClose}
      className="ncm-update-modal"
      overlayClassName="ncm-update-modal__overlay"
      ariaLabelledBy="ncm-update-modal-title"
    >
      <div className="ncm-update-modal__body">
        <h3 className="ncm-update-modal__title" id="ncm-update-modal-title">
          <span className="ncm-update-modal__title-text">发现新版本</span>
          <span className="ncm-update-modal__version-line">
            <span className="ncm-update-modal__version-current">当前 v{displayVersion(currentVersion)}</span>
            <span className="ncm-update-modal__version-arrow" aria-hidden="true">→</span>
            <span className="ncm-update-modal__version-latest">v{displayVersion(version)}</span>
          </span>
        </h3>
        <p className="ncm-update-modal__message">
          在终端执行下面任一命令完成更新，之后刷新 dsh 页面或重启 dsh 客户端即可生效。
        </p>
        <div className="ncm-update-modal__instructions">
          <CommandRow label="更新dsh网页网易云音乐插件版本" command={latestWebCommand} />
          <CommandRow label="更新dsh客户端网易云音乐插件版本" command={latestDesktopCommand} />
        </div>
        {url === null ? null : (
          <a className="ncm-update-modal__link" href={url} target="_blank" rel="noopener noreferrer">
            查看版本说明
          </a>
        )}
      </div>
      <div className="ncm-update-modal__actions">
        <button
          type="button"
          className="ncm-btn ncm-confirm-modal__btn"
          onClick={onClose}
        >
          7天内不再提醒
        </button>
      </div>
    </NcmModal>
  )
}
