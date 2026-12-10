<template>
  <header class="bar">
    <div class="bar__pill">
      <router-link class="word" to="/image">
        <UiIcon name="convert" :size="16" />
        文件转换
      </router-link>
      <span class="bar__sep" aria-hidden="true" />
      <a class="hub" href="/">
        <UiIcon name="home" :size="14" />
        蛋蛋中心
      </a>
    </div>
  </header>
</template>

<script setup lang="ts">
import UiIcon from './UiIcon.vue'
</script>
