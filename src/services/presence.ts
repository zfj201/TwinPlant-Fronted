import { OFFLINE_TIMEOUT_MS } from '@/domain/rules'
import type { DeviceId } from '@/services/mqtt/type'
import { useConnectionStore } from '@/stores/connection'
import { useDevicesStore, type DeviceState } from '@/stores/devices'
import { useGatewaysStore, type GatewayState } from '@/stores/gateways'

// 网关与设备在线检测：每秒检查一次，把超时的网关和设备标为离线。
// connection / devices / gateways 三个 store 只在这里交汇，store 之间互不依赖。
//
// 只判断网关和设备本身是否离线。浏览器和 broker 断开是另一回事
// 由界面根据 connection.status 显示“通讯中断”，不写进网关/设备状态

const CHECK_MS = 1000

let timer: ReturnType<typeof setInterval> | null = null

// 网关是否已超时。取 lastHeartbeat / statusAt / lastSeen 中更晚的那个：
// 1. 避免网关重连刚发 status: online 时被旧的 lastHeartbeat 误判超时
// 2. 偶发丢心跳但设备 data 仍在持续到达时，避免出现“网关离线、设备在线”的矛盾状态
function isGatewayTimedOut(
  g: Readonly<GatewayState>,
  connectedAt: number | null,
  now: number,
): boolean {
  if (!g.online) return false
  const lastAlive = Math.max(g.lastHeartbeat ?? 0, g.statusAt ?? 0, g.lastSeen ?? 0)
  if (lastAlive === 0) return false
  const base = Math.max(lastAlive, connectedAt ?? 0)
  return now - base > OFFLINE_TIMEOUT_MS
}

// 单台设备是否已超时。超时从 lastSeen 和 connectedAt 中更晚的那个开始算
function isDeviceTimedOut(
  s: Readonly<DeviceState>,
  connectedAt: number | null,
  now: number,
): boolean {
  if (!s.online || s.lastSeen === null) return false
  const base = Math.max(s.lastSeen, connectedAt ?? 0)
  return now - base > OFFLINE_TIMEOUT_MS
}

// 网关离线时，把挂在这些网关下的在线设备一并标为离线（原因 'gateway'）。
// 供本文件网关心跳超时与 handler.ts 收到 status: offline 共同调用
export function offlineDevicesOfGateways(gatewayIds: readonly string[], at: number) {
  if (gatewayIds.length === 0) return
  const gwSet = new Set(gatewayIds)
  const devices = useDevicesStore()

  const devIds: DeviceId[] = []
  for (const s of Object.values(devices.devices)) {
    if (s.online && s.gatewayId !== null && gwSet.has(s.gatewayId)) {
      devIds.push(s.id)
    }
  }
  if (devIds.length > 0) devices.markOffline(devIds, at, 'gateway')
}

function check(now: number) {
  const connection = useConnectionStore()
  // 浏览器自己没连上时收不到任何消息，直接返回
  if (connection.status !== 'connected') return

  const gateways = useGatewaysStore()
  const devices = useDevicesStore()

  // 1. 先查网关心跳超时：网关离线时优先联动带走名下设备（原因 'gateway'）
  const offlineGwIds: string[] = []
  for (const g of Object.values(gateways.gateways)) {
    if (isGatewayTimedOut(g, connection.connectedAt, now)) offlineGwIds.push(g.id)
  }
  if (offlineGwIds.length > 0) {
    gateways.markGatewayOffline(offlineGwIds, now)
    offlineDevicesOfGateways(offlineGwIds, now)
  }

  // 2. 再查剩余仍在线的单设备超时（原因 'timeout'）
  //    第 1 步 markOffline 已立即刷新快照，被网关带走的设备此时 online 为 false，不会重复判；
  //    其余设备的 lastSeen 读的是快照，最多比实时状态晚 250 ms，相对 6 s 的超时可以忽略
  const timeoutDevIds: DeviceId[] = []
  for (const s of Object.values(devices.devices)) {
    if (isDeviceTimedOut(s, connection.connectedAt, now)) timeoutDevIds.push(s.id)
  }
  if (timeoutDevIds.length > 0) devices.markOffline(timeoutDevIds, now, 'timeout')
}

// 由 main.ts 调用，重复调用不会多出定时器
export function startPresence() {
  timer ??= setInterval(() => check(Date.now()), CHECK_MS)
}

export function stopPresence() {
  if (timer !== null) clearInterval(timer)
  timer = null
}
