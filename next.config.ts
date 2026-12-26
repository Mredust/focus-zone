import type { NextConfig } from 'next'

// 移动端 APK 构建时通过 NEXT_OUTPUT=export 走静态导出，普通构建保持 Node 服务
const isMobileExport = process.env.NEXT_OUTPUT === 'export'

const nextConfig: NextConfig = {
  output: isMobileExport ? 'export' : undefined,
  trailingSlash: true,
  images: { unoptimized: true },
  serverExternalPackages: isMobileExport ? undefined : ['pg'],
}

export default nextConfig
