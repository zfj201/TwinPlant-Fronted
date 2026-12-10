import type { HvValue } from '@/services/mqtt/type'
import { isNum, isObj } from './common'
import type { DeviceRule } from './types'

// 距离 m，越近越危险，没有滞回。≤1.2 告警，≤2.5 预警
export const HV_THRESHOLDS = { warn: 2.5, alarm: 1.2 } as const
const T = HV_THRESHOLDS

export const hvRule: DeviceRule<HvValue> = {
  info: {
    id: 'hv-01',
    type: 'no_approach',
    name: '高压笼 · 禁止靠近',
    metrics: [{ key: 'distance', label: '距离', unit: 'm' }],
    source: { sensor: 'HC-SR04 / VL53L0X，或场景内 AGV、相机距离', node: null, rateHz: 10 },
    rules: [
      { label: '告警', text: `distance ≤ ${T.alarm} m → 红灯闪烁 + 护盾 + 电弧` },
      { label: '预警', text: `distance ≤ ${T.warn} m → 黄灯 + 警戒环 + 栅条` },
    ],
    alarmLamp: 'RED_BLINK',
    binding: { root: 'DEV_HVCage', lamp: 'LAMP_HVCage' },
  },

  isValue: (v): v is HvValue => isObj(v) && isNum(v.distance),

  evaluate: (v) => {
    if (v.distance <= T.alarm) return 'alarm'
    if (v.distance <= T.warn) return 'warn'
    return 'normal'
  },

  summary: (v) => `${v.distance.toFixed(1)}m`,
}
