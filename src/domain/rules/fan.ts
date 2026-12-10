import { FAN_RPM, type FanValue } from '@/services/mqtt/type'
import { isBool, isNum, isObj } from './common'
import type { DeviceRule } from './types'

// 契约写的是 "stalled || offline → RED"，和全局 offline 的灰灯冲突。
// 这里只管堵转，离线按全局规则走灰灯（见 lampOf）
export const fanRule: DeviceRule<FanValue> = {
  info: {
    id: 'fan-01',
    type: 'fan',
    name: '呼吸墙 · 排风扇',
    metrics: [{ key: 'rpm', label: '转速', unit: 'rpm', min: FAN_RPM.min, max: FAN_RPM.max }],
    source: { sensor: 'PWM 风扇（继电器 / MOSFET）', node: 'STM32F407', rateHz: 5 },
    rules: [{ label: '告警', text: '堵转 → 红灯' }],
    alarmLamp: 'RED',
    binding: { root: 'DEV_Fan', lamp: 'LAMP_Fan' },
  },

  isValue: (v): v is FanValue =>
    isObj(v) && isNum(v.rpm) && isNum(v.targetRpm) && isBool(v.stalled),

  evaluate: (v) => (v.stalled ? 'alarm' : 'normal'),

  summary: (v) => `${v.rpm}rpm`,
}
