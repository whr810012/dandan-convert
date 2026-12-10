<script setup lang="ts">
defineProps<{
  name:
    | 'image'
    | 'video'
    | 'audio'
    | 'pdf'
    | 'upload'
    | 'convert'
    | 'download'
    | 'retry'
    | 'trash'
    | 'plus'
    | 'mute'
    | 'size'
    | 'format'
    | 'check'
    | 'alert'
    | 'home'
    | 'file'
  size?: number
}>()
</script>

<template>
  <svg
    class="ui-icon"
    :width="size ?? 18"
    :height="size ?? 18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <template v-if="name === 'image'">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="8.5" cy="10" r="1.5" />
      <path d="m21 15-4.5-4.5L7 20" />
    </template>
    <template v-else-if="name === 'video'">
      <rect x="3" y="6" width="13" height="12" rx="2" />
      <path d="m16 10 5-3v10l-5-3z" />
    </template>
    <template v-else-if="name === 'audio'">
      <path d="M9 18V6l10-2v12" />
      <circle cx="7" cy="18" r="2.5" />
      <circle cx="17" cy="16" r="2.5" />
    </template>
    <template v-else-if="name === 'pdf'">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
      <path d="M8 13h8M8 17h5" />
    </template>
    <template v-else-if="name === 'upload'">
      <path d="M12 16V5" />
      <path d="m8 9 4-4 4 4" />
      <path d="M4 19h16" />
    </template>
    <template v-else-if="name === 'convert'">
      <path d="M7 7h9l-2.5-2.5" />
      <path d="M17 17H8l2.5 2.5" />
      <path d="M16 7v4H8v6" />
    </template>
    <template v-else-if="name === 'download'">
      <path d="M12 4v11" />
      <path d="m8 11 4 4 4-4" />
      <path d="M4 19h16" />
    </template>
    <template v-else-if="name === 'retry'">
      <path d="M21 12a9 9 0 1 1-2.6-6.3" />
      <path d="M21 4v5h-5" />
    </template>
    <template v-else-if="name === 'trash'">
      <path d="M4 7h16" />
      <path d="M9 7V5h6v2" />
      <path d="m6 7 1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" />
    </template>
    <template v-else-if="name === 'plus'">
      <path d="M12 5v14M5 12h14" />
    </template>
    <template v-else-if="name === 'mute'">
      <path d="M11 5 6 9H3v6h3l5 4z" />
      <path d="m16 9 5 5M21 9l-5 5" />
    </template>
    <template v-else-if="name === 'size'">
      <path d="M4 20V10M4 20h10" />
      <path d="M8 14h8v6H8z" />
      <path d="M14 8h6v12" />
    </template>
    <template v-else-if="name === 'format'">
      <path d="M4 7h16M4 12h10M4 17h7" />
      <path d="m16 14 3 3 3-3" />
    </template>
    <template v-else-if="name === 'check'">
      <path d="M20 6 9 17l-5-5" />
    </template>
    <template v-else-if="name === 'alert'">
      <path d="M12 9v4M12 17h.01" />
      <path d="M10.3 4.9 2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.9a2 2 0 0 0-3.4 0z" />
    </template>
    <template v-else-if="name === 'home'">
      <path d="m4 11 8-7 8 7" />
      <path d="M6 10v9h12v-9" />
    </template>
    <template v-else-if="name === 'file'">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
    </template>
  </svg>
</template>
