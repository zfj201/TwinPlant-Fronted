<template>
  <aside class="device-detail">
    <div class="head">
      <span class="title">设备详情</span>
      <button
        v-if="selected"
        type="button"
        class="close-btn"
        aria-label="取消选中"
        @click="selectStore.setSelectedID(null)"
      >
        <CloseOutlined />
      </button>
    </div>

    <div v-if="!selected" class="empty-wrap">
      <a-empty description="点击左侧设备或 3D 模型查看详情" />
    </div>

    <template v-else>
      <div class="detail-scroll">
        <section class="summary">
          <div class="summary-top">
            <span class="name">{{ selected.info.name }}</span>
            <span class="status-pill" :class="selected.meta.tone">
              <span
                class="lamp-dot"
                :class="{ blink: selected.meta.blink }"
                :style="{ backgroundColor: selected.meta.dotColor }"
              />
              {{ selected.meta.text }}
            </span>
          </div>

          <div class="summary-tags">
            <a-tag class="mono" :bordered="false">{{ selected.state.id }}</a-tag>
            <a-tag v-if="selected.quality" :color="selected.quality.color" :bordered="false">
              {{ selected.quality.text }}
            </a-tag>
            <a-tag v-if="selected.state.src" color="blue" :bordered="false">
              {{ selected.state.src }}
            </a-tag>
          </div>

          <div class="update-time mono">{{ selected.timeHint }}</div>
        </section>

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
import { CloseOutlined } from '@ant-design/icons-vue'
import { deviceInfo } from '@/domain/rules'
import { isDeviceId } from '@/services/mqtt/type'
import { useDevicesStore } from '@/stores/devices'
import { useSelectIDStore } from '@/stores/selectID'
import { formatClock } from '@/utils/format'
import { qualityMetaOf, statusMetaOf } from '../deviceView'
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
  const quality = qualityMetaOf(state.quality)

  let timeHint = '暂未收到上报数据'
  if (state.lastSeen !== null) {
    timeHint = state.online
      ? `最后更新 ${formatClock(state.lastSeen)}`
      : `离线 · 最后数据 ${formatClock(state.lastSeen)}`
  }

  return { state, info, meta, quality, timeHint }
})
</script>

<style scoped lang="less">
@border: rgba(5, 5, 5, 0.06);
@text: rgba(0, 0, 0, 0.88);
@muted: rgba(0, 0, 0, 0.45);
@mono: ui-monospace, 'Cascadia Mono', Consolas, SFMono-Regular, Menlo, monospace;

.device-detail {
  display: flex;
  flex: none;
  flex-direction: column;
  width: 312px;
  height: 100%;
  overflow: hidden;
  font-size: 13px;
  color: @text;
  background: #fff;
  border-left: 1px solid @border;

  .head {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    box-sizing: border-box;
    height: 48px;
    padding: 0 16px;
    border-bottom: 1px solid @border;

    .title {
      font-size: 15px;
      font-weight: 600;
    }

    .close-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      font-size: 12px;
      color: @muted;
      cursor: pointer;
      background: transparent;
      border: none;
      border-radius: 4px;

      &:hover {
        color: @text;
        background: rgba(0, 0, 0, 0.05);
      }
    }
  }

  .empty-wrap {
    flex: 1;
    padding-top: 64px;
  }

  .detail-scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }

  .summary {
    padding: 14px 16px 12px;
    background: #fafafa;
    border-bottom: 1px solid @border;

    .summary-top {
      display: flex;
      gap: 8px;
      align-items: center;
    }

    .name {
      overflow: hidden;
      font-size: 15px;
      font-weight: 600;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .status-pill {
      display: inline-flex;
      flex: none;
      gap: 5px;
      align-items: center;
      margin-left: auto;
      font-size: 12px;
      font-weight: 500;

      &.normal {
        color: #389e0d;
      }

      &.warn {
        color: #d48806;
      }

      &.alarm {
        color: #cf1322;
      }

      &.offline {
        color: @muted;
      }
    }

    .lamp-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;

      &.blink {
        animation: lamp-blink 0.5s steps(2, start) infinite;
      }
    }

    .summary-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
      margin-top: 8px;

      :deep(.ant-tag) {
        margin: 0;
        font-size: 11px;
        line-height: 18px;
      }
    }

    .update-time {
      margin-top: 8px;
      font-size: 11px;
      color: @muted;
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
