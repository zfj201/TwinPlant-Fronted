import type { DeviceId } from '@/services/mqtt/type'

// 由数值判出的告警级别。离线不算在这里（见 lampOf）：
// 离线期间保留离线前的级别，重新上线后滞回能接着判
export type AlarmLevel = 'normal' | 'warn' | 'alarm'

// 3D 状态灯的六种灯态，见 common.ts 的 LAMP_STATES
export type LampState = 'OFF' | 'GREEN' | 'AMBER' | 'RED' | 'RED_BLINK' | 'OFFLINE'

export interface MetricInfo {
  key: string
  label: string // 详情“实时值”的标题，如“水位”
  unit: string
  min?: number
  max?: number
  derived?: boolean // 不是上报字段，由前端计算（如倾角）
}

// 详情“阈值规则”的一行，如 { label: '告警', text: 'level ≥ 80 → 红灯 + 灯塔旋转' }
export interface RuleLine {
  label: string
  text: string
}

// 设备的静态信息，不随运行变化
export interface DeviceInfo {
  id: DeviceId
  type: string // 契约的 deviceType
  name: string // 显示名，如“潮汐柱 · 水位”
  metrics: readonly MetricInfo[]
  source: {
    sensor: string // 传感器 / 执行器
    node: string | null // 采集节点，没有固定节点时为 null
    rateHz: number | 'event' // 上报频率，'event' 表示状态变化时上报
  }
  rules: readonly RuleLine[] // 阈值规则文案，不含离线（所有设备共用 OFFLINE_RULE）
  alarmLamp: 'RED' | 'RED_BLINK' | null // 告警时的灯态，null 表示没有告警
  binding: { root: string; lamp: string } | null // 3D 绑定：DEV_ 根节点和 LAMP_ 灯，null 表示不在 3D 场景里
}

// 每个设备文件导出一个 DeviceRule，V 是这台设备的 value 类型
export interface DeviceRule<V> {
  info: DeviceInfo
  // value 的结构是否正确。buildRow 校验时调用，不通过的消息不会交给 devices store。
  // 只检查字段和类型，不检查取值范围
  isValue(value: unknown): value is V
  // 由最新值和上一次的级别算出新级别。要传上一次的级别是为了滞回
  evaluate(value: V, prev: AlarmLevel): AlarmLevel
  // 设备列表右侧的主读数
  summary(value: V): string
}
