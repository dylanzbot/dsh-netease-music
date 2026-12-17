// @vitest-environment jsdom
import type { NcmMeDTO } from '../../src/types/index.js'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MineHero } from '../../src/client/components/user/mine-hero.js'

const me = {
  profile: {
    userId: 1,
    nickname: 'tester',
    avatarUrl: '',
    backgroundUrl: '',
    signature: '',
    gender: 0,
    level: 1,
    listenSongs: 10,
    vipType: 0,
    follows: 0,
    followeds: 0,
    playlistCount: 0,
    createTime: 0,
  },
  liked: null,
  playlists: [],
  collections: [],
  listenStats: {
    weekPlayMinutes: 86,
    totalDurationSeconds: 6483628,
    weekListenDays: 2,
  },
} as unknown as NcmMeDTO

describe('MineHero', () => {
  it('展示听歌时长与听歌天数统计', () => {
    const { container } = render(<MineHero me={me} showFollowStats={false} />)

    expect(container.querySelector('.ncm-hero__stats')?.children.length).toBe(6)
    expect(screen.getByText('1801')).toBeTruthy()
    expect(screen.getByText('听歌时长（小时）')).toBeTruthy()
    expect(screen.getByText('本周听歌（天）')).toBeTruthy()
  })
})
