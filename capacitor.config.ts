import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Capacitor 配置
 *
 * 说明：这个 App 的数据全部在云端（登录后同步），并且云端服务会校验请求来源，
 * 所以 APK 里让 WebView 直接加载线上地址，而不是打包一份离线 HTML。
 * 好处：来源校验能通过、改了网页版手机上立刻生效、不用重新装 APK。
 * 代价：启动需要联网。
 *
 * 开源说明：下面的 server.url 是占位符。发布你自己的版本时，
 * 先按 README 配好云服务并部署网页，再把 url 换成你自己的线上地址
 * （带你的 sharecode），然后重新 npx cap sync android && 打包。
 */
const config: CapacitorConfig = {
  appId: 'com.mytasks.app',
  appName: 'DoIT',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
  server: {
    // 换成你自己的线上地址，例如：
    // url: 'https://你的应用.app.workbuddy.host/?sharecode=你的分享码',
    url: 'https://your-app.app.workbuddy.host/?sharecode=YOUR_SHARE_CODE',
    androidScheme: 'https',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_icon',
      iconColor: '#4C6EF5',
    },
  },
}

export default config
