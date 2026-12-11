import { OFFLINE_TIMEOUT_MS } from '@/domain/rules'
import type { DeviceId } from '@/services/mqtt/type'
import { useConnectionStore } from '@/stores/connection'
import { useDevicesStore, type DeviceState } from '@/stores/devices'

// 设备在线检测：每秒检查一次，把超时的设备交给 devices store 标为离线。
// connection / devices（以后还有 gateways）三个 store 只在这里交汇，store 之间互不依赖。
//
// 只判断设备本身是否离线。浏览器和 broker 断开是另一回事
// 由界面根据 connection.status 显示“通讯中断”，不写进设备状态

const CHECK_MS = 1000

let timer: ReturnType<typeof setInterval> | null = null

// 这台设备是否已超时。超时从 lastSeen 和 connectedAt 中更晚的那个开始算：
// 以后改成跟随网关心跳时只改这里
function isTimedOut(s: Readonly<DeviceState>, connectedAt: number | null, now: number): boolean {
  if (!s.online || s.lastSeen === null) return false
  const base = Math.max(s.lastSeen, connectedAt ?? 0)
  return now - base > OFFLINE_TIMEOUT_MS
}

function check(now: number) {
  const connection = useConnectionStore()
  // 浏览器自己没连上时收不到任何消息，直接返回
  if (connection.status !== 'connected') return

  const devices = useDevicesStore()
  // 读的是快照，最多比实时状态晚 250 ms，相对 6 s 的超时可以忽略
  const ids: DeviceId[] = []
  for (const s of Object.values(devices.devices)) {
    if (isTimedOut(s, connection.connectedAt, now)) ids.push(s.id)
  }
  if (ids.length > 0) devices.markOffline(ids, now, 'timeout')
}

// 由 main.ts 调用，重复调用不会多出定时器
export function startPresence() {
  timer ??= setInterval(() => check(Date.now()), CHECK_MS)
}

export function stopPresence() {
  if (timer !== null) clearInterval(timer)
  timer = null
}
