// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getSettings } from '../../src/client/api/settings.api.js'
import { NcmSettingsSection } from '../../src/client/components/common/settings.js'

vi.mock('../../src/client/api/settings.api.js', () => ({
  getSettings: vi.fn(),
  saveSettings: vi.fn(),
}))

vi.mock('../../src/client/constants/version.js', () => ({
  PLUGIN_VERSION: '9.8.7',
}))

vi.mock('../../src/client/constants/links.js', () => ({
  ISSUES_URL: 'https://github.com/example/issues',
}))
vi.mock('../../src/client/api/version.api.js', () => ({
  checkVersion: vi.fn(async () => ({ version: null, source: null, url: null, checkedAt: '' })),
}))

beforeEach(() => {
  vi.mocked(getSettings).mockResolvedValue({ showFollowStats: true })
})

afterEach(() => {
  document.body.replaceChildren()
})

describe('NcmSettingsSection', () => {
  it('标题显示插件版本号', () => {
    render(<NcmSettingsSection />)

    expect(screen.getByRole('heading', { name: '网易云音乐 - v9.8.7' }).className).toBe('ncm-settings__title')
  })

  it('诊断日志区域提供 GitHub 问题反馈入口', () => {
    render(<NcmSettingsSection />)

    const feedback = screen.getByRole('link', { name: '问题反馈' })
    expect(feedback.getAttribute('href')).toBe('https://github.com/example/issues')
    expect(feedback.getAttribute('target')).toBe('_blank')
    expect(feedback.getAttribute('rel')).toBe('noopener noreferrer')
  })
})
