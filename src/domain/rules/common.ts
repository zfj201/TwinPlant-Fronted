import type { AlarmLevel, LampState, RuleLine } from './types'

// 所有设备共用的部分。数字取自 scene-contract.json（contractVersion 0.1.0）

// 警示灯各种状态和颜色
export const LAMP_STATES: Readonly<
  Record<LampState, { color: string; intensity: number; blinkHz?: number }>
> = {
  OFF: { color: '#000000', intensity: 0 },
  GREEN: { color: '#22D36B', intensity: 3 },
  AMBER: { color: '#FFB020', intensity: 3 },
  RED: { color: '#FF2D2D', intensity: 4 },
  RED_BLINK: { color: '#FF2D2D', intensity: 5, blinkHz: 2 },
  OFFLINE: { color: '#5A616B', intensity: 0.5 },
}

// 契约 offline：超过这个时间没收到数据判离线，保留最后一次的值
export const OFFLINE_TIMEOUT_MS = 6000

export const OFFLINE_RULE: RuleLine = {
  label: '离线',
  text: `心跳 > ${OFFLINE_TIMEOUT_MS / 1000} s，保留最后值`,
}

// isValue 用的类型检查。数字要求是有限值，NaN、Infinity 不算
export const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
export const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
export const isBool = (v: unknown): v is boolean => typeof v === 'boolean'

const LEVEL_RANK: Record<AlarmLevel, number> = { normal: 0, warn: 1, alarm: 2 }

// 越高越危险的一级阈值
export interface RisingStep {
  level: Exclude<AlarmLevel, 'normal'>
  enter: number // 还没到这一级时，x ≥ enter 才进入
  recover?: number // 已在这一级或更高时，x > recover 就保持；不写时按 enter 判
}

// 带滞回的分级判定，steps 从最严重到最轻排列
export function rising(x: number, prev: AlarmLevel, steps: readonly RisingStep[]): AlarmLevel {
  for (const s of steps) {
    const holding = LEVEL_RANK[prev] >= LEVEL_RANK[s.level]
    const hit = holding && s.recover !== undefined ? x > s.recover : x >= s.enter
    if (hit) return s.level
  }
  return 'normal'
}
