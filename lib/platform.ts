type CapacitorGlobal = {
  isNativePlatform?: () => boolean
}

// Capacitor 原生壳（APK）中注入 window.Capacitor，浏览器中不存在
export function isNativeShell(): boolean {
  if (typeof window === 'undefined') return false
  const capacitor = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor
  return Boolean(capacitor?.isNativePlatform?.())
}
