import type { TankValue } from '@/services/mqtt/type'
import { isNum, isObj, rising } from './common'
import type { DeviceRule } from './types'

// 水位 %，越高越危险。≥80 告警，降到 ≤75 才恢复；≥70 预警
export const TANK_THRESHOLDS = { warn: 70, alarm: 80, alarmRecover: 75 } as const
const T = TANK_THRESHOLDS

export const tankRule: DeviceRule<TankValue> = {
  info: {
    id: 'tank-01',
    type: 'water_level',
    name: '潮汐柱 · 水位',
    metrics: [{ key: 'level', label: '水位', unit: '%', min: 0, max: 100 }],
    source: { sensor: 'HC-SR04 / 浮球开关', node: 'STM32F103', rateHz: 0.5 },
    rules: [
      { label: '告警', text: `level ≥ ${T.alarm} → 红灯 + 灯塔旋转` },
      { label: '恢复', text: `level ≤ ${T.alarmRecover}` },
      { label: '预警', text: `level ≥ ${T.warn} → 黄灯` },
    ],
    alarmLamp: 'RED',
    binding: { root: 'DEV_Tank', lamp: 'LAMP_Tank' },
  },

  isValue: (v): v is TankValue => isObj(v) && isNum(v.level),

  evaluate: (v, prev) =>
    rising(v.level, prev, [
      { level: 'alarm', enter: T.alarm, recover: T.alarmRecover },
      { level: 'warn', enter: T.warn },
    ]),

  summary: (v) => `${v.level.toFixed(1)}%`,
}
