<script setup lang="ts">
import { computed } from 'vue'
import { formatEvaluation, whiteShareOf } from '@/lib/engine/evaluation'
import type { Evaluation } from '@/lib/engine/types'

const props = defineProps<{
  /** null while nothing has been calculated yet. */
  evaluation: Evaluation | null
}>()

const whiteShare = computed(() => (props.evaluation ? whiteShareOf(props.evaluation) : 0.5))
const label = computed(() => (props.evaluation ? formatEvaluation(props.evaluation) : ''))
const whiteIsAhead = computed(() => whiteShare.value >= 0.5)
</script>

<template>
  <div class="evaluation-bar">
    <div class="white-part" :style="{ height: `${whiteShare * 100}%` }" />
    <span class="label" :class="whiteIsAhead ? 'at-bottom' : 'at-top'">{{ label }}</span>
  </div>
</template>

<style scoped>
.evaluation-bar {
  position: relative;
  width: 28px;
  overflow: hidden;
  background: #403d39;
}

.white-part {
  position: absolute;
  bottom: 0;
  width: 100%;
  background: #f5f5f5;
  transition: height 0.4s ease;
}

.label {
  position: absolute;
  left: 0;
  width: 100%;
  font-size: 10px;
  font-weight: bold;
  text-align: center;
}

.label.at-bottom {
  bottom: 4px;
  color: #403d39;
}

.label.at-top {
  top: 4px;
  color: #f5f5f5;
}
</style>
