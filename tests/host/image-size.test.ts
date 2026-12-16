import { describe, expect, it } from 'vitest'
import { NCM_IMAGE_SIZE, mapSong } from '../../src/host/api/common.api.js'

describe('歌曲封面清晰度', () => {
  it('歌曲映射保留小图并提供播放页原图封面', () => {
    const song = mapSong({
      id: 1,
      name: '测试歌曲',
      al: { name: '测试专辑', picUrl: 'https://p1.music.126.net/cover.jpg' },
    })
    expect(song.coverUrl).toBe(`https://p1.music.126.net/cover.jpg?param=${NCM_IMAGE_SIZE.xs}`)
    expect(song.coverLargeUrl).toBe('https://p1.music.126.net/cover.jpg')
  })
})
