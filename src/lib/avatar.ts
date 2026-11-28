/**
 * 头像图片处理：把任意来源（文件选择 / 相机插件）的图片
 * 裁成正方形并压缩成小尺寸 data URL，直接存数据库，不依赖文件存储。
 */

/** 入口：文件对象（网页端文件选择器用） */
export async function fileToAvatarDataUrl(file: File, size = 128): Promise<string> {
  if (!file || file.size === 0) throw new Error('没有读到图片，请重新选择')
  const raw = await readAsDataUrl(file)
  return dataUrlToAvatarDataUrl(raw, size)
}

/** 入口：data URL（APK 端相机/相册插件用） */
export async function dataUrlToAvatarDataUrl(raw: string, size = 128): Promise<string> {
  if (!raw || !raw.startsWith('data:image')) throw new Error('图片格式不支持')
  const img = await loadImage(raw)
  const side = Math.min(img.width, img.height)
  const sx = (img.width - side) / 2
  const sy = (img.height - side) / 2

  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('浏览器不支持图片处理')
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size)
  const dataUrl = canvas.toDataURL('image/jpeg', 0.86)
  // 部分 WebView 会返回空的 "data:,"，这种情况视为失败
  if (!dataUrl || dataUrl === 'data:,' || dataUrl.length < 100) {
    throw new Error('图片处理失败，请换一张照片试试')
  }
  return dataUrl
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('读取图片失败'))
    reader.readAsDataURL(file)
  })
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('图片解码失败，请换一张照片'))
    img.src = src
  })
}
