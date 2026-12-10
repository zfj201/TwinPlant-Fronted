import type { IncubatorValue } from '@/services/mqtt/type'
import { isBool, isObj } from './common'
import type { DeviceRule } from './types'

// 复位（收到 reset 或触摸 10 s 后）由固件把 touched 置回 false，前端跟着值走即可
export const incubatorRule: DeviceRule<IncubatorValue> = {
  info: {
    id: 'incubator-01',
    type: 'no_touch',
    name: '培养舱 · 禁止触摸',
    metrics: [{ key: 'touched', label: '触摸', unit: '' }],
    source: { sensor: 'TTP223 触摸模块，或前端点击', node: 'STM32F103', rateHz: 'event' },
    rules: [
      { label: '告警', text: '被触摸 → 红灯 + 手印，陀螺停转' },
      { label: '恢复', text: '复位，或触摸 10 s 后' },
    ],
    alarmLamp: 'RED',
    binding: { root: 'DEV_Incubator', lamp: 'LAMP_Incubator' },
  },

  isValue: (v): v is IncubatorValue => isObj(v) && isBool(v.touched),

  evaluate: (v) => (v.touched ? 'alarm' : 'normal'),

  summary: (v) => (v.touched ? '已触摸' : '未触摸'),
}
