<script setup lang="ts">
import { pt_br } from '@nuxt/ui/locale'

useHead({ titleTemplate: title => (title ? `${title} · OrcaFlex` : 'OrcaFlex') })
</script>

<template>
  <UApp :locale="pt_br">
    <NuxtRouteAnnouncer />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
