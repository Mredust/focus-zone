export function decideSwipe(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  threshold = 40,
): 'open' | 'close' | 'none' {
  const dx = endX - startX
  const dy = endY - startY
  if (Math.abs(dy) > Math.abs(dx)) return 'none'
  if (dx < -threshold) return 'open'
  if (dx > threshold) return 'close'
  return 'none'
}
