<template>
  <div class="overview">
    <DeviceList />
    <div class="center">
      <div class="scene">
        <ThreeStage />
      </div>
    </div>
    <DeviceDetail />
  </div>
</template>

<script setup lang="ts">
import DeviceDetail from './components/DeviceDetail.vue'
import DeviceList from './components/DeviceList.vue'
import ThreeStage from './components/ThreeStage.vue'
</script>

<style scoped lang="less">
.overview {
  --tp-border: #f0f0f0;
  --tp-text: #1f2937;
  --tp-text-body: #434343;
  --tp-muted: #8c8c8c;
  --tp-mono: ui-monospace, 'Cascadia Mono', Consolas, SFMono-Regular, Menlo, monospace;

  display: flex;
  height: 100%;
  overflow: hidden;
  background: #fff;

  .center {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    padding: 14px 16px;
    background: #fff;

    .scene {
      position: relative;
      flex: 1;
      min-height: 0;
      overflow: hidden;
      background: #0e1116;
      border-radius: 10px;
    }
  }

  // 细滚动条
  :deep(*::-webkit-scrollbar) {
    width: 4px;
    height: 4px;
  }

  :deep(*::-webkit-scrollbar-track) {
    background: transparent;
  }

  :deep(*::-webkit-scrollbar-thumb) {
    background: rgba(0, 0, 0, 0.14);
    border-radius: 4px;
  }

  :deep(*::-webkit-scrollbar-thumb:hover) {
    background: rgba(0, 0, 0, 0.26);
  }
}
</style>
