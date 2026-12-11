import {
  LAMP_STATES,
  lampOf,
  summaryOf,
  type AlarmLevel,
  type DeviceReading,
} from '@/domain/rules'
import type { DeviceState } from '@/stores/devices'
import type { PlantEvent } from '@/stores/events'

export type VisualTone = 'normal' | 'warn' | 'alarm' | 'offline'

export interface DeviceStatusMeta {
  text: string
  tone: VisualTone
  dotColor: string
  blink: boolean
}

export interface EventView {
  tag: string
  tagColor: string
  detail: string
}

const LEVEL_TEXT: Record<AlarmLevel, string> = {
  normal: '正常',
  warn: '预警',
  alarm: '告警',
}

// 把 "潮汐柱 · 水位" 拆成主名和副名，方便列表分行排版
export function splitDeviceName(name: string): { title: string; subtitle: string } {
  const idx = name.indexOf(' · ')
  if (idx === -1) return { title: name, subtitle: '' }
  return { title: name.slice(0, idx), subtitle: name.slice(idx + 3) }
}

// 根据在线状态和告警级别算出灯色、是否闪烁与文案
export function statusMetaOf(state: Readonly<DeviceState>): DeviceStatusMeta {
  const lamp = lampOf(state.id, state.level, state.online)
  const dotColor = LAMP_STATES[lamp].color
  const blink = lamp === 'RED_BLINK'

  if (!state.online) {
    return { text: '离线', tone: 'offline', dotColor, blink: false }
  }
  return {
    text: LEVEL_TEXT[state.level],
    tone: state.level,
    dotColor,
    blink,
  }
}

// 设备主读数（离线保留最后一次数值，未收到过显示 "—"）
export function summaryTextOf(state: Readonly<DeviceState>): string {
  if (state.value === null) return '—'
  return summaryOf({ deviceId: state.id, value: state.value } as DeviceReading)
}

// 网关运行时长（秒）转紧凑文本
export function formatUptime(uptimeS: number): string {
  const s = Math.max(0, Math.floor(uptimeS))
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (d > 0) return `${d}d ${h}h`
  if (h > 0) return `${h}h ${m}m`
  if (m > 0) return `${m}m ${sec}s`
  return `${sec}s`
}

// 事件对象转标签与说明文案
export function formatEvent(ev: PlantEvent): EventView {
  if (ev.kind === 'device') {
    if (ev.type === 'online') {
      return { tag: '上线', tagColor: 'success', detail: '设备恢复上报' }
    }
    if (ev.type === 'offline') {
      return {
        tag: '离线',
        tagColor: 'default',
        detail: ev.reason === 'gateway' ? '所属网关离线' : '数据上报超时',
      }
    }
    const tagColor =
      ev.to === 'alarm' ? 'error' : ev.to === 'warn' ? 'warning' : 'success'
    const tag = ev.to === 'normal' ? '恢复' : LEVEL_TEXT[ev.to]
    return {
      tag,
      tagColor,
      detail: `${LEVEL_TEXT[ev.from]} → ${LEVEL_TEXT[ev.to]}`,
    }
  }

  if (ev.type === 'online') {
    return { tag: '上线', tagColor: 'success', detail: '网关在线' }
  }
  return {
    tag: '离线',
    tagColor: 'default',
    detail: ev.reason === 'status' ? '遗嘱/主动离线' : '心跳超时',
  }
}
