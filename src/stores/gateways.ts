import type { GwHeartbeatMsg, GwStatusMsg } from '@/services/mqtt/type'
import { useEventsStore, type NewEvent } from './events'

export interface GatewayState {
  id: string
  online: boolean
  statusAt: number | null // 最后一次收到 status 的时间，ms
  lastHeartbeat: number | null // 最后一次收到心跳的时间，ms。还没收到过为 null
  lastSeen: number | null // 最后一次收到该网关非 retain 上行消息的时间，ms（含设备 data）
  heartbeat: GwHeartbeatMsg['value'] | null // 最后一次心跳的内容：uptimeS、freeHeap、rssi、nodes
}

type GatewayMap = Readonly<Record<string, Readonly<GatewayState>>>

const ACTIVE_THROTTLE_MS = 1000

function createGatewayState(id: string): GatewayState {
  return {
    id,
    online: false,
    statusAt: null,
    lastHeartbeat: null,
    lastSeen: null,
    heartbeat: null,
  }
}

// 网关运行状态。网关 id 不写死（订阅的是 gw/+），第一次收到某个网关的消息时创建。
// 写入口：applyStatus / applyHeartbeat / markGatewayActive 由 handler 调用，markGatewayOffline 由 presence 调用；组件只读 gateways。
// status / heartbeat 每秒只有一两条直接替换快照；高频 data 触发的 markGatewayActive 按 1 秒节流
export const useGatewaysStore = defineStore('gateways', () => {
  const gateways = shallowRef<GatewayMap>(Object.freeze({}))
  const events = useEventsStore()

  function saveGateway(next: GatewayState, event: NewEvent | null) {
    gateways.value = Object.freeze({ ...gateways.value, [next.id]: Object.freeze(next) })
    if (event) events.add(event)
  }

  // ---------- 写入口 ----------

  // 收到网关 status 消息时写入网关状态
  // 订阅时 broker 先发一条 retained status；重连后重发的是同一个值，不会产生事件
  function applyStatus(msg: GwStatusMsg, at: number) {
    const old = gateways.value[msg.gatewayId]
    const online = msg.value === 'online'
    const next: GatewayState = {
      ...(old ?? createGatewayState(msg.gatewayId)),
      online,
      statusAt: at,
    }

    // 首次出现，或在线状态发生翻转时记事件
    let event: NewEvent | null = null
    if (!old || old.online !== online) {
      event = online
        ? { kind: 'gateway', type: 'online', targetId: next.id, at }
        : { kind: 'gateway', type: 'offline', targetId: next.id, at, reason: 'status' }
    }
    saveGateway(next, event)
  }

  // 收到心跳时写入网关状态
  function applyHeartbeat(msg: GwHeartbeatMsg, at: number) {
    const old = gateways.value[msg.gatewayId]
    const next: GatewayState = {
      ...(old ?? createGatewayState(msg.gatewayId)),
      online: true,
      lastHeartbeat: at,
      lastSeen: at,
      heartbeat: msg.value,
    }

    const event: NewEvent | null =
      !old || !old.online ? { kind: 'gateway', type: 'online', targetId: next.id, at } : null
    saveGateway(next, event)
  }

  // 收到该网关转发的非 retain 上行消息（如设备 data）时调用：证明网关此刻存活。
  // 不改 lastHeartbeat（保持心跳时间真实）；已在线且 1 秒内刚更新过则跳过，避免高频刷新快照
  function markGatewayActive(gatewayId: string, at: number) {
    const old = gateways.value[gatewayId]
    if (old?.online && old.lastSeen !== null && at - old.lastSeen < ACTIVE_THROTTLE_MS) return

    const next: GatewayState = {
      ...(old ?? createGatewayState(gatewayId)),
      online: true,
      lastSeen: at,
    }

    const event: NewEvent | null =
      !old || !old.online ? { kind: 'gateway', type: 'online', targetId: next.id, at } : null
    saveGateway(next, event)
  }

  // 网关心跳超时下线，由 presence 判断后调用。status offline 走 applyStatus，不经过这里
  function markGatewayOffline(ids: readonly string[], at: number) {
    // 先拿原状态，之后会覆盖
    const nextMap: Record<string, Readonly<GatewayState>> = { ...gateways.value }
    const offlineEvents: NewEvent[] = []

    for (const id of ids) {
      const old = nextMap[id]
      if (!old?.online) continue
      // 覆盖旧的online状态
      nextMap[id] = Object.freeze({ ...old, online: false })
      offlineEvents.push({
        kind: 'gateway',
        type: 'offline',
        targetId: id,
        at,
        reason: 'heartbeat',
      })
    }

    if (offlineEvents.length === 0) return
    gateways.value = Object.freeze(nextMap)
    events.add(...offlineEvents)
  }

  return { gateways, applyStatus, applyHeartbeat, markGatewayActive, markGatewayOffline }
})
