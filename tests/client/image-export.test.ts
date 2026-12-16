// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buildAlbumImageFileName,
  downloadAlbumImage,
  getDshFileSaver,
} from '../../src/client/utils/image-export.js'

const source = 'https://p1.music.126.net/a.jpg'
const meta = { title: '歌曲/名', artists: '歌手A / 歌手B' }

beforeEach(() => {
  delete (window as Window & { dshDesktop?: unknown }).dshDesktop
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('专辑图导出', () => {
  it('生成安全文件名', () => {
    expect(buildAlbumImageFileName(meta)).toBe('歌手A  歌手B - 歌曲名（封面图）.jpg')
  })

  it('读取 Desktop 文件保存接口', () => {
    const save = vi.fn(async () => ({ status: 'requested' }))
    ;(window as Window & { dshDesktop?: unknown }).dshDesktop = { fileActions: { save } }
    expect(getDshFileSaver()?.save).toBe(save)
  })

  it('Desktop 下读取原图并交给 dsh 保存 blob', async () => {
    const save = vi.fn(async () => ({ status: 'requested' }))
    ;(window as Window & { dshDesktop?: unknown }).dshDesktop = { fileActions: { save } }
    const blob = new Blob([new Uint8Array([1, 2, 3])])
    const fetchMock = vi.fn(async () => new Response(blob, { status: 200 }))
    const createObjectURL = vi.fn(() => 'blob:cover')
    const revokeObjectURL = vi.fn()
    const setTimeout = vi.fn((callback: () => void) => {
      callback()
      return 1
    })
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL })
    vi.stubGlobal('setTimeout', setTimeout)

    await downloadAlbumImage(source, meta)

    expect(fetchMock).toHaveBeenCalledWith(source, { referrerPolicy: 'no-referrer' })
    expect(createObjectURL).toHaveBeenCalledWith(blob)
    expect(save).toHaveBeenCalledWith({
      url: 'blob:cover',
      name: '歌手A  歌手B - 歌曲名（封面图）.jpg',
      mediaType: 'text/plain;charset=utf-8',
      mode: 'download',
    })
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:cover')
  })
})
