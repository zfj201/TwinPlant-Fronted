<template>
  <aside class="device-detail">
    <div v-if="!selected" class="empty-wrap">
      <a-empty description="选择左侧设备查看详情" />
    </div>

    <template v-else>
      <header class="detail-head">
        <div class="head-top">
          <span class="name">{{ selected.info.name }}</span>
          <span class="status-tag" :class="selected.meta.tone">{{ selected.meta.text }}</span>
        </div>
        <div class="head-sub mono">{{ selected.subtitleLine }}</div>
      </header>

      <div class="detail-scroll">
        <DeviceMetricsSection
          :state="selected.state"
          :info="selected.info"
          :tone="selected.meta.tone"
        />
        <DeviceMetaSection :state="selected.state" :info="selected.info" />
        <DeviceEventsSection :device-id="selected.state.id" />
      </div>
    </template>
  </aside>
</template>

<script setup lang="ts">
import { deviceInfo } from '@/domain/rules'
import { isDeviceId } from '@/services/mqtt/type'
import { useDevicesStore } from '@/stores/devices'
import { useSelectIDStore } from '@/stores/selectID'
import { statusMetaOf } from '../deviceView'
import DeviceEventsSection from './DeviceEventsSection.vue'
import DeviceMetaSection from './DeviceMetaSection.vue'
import DeviceMetricsSection from './DeviceMetricsSection.vue'

const devicesStore = useDevicesStore()
const selectStore = useSelectIDStore()

const selected = computed(() => {
  const id = selectStore.selectedID
  if (!isDeviceId(id)) return null

  const state = devicesStore.devices[id]
  const info = deviceInfo(id)
  const meta = statusMetaOf(state)
  const subtitleLine = [state.id, info.type, info.source.node].filter(Boolean).join(' · ')

  return { state, info, meta, subtitleLine }
})
</script>

<style scoped lang="less">
.device-detail {
  display: flex;
  flex: none;
  flex-direction: column;
  width: 300px;
  height: 100%;
  overflow: hidden;
  font-size: 13px;
  color: var(--tp-text);
  background: #fff;
  border-left: 1px solid var(--tp-border);

  .empty-wrap {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    padding: 24px;
  }

  .detail-head {
    flex: none;
    padding: 16px 20px 14px;
    border-bottom: 1px solid var(--tp-border);

    .head-top {
      display: flex;
      gap: 10px;
      align-items: center;
      justify-content: space-between;
    }

    .name {
      overflow: hidden;
      font-size: 16px;
      font-weight: 600;
      color: #111827;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .status-tag {
      flex: none;
      padding: 1px 8px;
      font-size: 12px;
      line-height: 20px;
      border: 1px solid transparent;
      border-radius: 4px;

      &.normal {
        color: #389e0d;
        background: #f6ffed;
        border-color: #b7eb8f;
      }

      &.warn {
        color: #d48806;
        background: #fffbe6;
        border-color: #ffe58f;
      }

      &.alarm {
        color: #cf1322;
        background: #fff2f0;
        border-color: #ffccc7;
      }

      &.offline {
        color: #8c8c8c;
        background: #fafafa;
        border-color: #d9d9d9;
      }
    }

    .head-sub {
      margin-top: 6px;
      overflow: hidden;
      font-size: 12px;
      color: var(--tp-muted);
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  .detail-scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }

  .mono {
    font-family: var(--tp-mono);
  }
}
</style>
