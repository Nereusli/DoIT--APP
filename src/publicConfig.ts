/**
 * 云服务公开配置
 *
 * 用一个文件集中管理云端地址与 publishableKey。
 * 仓库里的默认值是占位符，直接用会连不上；要本地跑起来，请按 README
 * 「配置自己的云服务」一节，在项目根目录建 .env.local 填自己的值：
 *
 *   VITE_CLOUD_ENDPOINT=https://你的应用.app.workbuddy.host
 *   VITE_CLOUD_PUBLISHABLE_KEY=wbpk_你的publishableKey
 *
 * oauthRelayBaseUrl 是平台公共的 OAuth 中转地址，一般不用改。
 */
export const publicConfig = {
  endpoint:
    import.meta.env.VITE_CLOUD_ENDPOINT ?? 'https://your-app.app.workbuddy.host',
  oauthRelayBaseUrl:
    import.meta.env.VITE_CLOUD_OAUTH_RELAY ??
    'https://www.workbuddy.cn/v2/as/genie-baas/oauth',
  publishableKey:
    import.meta.env.VITE_CLOUD_PUBLISHABLE_KEY ?? 'wbpk_replace_me',
}
