import type { AlarmLevel } from '@/domain/rules'

// 设备离线的原因：所属网关离线 / 设备自己超时
export type DeviceOfflineReason = 'gateway' | 'timeout'
// 网关离线的原因：收到 status offline（网关主动发或 broker 代发遗嘱）/ 心跳超时
export type GatewayOfflineReason = 'status' | 'heartbeat'

interface EventCommon {
  at: number // ms
  targetId: string // 设备 id 或网关 id
}

type EventPayload =
  | { kind: 'device'; type: 'level'; from: AlarmLevel; to: AlarmLevel }
  | { kind: 'device'; type: 'online' }
  | { kind: 'device'; type: 'offline'; reason: DeviceOfflineReason }
  | { kind: 'gateway'; type: 'online' }
  | { kind: 'gateway'; type: 'offline'; reason: GatewayOfflineReason }

// 新增事件时传参用（不含 id）
export type NewEvent = EventCommon & EventPayload

// 存入 store 后的完整事件（由 store 补上自增 id，表格 rowKey 用）
export type PlantEvent = NewEvent & { id: number }

type EventMap = Readonly<Record<string, readonly PlantEvent[]>>

// 每个设备、网关最多存 100 条事件数据
const MAX_PER_TARGET = 100
const EMPTY: readonly PlantEvent[] = Object.freeze([])

// 新事件插到最前面，超过上限时丢掉最旧的
function prependWithLimit(list: readonly PlantEvent[], ev: PlantEvent): readonly PlantEvent[] {
  return Object.freeze([ev, ...list.slice(0, MAX_PER_TARGET - 1)])
}

// 不依赖其他 store，只由 devices / gateways store 写入，组件只读。
export const useEventsStore = defineStore('events', () => {
  const events = shallowRef<EventMap>(Object.freeze({}))
  let nextId = 1

  // 支持一次写入 1 条或多条，整批写完只替换一次快照（如网关下线带走一批设备）
  function add(...newEvents: NewEvent[]) {
    if (newEvents.length === 0) return

    const nextMap: Record<string, readonly PlantEvent[]> = { ...events.value }
    for (const input of newEvents) {
      const ev: PlantEvent = Object.freeze({ ...input, id: nextId++ })
      const prevList = nextMap[ev.targetId] ?? EMPTY
      nextMap[ev.targetId] = prependWithLimit(prevList, ev)
    }
    events.value = Object.freeze(nextMap)
  }

  // 某个设备或网关的事件，没有时返回同一个空数组
  function getEventsById(targetId: string): readonly PlantEvent[] {
    return events.value[targetId] ?? EMPTY
  }

  return { events, add, getEventsById }
})
