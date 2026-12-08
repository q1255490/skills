// Same encoding and random suffix as createKey('llm'); no SDK dependency.
import { pathToFileURL } from 'node:url'
const encode = (value, chars) => {
  if (value === 0) return '0'
  let result = ''
  while (value > 0) { result = chars[value % 62] + result; value = Math.floor(value / 62) }
  return result
}
export const createKey = () => 'llm' +
  encode(Date.now(), '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz') +
  encode(Math.floor(Math.random() * 62 ** 7), '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ')

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const count = Number(process.argv[2] ?? 1)
  if (!Number.isSafeInteger(count) || count < 1 || count > 10000) throw Error('count must be an integer between 1 and 10000')
  const keys = new Set()
  while (keys.size < count) keys.add(createKey())
  process.stdout.write(JSON.stringify([...keys], null, 2) + '\n')
}
