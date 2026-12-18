<template>
  <div class="activity-bar" id="activity-bar">
    <div class="activity-bar-buttons">
      <div
        v-for="item in items"
        :key="item.view"
        class="activity-btn"
        :class="{ active: activeView === item.view }"
        :title="item.label"
        @click="$emit('view-change', item.view)"
      >
        <span class="activity-icon">{{ item.icon }}</span>
        <span class="activity-label">{{ item.label }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  activeView: { type: String, default: 'outline' }
})

defineEmits(['view-change'])

const items = [
  { view: 'outline', label: '大纲', icon: '📂' },
  { view: 'stats',   label: '统计', icon: '📊' },
  { view: 'settings',label: '设置', icon: '⚙️' }
]
</script>

<style scoped>
/* 活动栏按钮列的排列方向统一由 css/style.css 控制（便于窄窗口切成横排） */
.activity-bar-buttons {
  display: flex;
}
</style>
