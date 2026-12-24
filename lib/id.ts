const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz'

export const ID_LENGTH = 8

// 生成长度为 8 的小写字母数字短 id
export function generateId(): string {
  const bytes = new Uint8Array(ID_LENGTH)
  const c = globalThis.crypto
  if (c && typeof c.getRandomValues === 'function') {
    c.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
  }
  let id = ''
  for (let i = 0; i < bytes.length; i++) id += ALPHABET[bytes[i] % ALPHABET.length]
  return id
}

export function isShortId(value: string): boolean {
  return /^[0-9a-z]{8}$/.test(value)
}
