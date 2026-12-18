import { DEVICE_LIST, evaluate, type AlarmLevel, type DeviceReading } from '@/domain/rules'
import type { DeviceId, DeviceDataMsg, Quality, Src } from '@/services/mqtt/type'
import { useEventsStore, type NewEvent } from '@/stores/events'

export interface DeviceState {
  id: DeviceId
  value: DeviceReading['value'] | null // 最后一次的值，离线时保留；null = 还没收到过
  lastSeen: number | null // 最后一次收到数据的时间，ms。只由 applyData 写，保持真实值
  online: boolean
  level: AlarmLevel // 离线期间保留，重新上线后滞回接着判
  quality: Quality | null
  src: Src | null
  gatewayId: string | null
}

type DeviceMap = Readonly<Record<DeviceId, Readonly<DeviceState>>>

const FLUSH_MS = 250 // 默认更新时间

// 写入口只有 applyData / markOffline，由 services 调用；组件只读 devices 和 groups。
// 分两层：currentState 每条消息都更新；devices 是给界面的，到一定时间或者发生变化才刷新一次，避免频繁更新界面。
// 数值变化最多 250 ms 刷新一次，级别或在线状态变化时立即刷新
export const useDevicesStore = defineStore('devices', () => {
  const eventsStore = useEventsStore()
  // 非响应式的当前状态。每台设备的对象都整个替换、不原地改，
  // 快照只浅拷贝最外一层，原地改会连已发出的快照一起改掉
  const currentState = Object.fromEntries(
    DEVICE_LIST.map((d) => [
      d.id,
      Object.freeze<DeviceState>({
        id: d.id,
        value: null,
        lastSeen: null,
        online: false,
        level: 'normal',
        quality: null,
        src: null,
        gatewayId: null,
      }),
    ]),
  ) as Record<DeviceId, Readonly<DeviceState>>

  // 响应式快照。要拷贝一份再冻结，直接冻结 currentState 之后就写不进去了
  const devices = shallowRef<DeviceMap>(Object.freeze({ ...currentState }))

  let flushTimer: ReturnType<typeof setTimeout> | null = null

  // ---------- 内部：刷新快照 ----------

  function flush() {
    // 真正刷新前把之前的定时器清除
    if (flushTimer !== null) {
      clearTimeout(flushTimer)
      flushTimer = null
    }
    devices.value = Object.freeze({ ...currentState })
  }

  // immediate：级别、在线状态变化时立即刷新；否则 FLUSH_MS 内的变化合并成一次
  function scheduleFlush(immediate: boolean) {
    if (immediate) flush()
    else flushTimer ??= setTimeout(flush, FLUSH_MS)
  }

  // ---------- 写入口 ----------

  // 一条校验通过的 data 消息。at 是浏览器收到的时间（row.at）
  function applyData(msg: DeviceDataMsg, at: number) {
    const old = currentState[msg.deviceId]
    const level = evaluate(msg, old.level)

    currentState[msg.deviceId] = Object.freeze<DeviceState>({
      id: msg.deviceId,
      value: msg.value,
      lastSeen: at,
      online: true,
      level,
      quality: msg.quality,
      src: msg.src,
      gatewayId: msg.gatewayId,
    })
    notify(currentState[msg.deviceId])

    const cameOnline = !old.online
    const levelChanged = level !== old.level

    scheduleFlush(levelChanged || cameOnline)

    // TODO events：levelChanged 记一条级别变化（old.level → level），cameOnline 记一条上线，时间用 at
    // 关于顺序问题，如果设备离线后恢复上线并同时告警，理应先显示上线再显示告警，所以先发 cameOnline 再发 levelChanged
    const pendingEvents: NewEvent[] = []
    if (cameOnline) {
      pendingEvents.push({ kind: 'device', type: 'online', targetId: msg.deviceId, at })
    }
    if (levelChanged) {
      pendingEvents.push({
        kind: 'device',
        type: 'level',
        targetId: msg.deviceId,
        at,
        from: old.level,
        to: level,
      })
    }
    eventsStore.add(...pendingEvents)
  }

  // 把设备标为离线，已离线的跳过,抓用于超时
  function markOffline(ids: readonly DeviceId[], at: number, reason: 'gateway' | 'timeout') {
    let changed = false
    const offlineEvents: NewEvent[] = []

    for (const id of ids) {
      const s = currentState[id]
      if (!s.online) continue
      currentState[id] = Object.freeze({ ...s, online: false })
      notify(currentState[id])
      // TODO events：记一条离线，时间用 at
      offlineEvents.push({
        kind: 'device',
        type: 'offline',
        targetId: id,
        at,
        reason,
      })
      changed = true
    }
    // 离线立即更新状态
    if (changed) scheduleFlush(true)
    if (offlineEvents.length > 0) eventsStore.add(...offlineEvents)
  }

  type StateListener = (state: Readonly<DeviceState>) => void
  const listeners = new Set<StateListener>()

  function notify(state: Readonly<DeviceState>) {
    for (const fn of listeners) {
      try {
        fn(state)
      } catch (err) {
        console.error('notify listener error', err)
      }
    }
  }

  /**
   * 订阅设备实时状态（不经过 250ms UI 节流）。
   * 订阅时会立刻把当前全部设备的快照推一遍，返回取消订阅函数。
   */
  function subscribeRaw(fn: StateListener): () => void {
    listeners.add(fn)
    for (const state of Object.values(currentState)) {
      fn(state)
    }
    return () => {
      listeners.delete(fn)
    }
  }
  // ---------- 派生 ----------

  // 离线、在线、告警分组。每次 devices.value 变化时重新计算
  const groups = computed(() => {
    const alarm: Readonly<DeviceState>[] = []
    const online: Readonly<DeviceState>[] = []
    const offline: Readonly<DeviceState>[] = []
    for (const d of DEVICE_LIST) {
      const s = devices.value[d.id]
      if (!s.online) offline.push(s)
      else if (s.level === 'alarm') alarm.push(s)
      else online.push(s)
    }
    return { alarm, online, offline }
  })

  return { devices, groups, applyData, markOffline, subscribeRaw }
})
