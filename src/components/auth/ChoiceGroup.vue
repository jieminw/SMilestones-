<script setup lang="ts">
import type { Option } from "@/lib/onboarding";
import { cx } from "@/lib/cx";

/** A row of tappable choices. Single choice by default; `multiple` lets several be on. */
const props = defineProps<{ options: Option[]; multiple?: boolean; label: string; hint?: string }>();
const model = defineModel<string | string[]>({ required: true });

const isOn = (v: string) => (props.multiple ? (model.value as string[]).includes(v) : model.value === v);

function pick(v: string) {
  if (!props.multiple) return void (model.value = v);
  const cur = model.value as string[];
  model.value = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
}
</script>

<template>
  <fieldset>
    <legend class="mb-1.5 block font-mono text-[11px] font-medium tracking-[0.08em] text-muted uppercase">{{ label }}</legend>
    <div class="flex flex-wrap gap-2" role="group">
      <button
        v-for="o in options"
        :key="o.value"
        type="button"
        :aria-pressed="isOn(o.value)"
        :title="o.hint"
        :class="
          cx(
            'cursor-pointer rounded-[4px] border px-3.5 py-2 text-left text-[14px] leading-snug transition-colors',
            isOn(o.value) ? 'border-terra bg-terra/15 font-medium text-ink' : 'border-ink/30 text-muted hover:border-ink/60 hover:text-ink',
          )
        "
        @click="pick(o.value)"
      >
        {{ o.label }}
        <span v-if="o.hint" class="block text-[12px] font-normal text-faint">{{ o.hint }}</span>
      </button>
    </div>
    <p v-if="hint" class="mt-1.5 text-[13px] text-faint">{{ hint }}</p>
  </fieldset>
</template>
