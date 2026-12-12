<script setup lang="ts">
import { pt_br } from '@nuxt/ui/locale'
</script>

<template>
  <UApp :locale="pt_br">
    <NuxtRouteAnnouncer />
    <main class="p-6">
      <h1 class="text-2xl font-semibold">
        OrcaFlex
      </h1>
    </main>
  </UApp>
</template>
