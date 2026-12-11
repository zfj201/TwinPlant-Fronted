import {
  LAMP_STATES,
  lampOf,
  summaryOf,
  tiltDeg,
  type AlarmLevel,
  type DeviceInfo,
  type DeviceReading,
} from '@/domain/rules'
import type {
  ClimateValue,
  DeviceId,
  FanValue,
  HvValue,
  IncubatorValue,
  Quality,
  TankValue,
  TiltValue,
} from '@/services/mqtt/type'
import type { DeviceState } from '@/stores/devices'
import type { PlantEvent } from '@/stores/events'

export type VisualTone = 'normal' | 'warn' | 'alarm' | 'offline'

export interface DeviceStatusMeta {
  text: string
  tone: VisualTone
  dotColor: string
  blink: boolean
}

export interface MetricCardItem {
  key: string
  label: string
  valueText: string
  unit: string
  percent: number | null
  derived?: boolean
  alert?: boolean
  extras?: { label: string; value: string; danger?: boolean }[]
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

const QUALITY_META: Record<Quality, { text: string; color: string }> = {
  good: { text: 'good', color: 'success' },
  uncertain: { text: 'uncertain', color: 'warning' },
  bad: { text: 'bad', color: 'error' },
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

export function qualityMetaOf(quality: Quality | null): { text: string; color: string } | null {
  return quality ? QUALITY_META[quality] : null
}

// 上报频率格式化
export function formatRate(rateHz: number | 'event'): string {
  if (rateHz === 'event') return '事件触发'
  return `${rateHz} Hz`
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

function toPercent(value: number, min?: number, max?: number): number | null {
  if (min === undefined || max === undefined || max <= min) return null
  const ratio = ((value - min) / (max - min)) * 100
  return Math.round(Math.min(100, Math.max(0, ratio)))
}

// 把设备最新值整理成详情页“实时指标”卡片数据
export function metricItemsOf(state: Readonly<DeviceState>, info: DeviceInfo): MetricCardItem[] {
  const v = state.value
  if (v === null) {
    return info.metrics.map((m) => ({
      key: m.key,
      label: m.label,
      valueText: '—',
      unit: '',
      percent: null,
      derived: m.derived,
    }))
  }

  switch (state.id as DeviceId) {
    case 'tank-01': {
      const m = info.metrics[0]!
      const { level } = v as TankValue
      return [
        {
          key: m.key,
          label: m.label,
          valueText: level.toFixed(1),
          unit: m.unit,
          percent: toPercent(level, m.min, m.max),
        },
      ]
    }
    case 'fan-01': {
      const m = info.metrics[0]!
      const { rpm, targetRpm, stalled } = v as FanValue
      return [
        {
          key: m.key,
          label: m.label,
          valueText: String(rpm),
          unit: m.unit,
          percent: toPercent(rpm, m.min, m.max),
          alert: stalled,
          extras: [
            { label: '目标转速', value: `${targetRpm} rpm` },
            { label: '运行状态', value: stalled ? '堵转告警' : '运转正常', danger: stalled },
          ],
        },
      ]
    }
    case 'hv-01': {
      const m = info.metrics[0]!
      const { distance } = v as HvValue
      return [
        {
          key: m.key,
          label: m.label,
          valueText: distance.toFixed(2),
          unit: m.unit,
          percent: null,
        },
      ]
    }
    case 'incubator-01': {
      const m = info.metrics[0]!
      const { touched } = v as IncubatorValue
      return [
        {
          key: m.key,
          label: m.label,
          valueText: touched ? '已触摸' : '未触摸',
          unit: '',
          percent: null,
          alert: touched,
        },
      ]
    }
    case 'tilt-01': {
      const m = info.metrics[0]!
      const { roll, pitch } = v as TiltValue
      const deg = tiltDeg(roll, pitch)
      return [
        {
          key: m.key,
          label: m.label,
          valueText: deg.toFixed(1),
          unit: m.unit,
          percent: null,
          derived: m.derived,
          extras: [
            { label: 'Roll', value: `${roll.toFixed(1)}°` },
            { label: 'Pitch', value: `${pitch.toFixed(1)}°` },
          ],
        },
      ]
    }
    case 'climate-01': {
      const { temperature, humidity } = v as ClimateValue
      const tempMetric = info.metrics[0]!
      const humMetric = info.metrics[1]!
      return [
        {
          key: tempMetric.key,
          label: tempMetric.label,
          valueText: temperature.toFixed(1),
          unit: tempMetric.unit,
          percent: null,
        },
        {
          key: humMetric.key,
          label: humMetric.label,
          valueText: humidity.toFixed(1),
          unit: humMetric.unit,
          percent: toPercent(humidity, humMetric.min, humMetric.max),
        },
      ]
    }
  }
}

// 事件对象转标签与说明文案
export function formatEvent(ev: PlantEvent): EventView {
  if (ev.kind === 'device') {
    if (ev.type === 'online') {
      return { tag: '上线', tagColor: 'success', detail: '设备上线' }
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
