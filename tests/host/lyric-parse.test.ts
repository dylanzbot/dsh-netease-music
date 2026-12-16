import { describe, expect, it } from 'vitest'
import { parseLrc } from '../../src/host/api/song.api.js'

describe('parseLrc', () => {
  it('解析多行、一行多时间戳与 offset', () => {
    const lines = parseLrc([
      '[ar:测试歌手]',
      '[offset:-500]',
      '[00:01.00][00:03.00]第一行',
      '[00:05.00]第二行',
    ].join('\n'))
    expect(lines.map((line) => line.time)).toEqual([0.5, 2.5, 4.5])
    expect(lines.map((line) => line.text)).toEqual(['第一行', '第一行', '第二行'])
  })

  it('乱序时间戳按时间升序排列', () => {
    const lines = parseLrc('[00:05.00]后\n[00:01.00]先')
    expect(lines.map((line) => line.text)).toEqual(['先', '后'])
  })

  it('异常文本与元数据不会产生歌词行', () => {
    expect(parseLrc('')).toEqual([])
    expect(parseLrc('[ti:标题]\n[ar:歌手]\n没有时间戳')).toEqual([])
    expect(parseLrc('[00:xx.00]无效')).toEqual([])
  })
})

