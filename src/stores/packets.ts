import  { PacketRow } from '../services/mqtt/utils/packets'
const MAX_ROWS = 2000
const FLUSH_MS = 1000

export const usePacketsStore = defineStore('packets', () => {
  const rows = shallowRef<readonly PacketRow[]>([])  // 新的在前，每秒最多更新一次
  const buffer: PacketRow[] = []                     // 新的在前，最多 MAX_ROWS 条，只在 store 内部使用
  let timer: ReturnType<typeof setTimeout> | null = null

  function addRow(row: PacketRow) {
    buffer.unshift(Object.freeze(row))
    if (buffer.length > MAX_ROWS) {
      buffer.length = MAX_ROWS  // 丢弃最旧的
    }
    // 1 秒内到达的消息合并成一次刷新
    timer ??= setTimeout(flush, FLUSH_MS)
  }

  function flush() {
    timer = null
    rows.value = [...buffer]  // 新数组，触发一次更新
  }

  return { rows, addRow }
})