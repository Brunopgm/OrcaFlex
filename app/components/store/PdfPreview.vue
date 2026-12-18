<script setup lang="ts">
import type { QuotePdfModel } from '~/pdf/quote-model'

/** HTML preview of the quote PDF (same model as the real PDF). Text only, never HTML. */
defineProps<{ model: QuotePdfModel, logo?: string | null }>()
</script>

<template>
  <div class="overflow-x-auto rounded-lg bg-elevated p-4">
    <div
      class="relative mx-auto flex h-[679px] w-[480px] flex-col overflow-hidden bg-white px-8 pt-8 text-[#111827] shadow-md"
      data-testid="pdf-preview"
      aria-label="Prévia do PDF do orçamento"
      role="img"
    >
      <div class="flex items-start gap-3">
        <img
          v-if="logo"
          :src="logo"
          alt=""
          class="size-[52px] flex-none object-contain"
        >
        <div class="flex min-w-0 flex-1 flex-col gap-px">
          <span
            class="text-[19px] font-semibold leading-tight break-words"
            :style="{ color: model.color }"
          >{{ model.store.name }}</span>
          <span
            v-for="line in model.store.lines"
            :key="line"
            class="text-[10px] break-words text-[#6B7280]"
          >{{ line }}</span>
        </div>
        <div class="flex w-28 flex-none flex-col gap-px text-right">
          <span class="text-[9px] tracking-widest text-[#6B7280]">ORÇAMENTO</span>
          <span class="text-[22px] leading-tight">{{ model.number }}</span>
          <span class="mt-1 text-[10px]">Data: {{ model.date }}</span>
          <span class="text-[10px] font-semibold">Válido até: {{ model.validUntil }}</span>
        </div>
      </div>
      <div
        class="my-3 h-0.5"
        :style="{ background: model.color }"
      />
      <span class="text-[9px] tracking-widest text-[#6B7280]">CLIENTE</span>
      <span class="mt-0.5 text-[13px] font-semibold">{{ model.customer.name }}</span>
      <span class="mb-3 text-[10px] text-[#6B7280]">{{ model.customer.contact }}</span>
      <div class="flex border-b border-[#E5E7EB] pb-1.5 text-[10px] text-[#6B7280]">
        <span class="flex-1">Produto</span>
        <span class="w-[78px] text-right">Preço un.</span>
        <span class="w-[84px] text-right">Subtotal</span>
      </div>
      <div
        v-for="product in model.products"
        :key="product.title"
        class="flex items-start border-b border-[#E5E7EB] py-1.5"
      >
        <div class="flex min-w-0 flex-1 flex-col gap-px">
          <span class="text-[11px] font-semibold">{{ product.title }}</span>
          <span
            v-for="item in product.items"
            :key="item"
            class="pl-2.5 text-[9.5px] text-[#6B7280]"
          >· {{ item }}</span>
          <span
            v-if="product.fixedPrice"
            class="text-[9px] text-[#6B7280] italic"
          >Preço fechado do modelo</span>
        </div>
        <span class="w-[78px] text-right text-[11px]">{{ product.unitPrice }}</span>
        <span class="w-[84px] text-right text-[11px] font-semibold">{{ product.subtotal }}</span>
      </div>
      <div
        class="mt-1.5 flex items-center justify-between px-2.5 py-1.5 text-white"
        :style="{ background: model.color }"
      >
        <span class="text-[14px] font-semibold">Total</span>
        <span class="text-[16px] font-semibold">{{ model.total }}</span>
      </div>
      <template v-if="model.notes">
        <span class="mt-4 text-[9px] tracking-widest text-[#6B7280]">OBSERVAÇÕES</span>
        <span class="mt-1 text-[10px] leading-snug break-words whitespace-pre-line">{{ model.notes }}</span>
      </template>
      <div class="absolute inset-x-8 bottom-4 flex justify-between text-[8.5px] text-[#6B7280]">
        <span>Gerado com OrcaFlex</span>
        <span>Página 1 de 1</span>
      </div>
    </div>
  </div>
</template>
