/* 歌曲歌词共享类型。 */

/** 一行已解析的歌词。 */
export interface LyricLineVO {
  /** 行开始时间（秒，含 offset 修正）。 */
  readonly time: number
  readonly text: string
  /** 对应时间点的翻译歌词；没有翻译时为空。 */
  readonly translation?: string
}

/** 标准化后的歌词数据。 */
export interface SongLyricVO {
  readonly songId: number
  /** 已按时间升序排序的逐行歌词。 */
  readonly lines: readonly LyricLineVO[]
  /** 上游标记为纯音乐 / 无歌词时为 true。 */
  readonly instrumental: boolean
}
