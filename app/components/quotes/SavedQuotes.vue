<script setup lang="ts">
import { formatBRL } from '#shared/money'
import { filterQuotes, sortNewestFirst } from '#shared/quotes/saved'
import type { Quote } from '#shared/quotes/types'

const props = defineProps<{ quotes: Quote[] }>()
const emit = defineEmits<{ edit: [quote: Quote] }>()

const filter = ref('')
const shown = computed(() => sortNewestFirst(filterQuotes(props.quotes, filter.value)))
</script>

<template>
  <div class="flex flex-col gap-4">
    <p
      v-if="quotes.length === 0"
      class="rounded-lg border border-dashed border-accented p-6 text-center text-muted"
    >
      Nenhum orçamento salvo ainda. Os orçamentos salvos na Simulação aparecem aqui.
    </p>
    <template v-else>
      <UFormField
        label="Filtrar por nome ou telefone"
        class="sm:max-w-sm"
      >
        <UInput
          v-model="filter"
          name="quoteFilter"
          type="search"
          size="xl"
          icon="i-lucide-search"
          autocomplete="off"
          placeholder="Ex.: Maria ou 90000-0002"
          maxlength="80"
          class="w-full"
        />
      </UFormField>
      <p
        v-if="shown.length === 0"
        role="status"
        class="rounded-lg border border-dashed border-accented p-6 text-center text-muted"
      >
        Nenhum orçamento encontrado com este nome ou telefone.
      </p>
      <div
        v-else
        class="overflow-x-auto rounded-lg border border-default"
      >
        <table class="w-full min-w-[22rem] text-left text-sm">
          <thead class="bg-elevated text-muted">
            <tr>
              <th
                scope="col"
                class="px-4 py-3 font-medium"
              >
                Nº
              </th>
              <th
                scope="col"
                class="px-4 py-3 font-medium"
              >
                Cliente
              </th>
              <th
                scope="col"
                class="px-4 py-3 text-right font-medium"
              >
                Valor
              </th>
              <th
                scope="col"
                class="px-4 py-3 text-right font-medium"
              >
                Editar
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-default">
            <tr
              v-for="quote in shown"
              :key="quote.id"
            >
              <td class="px-4 py-2 font-semibold text-highlighted">
                {{ quote.number }}
              </td>
              <td class="px-4 py-2 break-words text-default">
                {{ quote.customer.name }}
              </td>
              <td class="px-4 py-2 text-right font-semibold whitespace-nowrap text-highlighted">
                {{ formatBRL(quote.totalCents) }}
              </td>
              <td class="px-4 py-2 text-right">
                <UButton
                  icon="i-lucide-pencil"
                  color="neutral"
                  variant="outline"
                  size="xl"
                  square
                  :aria-label="`Editar orçamento ${quote.number}`"
                  @click="emit('edit', quote)"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>
