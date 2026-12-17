import { defineConfig } from 'vitest/config'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  name: string
  version: string
  repository?: { url?: string }
}

const repository = typeof pkg.repository?.url === 'string'
  ? pkg.repository.url
      .replace(/^git\+/, '')
      .replace(/^git:/, '')
      .replace(/\.git$/, '')
      .replace(/^https:\/\/github\.com\//, '')
  : ''

export default defineConfig({
  // 与构建脚本保持同一套注入值，源码测试无需再 mock 构建期全局量。
  define: {
    __NCM_PLUGIN_VERSION__: JSON.stringify(pkg.version),
    __NCM_ISSUES_URL__: JSON.stringify('https://github.com/dylanzbot/dsh-netease-music/issues'),
    __NCM_PACKAGE_METADATA__: JSON.stringify({ name: pkg.name, version: pkg.version, repository }),
  },
  test: {
    // 所有测试集中在 tests/ 下，按 client / host 分子目录。
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    // 默认用 Node 环境（host 侧与纯函数测试）。需要 DOM 的测试文件用
    // 文件头注释 `// @vitest-environment jsdom` 单独切换。
    environment: 'node',
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts', 'src/**/*.tsx'],
      reporter: ['text', 'html'],
    },
  },
})
