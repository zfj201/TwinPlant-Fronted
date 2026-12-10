import type { TiltValue } from '@/services/mqtt/type'
import { isNum, isObj, rising } from './common'
import type { DeviceRule } from './types'

// 倾角 °，由 roll / pitch 合成。≥15 告警，≤13 恢复；≥10 预警，≤8 恢复
// TODO：契约要求告警持续 300 ms 才生效（去抖），需要时间信息，纯函数做不了，留到 M3c
export const TILT_THRESHOLDS = {
  warn: 10,
  warnRecover: 8,
  alarm: 15,
  alarmRecover: 13,
  alarmDebounceMs: 300,
} as const
const T = TILT_THRESHOLDS

// 平台倾角 °：台面法线和竖直方向的夹角，cos(倾角) = cos(roll)·cos(pitch)。
// 契约里的 tiltDeg 定义为 acos(dot(deckUp, worldUp))，两者在芯片 Z 轴朝上时相同。
// 没有做零位校准（q0⁻¹ · q），零位只影响 3D 画面。
// 结果保留 1 位小数：和界面显示的精度一致，也避免浮点误差，
// 不取整时 acos(cos(15°)) 得到 14.9999…，正好 15° 会判不到告警
export function tiltDeg(roll: number, pitch: number): number {
  const rad = Math.PI / 180
  const c = Math.cos(roll * rad) * Math.cos(pitch * rad)
  const deg = Math.acos(Math.min(1, Math.max(-1, c))) / rad
  return Math.round(deg * 10) / 10
}

export const tiltRule: DeviceRule<TiltValue> = {
  info: {
    id: 'tilt-01',
    type: 'tilt_platform',
    name: '罗盘台 · IMU 倾斜平台',
    metrics: [{ key: 'tiltDeg', label: '倾角', unit: '°', derived: true }],
    source: { sensor: 'MPU6050', node: 'STM32F103 (I2C)', rateHz: 25 },
    rules: [
      { label: '告警', text: `倾角 ≥ ${T.alarm}° → 红灯闪烁` },
      { label: '告警恢复', text: `倾角 ≤ ${T.alarmRecover}°` },
      { label: '预警', text: `倾角 ≥ ${T.warn}° → 黄灯` },
      { label: '预警恢复', text: `倾角 ≤ ${T.warnRecover}°` },
    ],
    alarmLamp: 'RED_BLINK',
    binding: { root: 'DEV_Tilt', lamp: 'LAMP_Tilt' },
  },

  // q 是 [w, x, y, z] 四个数
  isValue: (v): v is TiltValue =>
    isObj(v) &&
    Array.isArray(v.q) &&
    v.q.length === 4 &&
    v.q.every(isNum) &&
    isNum(v.roll) &&
    isNum(v.pitch),

  evaluate: (v, prev) =>
    rising(tiltDeg(v.roll, v.pitch), prev, [
      { level: 'alarm', enter: T.alarm, recover: T.alarmRecover },
      { level: 'warn', enter: T.warn, recover: T.warnRecover },
    ]),

  summary: (v) => `${tiltDeg(v.roll, v.pitch).toFixed(1)}°`,
}
