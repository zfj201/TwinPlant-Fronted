<template>
  <button
    type="button"
    class="device-item"
    :class="[meta.tone, { selected }]"
    @click="emit('select', state.id)"
  >
    <div class="row-top">
      <span
        class="lamp-dot"
        :class="{ blink: meta.blink, offline: !state.online }"
        :style="{ backgroundColor: meta.dotColor }"
      />
      <span class="name">{{ nameParts.title }}</span>
      <span class="reading mono" :class="meta.tone">{{ reading }}</span>
    </div>

    <div class="row-bottom">
      <span class="subtitle">{{ nameParts.subtitle || state.id }}</span>
      <span class="meta-right">
        <span v-if="!state.online" class="offline-text">离线</span>
        <span v-else-if="state.level === 'alarm'" class="level-tag alarm">告警</span>
        <span v-else-if="state.level === 'warn'" class="level-tag warn">预警</span>
        <span v-else class="device-id mono">{{ state.id }}</span>
      </span>
    </div>
  </button>
</template>

<script setup lang="ts">
import { deviceInfo } from '@/domain/rules'
import type { DeviceId } from '@/services/mqtt/type'
import type { DeviceState } from '@/stores/devices'
import { splitDeviceName, statusMetaOf, summaryTextOf } from '../deviceView'

const props = defineProps<{
  state: Readonly<DeviceState>
  selected: boolean
}>()

const emit = defineEmits<{
  select: [id: DeviceId]
}>()

const info = computed(() => deviceInfo(props.state.id))
const nameParts = computed(() => splitDeviceName(info.value.name))
const meta = computed(() => statusMetaOf(props.state))
const reading = computed(() => summaryTextOf(props.state))
</script>

<style scoped lang="less">
@text: rgba(0, 0, 0, 0.88);
@muted: rgba(0, 0, 0, 0.45);
@mono: ui-monospace, 'Cascadia Mono', Consolas, SFMono-Regular, Menlo, monospace;

.device-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  padding: 8px 10px;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 6px;
  transition: background 0.15s, border-color 0.15s;

  &:hover {
    background: rgba(0, 0, 0, 0.03);
  }

  &.selected {
    background: #e6f4ff;
    border-color: #91caff;
  }

  &.alarm:not(.selected) {
    background: #fff2f0;
    border-color: #ffccc7;

    &:hover {
      background: #ffebe8;
    }
  }

  &.offline {
    .name,
    .reading {
      color: @muted;
    }
  }

  .row-top {
    display: flex;
    gap: 6px;
    align-items: center;
    min-width: 0;
  }

  .lamp-dot {
    flex: none;
    width: 8px;
    height: 8px;
    border-radius: 50%;

    &.blink {
      animation: lamp-blink 0.5s steps(2, start) infinite;
    }

    &.offline {
      opacity: 0.7;
    }
  }

  .name {
    overflow: hidden;
    font-size: 13px;
    font-weight: 500;
    color: @text;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .reading {
    flex: none;
    margin-left: auto;
    font-size: 12px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    color: @text;

    &.alarm {
      color: #cf1322;
    }

    &.warn {
      color: #d48806;
    }
  }

  .row-bottom {
    display: flex;
    gap: 6px;
    align-items: center;
    padding-left: 14px;
    font-size: 11px;
    color: @muted;
  }

  .subtitle {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .meta-right {
    flex: none;
    margin-left: auto;
  }

  .offline-text {
    color: @muted;
  }

  .device-id {
    font-size: 11px;
    color: rgba(0, 0, 0, 0.35);
  }

  .level-tag {
    font-size: 11px;
    font-weight: 500;

    &.alarm {
      color: #cf1322;
    }

    &.warn {
      color: #d48806;
    }
  }

  .mono {
    font-family: @mono;
  }
}

@keyframes lamp-blink {
  50% {
    opacity: 0.2;
  }
}
</style>
