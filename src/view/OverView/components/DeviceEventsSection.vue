<template>
  <section class="section">
    <div class="section-title">事件</div>

    <div v-if="allEvents.length === 0" class="empty">暂无状态变更记录</div>

    <template v-else>
      <ul class="timeline">
        <li v-for="item in visibleEvents" :key="item.id">
          <span class="tl-ring" :class="item.view.tagColor" />
          <span class="ev-time mono">{{ formatClock(item.at) }}</span>
          <span class="ev-detail">{{ item.view.detail }}</span>
        </li>
      </ul>

      <button
        v-if="allEvents.length > DEFAULT_LIMIT"
        type="button"
        class="toggle-btn"
        @click="expanded = !expanded"
      >
        {{ expanded ? '收起' : `查看全部 ${allEvents.length} 条` }}
      </button>
    </template>
  </section>
</template>

<script setup lang="ts">
import type { DeviceId } from '@/services/mqtt/type'
import { useEventsStore } from '@/stores/events'
import { formatClock } from '@/utils/format'
import { formatEvent } from '../deviceView'

const DEFAULT_LIMIT = 12

const props = defineProps<{
  deviceId: DeviceId
}>()

const eventsStore = useEventsStore()
const expanded = ref(false)

watch(
  () => props.deviceId,
  () => {
    expanded.value = false
  },
)

const allEvents = computed(() => eventsStore.getEventsById(props.deviceId))

const visibleEvents = computed(() => {
  const list = expanded.value ? allEvents.value : allEvents.value.slice(0, DEFAULT_LIMIT)
  return list.map((ev) => ({
    id: ev.id,
    at: ev.at,
    view: formatEvent(ev),
  }))
})
</script>

<style scoped lang="less">
.section {
  padding: 14px 20px 24px;
}

.section-title {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 12px;
  font-size: 13px;
  font-weight: 500;
  color: #262626;

  &::before {
    flex: none;
    width: 3px;
    height: 13px;
    content: '';
    background: #1677ff;
    border-radius: 2px;
  }

  &::after {
    flex: 1;
    height: 1px;
    content: '';
    background: #f0f0f0;
  }
}

.empty {
  font-size: 12.5px;
  color: var(--tp-muted);
}

.timeline {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;

  &::before {
    position: absolute;
    top: 10px;
    bottom: 10px;
    left: 3.5px;
    width: 1px;
    content: '';
    background: #f0f0f0;
  }

  li {
    position: relative;
    display: flex;
    gap: 8px;
    align-items: center;
    font-size: 12.5px;
    line-height: 1.4;
  }

  .tl-ring {
    z-index: 1;
    flex: none;
    width: 8px;
    height: 8px;
    background: #fff;
    border: 2px solid #bfbfbf;
    border-radius: 50%;

    &.success {
      border-color: #52c41a;
    }

    &.warning {
      border-color: #faad14;
    }

    &.error {
      border-color: #ff4d4f;
    }
  }

  .ev-time {
    flex: none;
    font-size: 12px;
    color: var(--tp-muted);
  }

  .ev-detail {
    overflow: hidden;
    color: var(--tp-text-body);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.toggle-btn {
  display: block;
  width: 100%;
  margin-top: 12px;
  padding: 4px 0;
  font-size: 12px;
  color: #1677ff;
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: 4px;

  &:hover {
    background: #f0f7ff;
  }
}

.mono {
  font-family: var(--tp-mono);
}
</style>
