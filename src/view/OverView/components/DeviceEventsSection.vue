<template>
  <section class="section">
    <div class="section-title">
      <span>状态事件</span>
      <span v-if="allEvents.length > 0" class="count mono">{{ allEvents.length }} 条</span>
    </div>

    <div v-if="allEvents.length === 0" class="empty">暂无状态变更记录</div>

    <template v-else>
      <ul class="event-list">
        <li v-for="item in visibleEvents" :key="item.id">
          <a-tag class="ev-tag" :color="item.view.tagColor" :bordered="false">
            {{ item.view.tag }}
          </a-tag>
          <span class="ev-detail">{{ item.view.detail }}</span>
          <span class="ev-time mono">{{ formatClock(item.at) }}</span>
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
@text: rgba(0, 0, 0, 0.88);
@muted: rgba(0, 0, 0, 0.45);
@mono: ui-monospace, 'Cascadia Mono', Consolas, SFMono-Regular, Menlo, monospace;

.section {
  padding: 12px 16px 16px;
}

.section-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 22px;
  margin-bottom: 8px;
  font-size: 12px;
  font-weight: 600;
  color: @muted;

  .count {
    font-weight: 400;
  }
}

.empty {
  font-size: 12px;
  color: @muted;
}

.event-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    gap: 8px;
    align-items: center;
    font-size: 12px;
  }

  .ev-tag {
    flex: none;
    margin: 0;
    font-size: 11px;
    line-height: 18px;
  }

  .ev-detail {
    overflow: hidden;
    color: @text;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .ev-time {
    flex: none;
    margin-left: auto;
    font-size: 11px;
    color: @muted;
  }
}

.toggle-btn {
  display: block;
  width: 100%;
  margin-top: 8px;
  padding: 4px 0;
  font-size: 12px;
  color: #1677ff;
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: 4px;

  &:hover {
    background: rgba(22, 119, 255, 0.06);
  }
}

.mono {
  font-family: @mono;
}
</style>
