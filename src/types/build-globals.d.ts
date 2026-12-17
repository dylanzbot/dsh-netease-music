/** 构建时注入的插件版本号。 */
declare const __NCM_PLUGIN_VERSION__: string

/** 构建时注入的 GitHub Issues 地址。 */
declare const __NCM_ISSUES_URL__: string

/** 构建时从 package.json 注入的插件包元数据。 */
declare const __NCM_PACKAGE_METADATA__: {
  readonly name: string
  readonly version: string
  readonly repository: string
}
