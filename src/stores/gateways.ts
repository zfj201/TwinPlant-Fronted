import type { GwHeartbeatMsg, GwStatusMsg } from '@/services/mqtt/type'
import { useEventsStore, type NewEvent } from './events'

export interface GatewayState {
  id: string
  online: boolean
  statusAt: number | null // 最后一次收到 status 的时间，ms
  lastHeartbeat: number | null // 最后一次收到心跳的时间，ms。还没收到过为 null
  heartbeat: GwHeartbeatMsg['value'] | null // 最后一次心跳的内容：uptimeS、freeHeap、rssi、nodes
}

type GatewayMap = Readonly<Record<string, Readonly<GatewayState>>>

// 网关运行状态。网关 id 不写死（订阅的是 gw/+），第一次收到某个网关的消息时创建。
// 写入口：applyStatus / applyHeartbeat 由 handler 调用，markOffline 由 presence 调用；组件只读 gateways。
// 网关消息每秒只有一两条，每次变化直接替换快照，不节流
export const useGatewaysStore = defineStore('gateways', () => {
  const currentState: Record<string, Readonly<GatewayState>> = {}
  const gateways = shallowRef<GatewayMap>(Object.freeze({}))
  const events = useEventsStore()

  function flush() {
    gateways.value = Object.freeze({ ...currentState })
  }

  // 整个替换这个网关的状态。在线状态变了就记事件；第一次出现只算建立初始状态，不记
  function write(next: GatewayState, reason: 'status' | 'heartbeat', at: number) {
    const old = currentState[next.id]
    currentState[next.id] = Object.freeze(next)
    if (old && old.online !== next.online) {
      const ev: NewEvent = next.online
        ? { kind: 'gateway', type: 'online', targetId: next.id, at }
        : { kind: 'gateway', type: 'offline', targetId: next.id, at, reason }
      events.add(ev)
    }
  }

  function blank(id: string): GatewayState {
    return { id, online: false, statusAt: null, lastHeartbeat: null, heartbeat: null }
  }

  // ---------- 写入口 ----------

  // status 是网关自己报的（或 broker 代发的遗嘱），属于事实，直接写。
  // 订阅时 broker 先发一条 retained status；重连后重发的是同一个值，不会产生事件
  function applyStatus(msg: GwStatusMsg, at: number) {
    const base = currentState[msg.gatewayId] ?? blank(msg.gatewayId)
    write({ ...base, online: msg.value === 'online', statusAt: at }, 'status', at)
    flush()
  }

  // 能收到心跳说明网关活着，同时标为在线
  function applyHeartbeat(msg: GwHeartbeatMsg, at: number) {
    const base = currentState[msg.gatewayId] ?? blank(msg.gatewayId)
    write({ ...base, online: true, lastHeartbeat: at, heartbeat: msg.value }, 'heartbeat', at)
    flush()
  }

  // 心跳超时，由 presence 判断后调用。status offline 走 applyStatus，不经过这里
  function markOffline(ids: readonly string[], at: number) {
    let changed = false
    for (const id of ids) {
      const s = currentState[id]
      if (!s?.online) continue
      write({ ...s, online: false }, 'heartbeat', at)
      changed = true
    }
    if (changed) flush()
  }

  return { gateways, applyStatus, applyHeartbeat, markOffline }
})
