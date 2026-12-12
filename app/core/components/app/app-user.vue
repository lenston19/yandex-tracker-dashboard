<script setup lang="ts">
import { useAuthStore } from '~/core/store/use-auth-store'
import hat from '~/assets/theme/new-year/hat.webp'
import { useSiteSettingsStore } from '~/modules/settings'
import { HEROICONS } from '~/core/constants/heroicons'

const { userName, userAvatarUrl } = storeToRefs(useAuthStore())
const { seasonalTheme } = storeToRefs(useSiteSettingsStore())
</script>

<template>
  <u-user
    :name="userName"
    :ui="{ name: 'wrap-break-word' }"
  >
    <template #avatar>
      <div class="relative">
        <u-avatar
          :src="userAvatarUrl"
          :icon="HEROICONS.USER"
        />

        <img
          v-if="seasonalTheme.active && seasonalTheme.type === 'new-year'"
          :src="hat"
          class="pointer-events-none absolute -top-3.5 -left-3 -scale-x-100"
          style="transform: scale(1.3)"
          loading="lazy"
        />
      </div>
    </template>
  </u-user>
</template>
