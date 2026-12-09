<template>
  <div class="packet-toolbar">
    <div class="inner">
      <a-input-search
        v-model:value="keyword"
        class="search"
        allow-clear
        placeholder="筛选设备 / 类型 / 链路段 / payload"
      />
      <a-radio-group v-model:value="dir" button-style="solid">
        <a-radio-button value="all">全部</a-radio-button>
        <a-radio-button value="up">上行</a-radio-button>
        <a-radio-button value="down">下行</a-radio-button>
      </a-radio-group>
      <a-checkbox v-model:checked="onlyError">仅错误</a-checkbox>
      <span class="grow"></span>
      <a-button :type="paused ? 'primary' : 'default'" @click="paused = !paused">
        {{ paused ? '继续' : '暂停' }}
      </a-button>
      <a-button @click="emit('export')">导出</a-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { DirFilter } from '../types'

// 筛选和暂停状态由调试页持有，这里只负责输入
const keyword = defineModel<string>('keyword', { required: true })
const dir = defineModel<DirFilter>('dir', { required: true })
const onlyError = defineModel<boolean>('onlyError', { required: true })
const paused = defineModel<boolean>('paused', { required: true })

// 要导出的数据在调试页，这里只通知
const emit = defineEmits<{ export: [] }>()
</script>

<style scoped lang="less">
.packet-toolbar {
  flex: none;
  overflow-x: auto;
  overflow-y: hidden;
  border-bottom: 1px solid rgba(5, 5, 5, 0.06);

  .inner {
    display: flex;
    align-items: center;
    gap: 12px;
    box-sizing: border-box;
    min-width: 800px;
    height: 56px;
    padding: 0 16px;
  }

  .search {
    flex: none;
    width: 280px;
  }

  .grow {
    flex: 1;
  }
}
</style>
