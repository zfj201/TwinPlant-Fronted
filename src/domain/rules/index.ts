import type { DeviceDataMsg, DeviceId } from '@/services/mqtt/type'
import type { AlarmLevel, DeviceInfo, DeviceRule, LampState } from './types'
import { tankRule } from './tank'
import { fanRule } from './fan'
import { hvRule } from './hv'
import { incubatorRule } from './incubator'
import { tiltRule } from './tilt'
import { climateRule } from './climate'

// 设备的告警规则和静态信息，每台设备一个文件。
// 数字和文案对照 assets/model/scene-contract.json 手写，不在运行时读契约；契约改了这里要同步改。
// 设备列表、设备详情和 3D 场景都从这里取，告警只在这里判定。

export type * from './types'
export { LAMP_STATES, OFFLINE_TIMEOUT_MS, OFFLINE_RULE } from './common'
export { tiltDeg } from './tilt'

// 某台设备的 value 类型，如 ValueOf<'tank-01'> 是 TankValue
type ValueOf<K extends DeviceId> = Extract<DeviceDataMsg, { deviceId: K }>['value']

// 一条设备数据里判定要用的部分，DeviceDataMsg 可以直接传进来
export type DeviceReading = {
  [K in DeviceId]: { deviceId: K; value: ValueOf<K> }
}[DeviceId]

// type.ts 里新增设备 ID 而这里没补时，类型检查会报错
export const DEVICE_RULES: { readonly [K in DeviceId]: DeviceRule<ValueOf<K>> } = {
  'tank-01': tankRule,
  'fan-01': fanRule,
  'hv-01': hvRule,
  'incubator-01': incubatorRule,
  'tilt-01': tiltRule,
  'climate-01': climateRule,
}

// 设备列表的默认顺序
export const DEVICE_LIST: readonly DeviceInfo[] = Object.values(DEVICE_RULES).map((r) => r.info)

export function deviceInfo(id: DeviceId): DeviceInfo {
  return DEVICE_RULES[id].info
}

// TS 没法把 reading.deviceId 和取出的规则对应起来，这里统一成能接收任意设备 value 的签名。
// 取出的规则一定和 reading 是同一台设备，所以是安全的
function ruleOf(reading: DeviceReading): DeviceRule<DeviceReading['value']> {
  return DEVICE_RULES[reading.deviceId]
}

// value 的结构是否符合这台设备的定义，buildRow 校验 data 消息时调用
export function isDeviceValue(id: DeviceId, value: unknown): boolean {
  return DEVICE_RULES[id].isValue(value)
}

export function evaluate(reading: DeviceReading, prev: AlarmLevel): AlarmLevel {
  return ruleOf(reading).evaluate(reading.value, prev)
}

export function summaryOf(reading: DeviceReading): string {
  return ruleOf(reading).summary(reading.value)
}

// 状态灯。离线优先，所有设备一样是灰灯
export function lampOf(id: DeviceId, level: AlarmLevel, online: boolean): LampState {
  if (!online) return 'OFFLINE'
  if (level === 'alarm') return DEVICE_RULES[id].info.alarmLamp ?? 'RED'
  if (level === 'warn') return 'AMBER'
  return 'GREEN'
}
