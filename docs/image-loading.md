# 图片加载与缓存优化（`?param=` 尺寸参数）

> 模块：`src/host/api/common.api.ts`（`imageUrl` / `NCM_IMAGE_SIZE`），歌曲播放层高清封面见 `src/types/song.ts` 的 `coverLargeUrl`
> 记录时间：2026-11-14；更新：2026-12-16（新增歌曲播放层原图封面例外）
> 关联：[upstream-notes.md](./upstream-notes.md)（上游接口现状）；原调研稿（图片缓存 / 尺寸参数）已并入本文并归档删除
> 关联组件：`src/client/components/image.tsx`（`NcmImage`）
> 涉及文件：7 个宿主侧文件 —— `common.api.ts`、`song.api.ts`、`artist.api.ts`、`comment.api.ts`、`user.api.ts`、`auth.api.ts`、`services/account.service.ts`

---

## 1. 背景：从「做缓存」到「改 URL」

这件事在对话里经过三轮，结论被修正过两次，记录如下（避免以后重走弯路）：

| 轮次 | 用户提出的问题 | 当时的结论 | 后来发现 |
|---|---|---|---|
| 1 | 「歌手图片能否缓存，不重复发请求加载？先调研」 | CDN 有 **1 年强缓存**，同一 URL 不重复走网络；判断"重复请求"来自 React 组件卸载重建 `<img>` DOM，建议做 blob 缓存 / 保留 DOM | 只看响应头，**漏看了图片本身有多大** |
| 2 | 贴出 DevTools 截图：「响应头有缓存吗？我怎么看着每张图都要发请求出去，图片尺寸也很大，会闪烁」 | 补充实测：根因**不是缓存失效，而是加载未压缩原图**（最大 6.4MB）。方案优先级重排，**加 `?param=` 尺寸参数**升为第一 | — |
| 3 | 「我认可方案 1，甚至其他地方是否都可以这么做？」 | 把尺寸参数从歌手页**推广到全项目 14 处**图片 URL | — |

**最终落地的不是「缓存方案」，而是「URL 尺寸参数」**——名字里的"图片缓存"是问题入口，真正的解法在别处。这一点是本文档最需要传达的。

### 现象

- DevTools Network（Img 过滤）里每张 jpg 都是 `200`，显示 2.5 MB / 99.7 kB / 6.7 kB 等**实际大小**，耗时 106–123 ms；
- 但同一张图的响应头写着 `Cache-Control: max-age=31536000`、`Cdn-Cache: HIT`；
- 92px 的歌手头像、140px 的专辑封面，实际拉的是几 MB 原图，切页面时有明显加载闪烁。

---

## 2. 四个容易混淆的点

### 2.1 缓存确实存在，而且三层都命中

```
Age              6917752
Cache-Control    max-age=31536000
Cdn-Cache        HIT
X-Cache-Status   HIT
Ohc-Cache-Hit    fz5un57 [4], xiangyix152 [4]
Content-Length   6407063          ← 6.4 MB 原图
```

| 层 | 证据 | 含义 |
|---|---|---|
| 浏览器 | `max-age=31536000`（1 年） | 本地可缓存 1 年，期内不发条件请求 |
| CDN 边缘 | `Cdn-Cache: HIT` / `X-Cache-Status: HIT` | CDN 节点已缓存，无需回源 |
| CDN 时长 | `Age: 6917752`（约 80 天） | 资源在 CDN 上已存活 80 天 |

另外多张图的实测还给出：`Access-Control-Allow-Origin: *`（前端 `fetch` 拿 blob 无跨域障碍，方案 ② 可行）；图片 URL 是固定 hash 路径（`.../<hash>/<id>.jpg`），**不含时间戳签名**，与音频临时直链不同，缓存 key 稳定；无 `ETag`、有 `Last-Modified`。

### 2.2 `Cdn-Cache: HIT` ≠ 浏览器缓存命中

最容易误判的一点：CDN 命中只说明 **CDN 不用回源站**，浏览器照样要把这 6.4MB 从 CDN **下载一遍**。所以截图里状态 `200` + 显示实际大小是完全正常的表现，与响应头有缓存并不矛盾。

### 2.3 图里是「一批不同的图」，不是同一张图重复请求

截图里 8 个文件名各不相同（`10995116774158644`、`1099511649556409`、`334818767655344`、`10951170269487680`…），是不同歌手的不同头像。首次进入列表，每张图首次加载必然各发一次。响应头的 1 年缓存只对该 URL 的**第二次及以后**生效。

> 若切走页面再回来、同一 URL **又**出现 `200` + 实际大小（而非 `from memory/disk cache`），那才是缓存未命中，排查方向：DevTools 是否勾了 **Disable cache**；或大图撑爆内存缓存被淘汰（6.4MB × 30 ≈ 190MB，Chrome 内存缓存很容易清空）。

### 2.4 真正的根因：URL 没带尺寸参数

改造前 `httpsUrl()`（`common.api.ts`）只做 `http → https` 替换，`mapArtistCard` / `mapAlbum` / `mapPlaylist` / `mapSong` 全部原样透传 `picUrl`：

```ts
// 改造前
coverUrl: httpsUrl(raw.coverImgUrl ?? raw.picUrl)   // → https://p1.music.126.net/xxx/yyy.jpg
```

**全项目从没有拼过 `?param=`**，于是 92px 的头像拉 1.4~6.4MB 原图。缓存机制本身没问题，问题是「缓存了一堆不该下载的大文件」。

---

## 3. 实测数据

### 3.1 `?param=` 的压缩比

网易云参数格式为 `?param={宽}y{高}`。对同一张真实歌手头像发 `Range: bytes=0-1023`（只下载 1KB），从 `Content-Range` 读文件总大小：

| URL | 总大小 | 相对原图 | Cache-Control |
|---|---|---|---|
| 原图（无参数） | **1,429,104 B（1.4 MB）** | 100% | `max-age=31536000` |
| `?param=500y500` | 467,208 B | 33% | 同上 |
| `?param=300y300` | 181,850 B | 13% | 同上 |
| `?param=200y200` | 85,661 B | 6% | 同上 |
| `?param=140y140` | **44,809 B（44 KB）** | **3%** | 同上 |
| `?param=100y100` | 24,741 B | 2% | 同上 |

- 另一张 2000×2000 / 316KB 的专辑封面，`?param=200y200` 后只有 **7,677 B**；
- 某歌手头像原图实为 **15356×7438**，`?param=200y200` 后 85KB；
- **所有变体缓存策略完全一致**，加参数不会破坏缓存。

### 3.2 非方形图片不会被拉伸

对 1440×1080 的 MV 封面实测，`?param=320y200` 返回精确 **320×200**（居中裁剪到目标比例，不拉伸变形）。因此 MV 卡片（CSS `aspect-ratio: 16/10`）用 `mv=320y200`，避免拿到方形图后被 CSS 二次裁切。

### 3.3 改造后真实 URL 的体积

| 用途 | 总大小 | 缓存头 |
|---|---|---|
| 我的头像 `200y200` | 8,472 B | `max-age=31536000` |
| 我的背景 `800y800` | 86,608 B | 同上 |
| 歌单封面 `300y300` | 145,126 B | 同上 |

对比原图，单图流量下降约 1~2 个数量级。

---

## 4. 方案决策

| 优先级 | 方案 | 代价 | 收益 | 状态 |
|---|---|---|---|---|
| **①** | **URL 加 `?param=` 尺寸参数** | 极低：1 个工具函数 + 调用点传档位 | 单图 1.4MB→几十 KB，闪烁基本消除；缓存不变 | ✅ **已实施**（全项目 14 处） |
| ② | 前端 blob LRU 内存缓存 | 中：并发去重、`revokeObjectURL`、内存上限、失败回退 | 同一 URL 全局只 fetch 一次，DevTools 里也只出现一条 | ⬜ 未做 |
| ③ | 避免 `<img>` DOM 卸载 | 中：改 `panel.tsx` 与详情页 Tab 渲染为 `display:none` | 消除组件重建导致的重复记录与闪烁 | ⬜ 未做 |
| ④ | 预加载 / 宿主代理缓存 / Service Worker | 高或收益低 | 见调研报告 §3 | ❌ 不推荐 |

**为什么先做 ①**：它同时解决了「流量大」和「加载慢导致闪烁」两个真问题，改动量最小，且不需要碰渲染层。②③ 只解决 DevTools 记录与视觉闪烁，是锦上添花，且互不冲突，可后续叠加。

**为什么不做宿主代理缓存**：CDN 已有 1 年强缓存，再落盘属于重复造轮子，还带来宿主 IO / 磁盘管理成本。

---

## 5. 实现

### 5.1 档位常量与工具函数（`common.api.ts`）

```ts
/** 按前端实际显示尺寸 ×2 左右取，兼顾 Retina。 */
export const NCM_IMAGE_SIZE = {
  xs:   '100y100',  // 评论/关系头像、徽章、认证图标、歌曲封面、扫码头像
  sm:   '200y200',  // 歌手列表卡片头像、专辑封面、我的 Hero 头像
  md:   '300y300',  // 歌单封面、歌手详情大头像
  mv:   '320y200',  // MV 封面（16:10）
  hero: '800y800',  // 我的 Hero 模糊背景
} as const

const NCM_IMAGE_HOST = /^https:\/\/[^/]*music\.126\.net\//

/** http→https + 追加 ?param=，三重安全兜底。 */
export function imageUrl(raw: string | null | undefined, size?: string): string {
  const url = httpsUrl(raw)
  if (url === '' || size === undefined || size === '') return url
  if (!NCM_IMAGE_HOST.test(url)) return url   // 第三方头像只升级 https
  if (/[?&]param=/.test(url)) return url      // 上游已带参数，不重复追加
  const sep = url.includes('?') ? '&' : '?'
  return `${url}${sep}param=${size}`
}
```

`httpsUrl()` 保留为底层函数（并兜住上游偶发的 `null`），外部调用点全部改用 `imageUrl()`。

### 5.2 调用点映射

| 文件 | 字段 | 档位 |
|---|---|---|
| `common.api.ts` `mapPlaylist` | 歌单封面 | `md` |
| `common.api.ts` `mapSong` | 歌曲封面 | `xs` |
| `common.api.ts` `mapSong` | 歌曲播放层高清封面 `coverLargeUrl` | 不传 `size`，只做 `httpsUrl()` |
| `song.api.ts` `fetchNewSongs` | 首页新歌封面 | `xs` |
| `artist.api.ts` `mapArtistCard` | 歌手列表头像 | `sm` |
| `artist.api.ts` `fetchArtistInfo` | 歌手详情大头像 | `md` |
| `artist.api.ts` `fetchArtistAlbums` | 专辑封面 | `sm` |
| `artist.api.ts` `fetchArtistMvs` | MV 封面 | `mv` |
| `comment.api.ts` `fetchComments` | 评论头像（`user.avatarUrl`） | `xs` |
| `user.api.ts` `fetchBadgeSummary` | 徽章图标 | `xs` |
| `user.api.ts` `mapRelationUser` | 关注/粉丝头像 | `xs` |
| `services/account.service.ts` `mapProfile` | 我的 Hero 头像 | `sm` |
| 同上 | 我的 Hero 背景 | `hero` |
| 同上 | 认证图标 `authIconUrl` | `xs` |
| `auth.api.ts` `checkQrKey` | 扫码登录头像 | `xs` |

改造示例：

```ts
// 改造后
coverUrl: imageUrl(raw.coverImgUrl ?? raw.picUrl, NCM_IMAGE_SIZE.md)
// → https://p1.music.126.net/xxx/yyy.jpg?param=300y300
coverLargeUrl: httpsUrl(raw.album?.picUrl ?? raw.picUrl)
// → 不追加 ?param=，保留上游原图尺寸；歌曲播放层展示与导出封面图使用
```

### 5.3 歌曲播放层的原图封面例外

全局默认策略是「按显示尺寸加 `?param=`，减少流量与闪烁」；但歌曲播放层左侧的大封面与「导出封面图」需要原图，不能复用列表里的 `coverUrl`。因此 `mapSong` 并行产出两个字段：

- `coverUrl`：列表 / 播放栏小图，`imageUrl(..., NCM_IMAGE_SIZE.xs)`；
- `coverLargeUrl`：播放层高清图，`httpsUrl(...)` 只升级 https、不追加尺寸参数，`fetchNewSongs` 等直接上游映射也按同样规则处理。

这是全项目刻意不压缩图片的一处例外：展示尺寸更大，且导出需要上游原始清晰度。客户端 `NcmSongPage` 用 `coverLargeUrl ?? coverUrl` 兜底旧数据；导出文件名后缀统一为「封面图」。

### 5.4 为什么放在宿主侧

- 所有图片 URL 都由宿主侧的 `map*` 函数产出，是**唯一收口点**，改一处即可覆盖全部页面；
- 上游返回的 `picUrl` 常是 `http://`，宿主侧统一升级 https，避免页面混合内容拦截；
- 白名单判断（是否 `music.126.net`）在宿主侧做，浏览器侧 `NcmImage` 无需感知任何业务规则。

### 5.5 浏览器侧保持不变

`NcmImage` 仍是原生 `<img src>` + `loading="lazy"` + `decoding="async"` + 失败兜底，**没有任何 JS 层缓存**：

```tsx
const hasSource = typeof src === 'string' && src.trim() !== '' && !failed
// ...
{hasSource ? <img src={src} onError={() => setFailed(true)} /> : <兜底图 />}
```

缓存完全依赖浏览器 HTTP 缓存（`max-age=31536000`）。这也是 ②③ 未做时的现状。

---

## 6. 验证

用真实登录 Cookie 走**已构建产物**的宿主路由，逐类检查返回的 URL：

```
歌手列表头像 ✅ 200y200    歌手详情大头像 ✅ 300y300   热门歌曲封面 ✅ 100y100
专辑封面   ✅ 200y200    MV 封面       ✅ 320y200   推荐歌单封面 ✅ 300y300
新歌封面   ✅ 100y100    我的头像      ✅ 200y200   我的背景     ✅ 800y800
我喜欢的   ✅ 300y300    关注列表头像  ✅ 100y100   评论头像     ✅ 100y100
```

- 评论头像在 DTO 的 `user.avatarUrl`，不是顶层字段；
- 体积用 `Range: bytes=0-1023` 请求，从 `Content-Range: bytes 0-1023/<总大小>` 读取，避免为了测体积把大图整个下载下来；
- 每次改完执行 `npm run typecheck && npm run build`；profile 是 symlink，构建后**需重启 dsh web 让宿主侧新代码生效**，再刷新页面拉新 URL。

---

## 7. 已知代价与注意事项

1. **一次性重新加载**：URL 多了 `?param=`，所有图片会有一次新的首次加载，之后才进入 1 年缓存期。
2. **域名白名单**：非 `music.126.net` 的图片（第三方头像、某些认证图标）只升级 https、不追加参数，避免拼出无效 URL。
3. **幂等**：`imageUrl` 检测到 URL 已带 `param=` 会直接返回，不会拼成 `?param=A&param=B`。
4. **音频直链不走这里**：`song.api.ts` 的 `toSongUrl` 里仍有 `replace(/^http:\/\//, 'https://')`，那是音频播放地址，与图片无关，不要误改。
5. **`hero=800y800`** 会把宽幅背景裁成方形；因为页面上做了 `blur(70px)` + `background-size: cover`，视觉上无感。若以后改成展示原图背景，需换更大/保持比例的档位。

---

## 8. 维护：新增图片字段时怎么选档

1. 在宿主侧 `map*` 里用 `imageUrl(上游字段, NCM_IMAGE_SIZE.<档>)`，**不要**直接透传 `picUrl`，也不要只调 `httpsUrl()`。
2. 按前端实际显示尺寸选档（约为显示尺寸 ×1.5~2，兼顾 Retina）：
   - ≤ 48px（歌曲封面、评论/关系头像、图标）→ `xs`
   - ~92–140px（列表头像、专辑卡片）→ `sm`
   - ~158–168px（歌单卡片、详情大头像）→ `md`
   - 16:10 宽幅（MV 卡片）→ `mv`
   - 模糊大背景 → `hero`
   - 歌曲播放层高清封面 / 封面图导出 → 不加档位，使用 `httpsUrl()` 生成 `coverLargeUrl`
3. 需要新档位时在 `NCM_IMAGE_SIZE` 加常量，格式为 `{宽}y{高}`；先用 Range 请求确认 CDN 返回 206 且 `Content-Range` 总大小符合预期。
4. `npm run typecheck && npm run build`，重启 dsh web 后刷新验证。

---

## 9. 待办 / 可选增强

- [ ] **方案 ② blob LRU 缓存**：在 `NcmImage` 内做全局 `Map<url, objectURL>`，所有使用方自动受益。实测 CORS 已放开。需处理并发去重、`revokeObjectURL`、内存上限与失败回退到原始 `src`。
- [ ] **方案 ③ 避免 DOM 卸载**：`panel.tsx`（列表↔详情切换）与 `artist/page.tsx`（Tab 条件渲染）改为渲染后 `display:none` 切显隐，消除组件重建带来的 DevTools 记录与闪烁。注意配合"首次切到才加载数据"避免多余接口。
- [ ] 当前 `NcmImage` 用 `loading="lazy"`，首屏大头像传了 `loading="eager"`；若继续优化首屏，可评估 `fetchPriority="high"` / `img.decode()` 预热。
- [ ] 调研报告 §3 的 D/E/F（预加载 / 宿主代理缓存 / Service Worker）已评估为低收益或高成本，**暂不做**。
