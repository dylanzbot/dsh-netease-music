// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getSettings } from '../../src/client/api/settings.api.js'
import { NcmSettingsSection } from '../../src/client/components/common/settings.js'

vi.mock('../../src/client/api/settings.api.js', () => ({
  getSettings: vi.fn(),
  saveSettings: vi.fn(),
}))

vi.mock('../../src/client/constants/version.js', () => ({
  PLUGIN_VERSION: '9.8.7',
}))

beforeEach(() => {
  vi.mocked(getSettings).mockResolvedValue({ showFollowStats: true })
})

describe('NcmSettingsSection', () => {
  it('标题显示插件版本号', () => {
    render(<NcmSettingsSection />)

    expect(screen.getByRole('heading', { name: '网易云音乐 - v9.8.7' }).className).toBe('ncm-settings__title')
  })
})
