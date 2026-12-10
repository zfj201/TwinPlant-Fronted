import type { ClimateValue } from '@/services/mqtt/type'
import { isNum, isObj } from './common'
import type { DeviceRule } from './types'

// 契约里没有这台设备：温湿度没有 3D 模型，也没有告警，只在页面上展示
export const climateRule: DeviceRule<ClimateValue> = {
  info: {
    id: 'climate-01',
    type: 'climate',
    name: '环境 · 温湿度',
    metrics: [
      { key: 'temperature', label: '温度', unit: '℃' },
      { key: 'humidity', label: '湿度', unit: '%RH', min: 0, max: 100 },
    ],
    source: { sensor: 'DHT11', node: 'STM32F103', rateHz: 0.5 },
    rules: [],
    alarmLamp: null,
    binding: null,
  },

  isValue: (v): v is ClimateValue => isObj(v) && isNum(v.temperature) && isNum(v.humidity),

  evaluate: () => 'normal',

  summary: (v) => `${v.temperature.toFixed(1)}℃ · ${v.humidity.toFixed(0)}%`,
}
