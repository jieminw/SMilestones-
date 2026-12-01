<script setup lang="ts">
import { computed, ref } from "vue";
import { ArrowRight, BadgeCheck, CircleAlert, CircleCheck, CircleHelp, CircleX, Info, Pencil } from "lucide-vue-next";
import { BTO_PROJECTS, FLAT_TYPE_LABEL, type FlatTypeId } from "@/domain/bto-data";
import { RULES_AS_OF } from "@/domain/bto";
import { assessEligibility, saveEligibility, type EligibilityItem, type ItemGroup, type ItemStatus } from "@/domain/eligibility";
import { fmt, fmtShort, parseMoney } from "@/domain/money";
import { resolveDraft } from "@/lib/bto-draft";
import { useBtoDraft } from "@/composables/useBtoDraft";
import { cx, inputCls } from "@/lib/cx";
import Badge from "@/components/ui/Badge.vue";
import Button from "@/components/ui/Button.vue";
import Card from "@/components/ui/Card.vue";
import Field from "@/components/ui/Field.vue";
import MoneyInput from "@/components/ui/MoneyInput.vue";
import Notice from "@/components/ui/Notice.vue";
import SectionTitle from "@/components/ui/SectionTitle.vue";
import ChoiceGroup from "@/components/auth/ChoiceGroup.vue";

const emit = defineEmits<{ next: [] }>();

const draft = useBtoDraft();
const r = computed(() => resolveDraft(draft.value));
const h = computed(() => draft.value.household);
const p = computed(() => draft.value.particulars);
const wageA = ref(draft.value.wageA ? String(draft.value.wageA) : "");
const wageB = ref(draft.value.wageB ? String(draft.value.wageB) : "");
const error = ref<string | null>(null);

const midPrice = (f: { minPrice: number; maxPrice: number }) => Math.round((f.minPrice + f.maxPrice) / 2 / 1000) * 1000;
const dollarsShort = (n: number) => fmtShort(n * 100);

// the room type is only "picked" once the couple taps one (a project chosen earlier counts as picked)
const flatPicked = ref(!!draft.value.projectId);
function onProject(id: string) {
  const proj = BTO_PROJECTS.find((x) => x.id === id);
  if (!proj) return;
  const f = proj.flats.find((x) => x.type === draft.value.flatType) ?? proj.flats[proj.flats.length - 1];
  flatPicked.value = false;
  Object.assign(draft.value, { projectId: proj.id, flatType: f.type, price: midPrice(f), keysDate: null });
}
function onFlat(type: string) {
  const f = r.value.project.flats.find((x) => x.type === type);
  if (f) {
    flatPicked.value = true;
    Object.assign(draft.value, { flatType: f.type as FlatTypeId, price: midPrice(f) });
  }
}
const flatOptions = computed(() =>
  r.value.project.flats.map((f) => ({ value: f.type, label: FLAT_TYPE_LABEL[f.type], hint: `${dollarsShort(f.minPrice)} to ${dollarsShort(f.maxPrice)}` })),
);

function setWage(who: "A" | "B", v: string) {
  (who === "A" ? wageA : wageB).value = v;
  const c = parseMoney(v);
  if (c === null) return;
  if (who === "A") draft.value.wageA = Math.round(c / 100);
  else draft.value.wageB = Math.round(c / 100);
  draft.value.household.monthlyIncome = draft.value.wageA + draft.value.wageB;
}

const STATUS = [
  { value: "engaged", label: "Engaged", hint: "Not married yet" },
  { value: "married", label: "Married" },
];
const CITIZEN = [
  { value: "sc-sc", label: "Both Singapore citizens" },
  { value: "sc-spr", label: "One citizen, one PR" },
  { value: "sc-foreigner", label: "One citizen, one non-resident" },
];
const FIRST = [
  { value: "both", label: "Neither of us", hint: "No flat or housing grant before" },
  { value: "one", label: "One of us" },
  { value: "none", label: "Both of us" },
];
const PRIVATE = [
  { value: "no", label: "No" },
  { value: "yes", label: "Yes", hint: "Owns, or sold in the last 30 months" },
];
const CHILDREN = [
  { value: "none", label: "No children" },
  { value: "expecting", label: "Expecting" },
  { value: "have", label: "Child under 18" },
];
const PARENTS = [
  { value: "no", label: "No plan to" },
  { value: "near", label: "Live near our parents" },
  { value: "together", label: "Live with our parents" },
];

function check() {
  if (!draft.value.projectId) return void (error.value = "Choose the BTO project you're interested in.");
  if (!flatPicked.value) return void (error.value = "Choose the room type you want.");
  const { ageA, ageB } = draft.value.household;
  if (![ageA, ageB].every((a) => Number.isInteger(a) && a >= 18 && a <= 99)) return void (error.value = "Enter both of your ages (18 to 99).");
  if (draft.value.wageA + draft.value.wageB <= 0) return void (error.value = "Enter at least one monthly wage, so we can work out grants and loans.");
  error.value = null;
  draft.value.eligibilityDone = true;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

const a = computed(() =>
  assessEligibility({ household: h.value, particulars: p.value, project: r.value.project, flatType: r.value.flat.type, price: r.value.price, loanYears: draft.value.loanYears }),
);

function toFinances() {
  draft.value.savedEligibility = saveEligibility(a.value, r.value.project.id, r.value.flat.type);
  emit("next");
}

const GROUPS: { id: ItemGroup; title: string; blurb: string }[] = [
  { id: "route", title: "How you apply", blurb: "The scheme you apply under, from your marriage status." },
  { id: "grant", title: "Grants", blurb: "Money from the government that lowers what you pay." },
  { id: "loan", title: "Downpayment and loan", blurb: "When you pay, and how much you can borrow." },
  { id: "priority", title: "Priority schemes", blurb: "Extra chances in the ballot, based on your family." },
  { id: "notes", title: "Good to know", blurb: "Rules that come with this project and flat." },
];
const groups = computed(() => GROUPS.map((g) => ({ ...g, items: a.value.items.filter((i) => i.group === g.id) })).filter((g) => g.items.length));

const ICON = { yes: CircleCheck, check: CircleHelp, no: CircleX, info: Info } satisfies Record<ItemStatus, unknown>;
const LABEL: Record<ItemStatus, string> = { yes: "You qualify", check: "Likely, confirm", no: "Not for you", info: "For your info" };
const TONE: Record<ItemStatus, "ok" | "warn" | "bad" | "sand"> = { yes: "ok", check: "warn", no: "bad", info: "sand" };
const iconCls: Record<ItemStatus, string> = { yes: "text-ok", check: "text-warn", no: "text-bad", info: "text-muted" };
const big = (i: EligibilityItem) => (i.amount != null ? fmt(i.amount) : i.value);
const qualifies = computed(() => a.value.items.filter((i) => i.status === "yes" && i.id !== "afford").length);
</script>

<template>
  <!-- 1. the form -->
  <div v-if="!draft.eligibilityDone" class="mx-auto flex max-w-[860px] flex-col gap-6">
    <div>
      <h2 class="font-serif text-[28px]">Tell us about you two and the flat</h2>
      <p class="mt-1 text-muted">We use your answers to work out which schemes and grants you can get. It takes about a minute, and nothing leaves your device.</p>
    </div>

    <Card class="p-6 sm:p-7">
      <SectionTitle>1. The flat you're eyeing</SectionTitle>
      <div class="flex flex-col gap-5">
        <Field v-slot="{ id }" label="BTO project">
          <select :id="id" :class="inputCls" :value="draft.projectId" @change="onProject(($event.target as HTMLSelectElement).value)">
            <option value="" disabled>Choose a project</option>
            <option v-for="x in BTO_PROJECTS" :key="x.id" :value="x.id">{{ x.name }} · {{ x.town }} · {{ x.classification }} ({{ x.launch }})</option>
          </select>
        </Field>
        <ChoiceGroup v-if="draft.projectId" :model-value="flatPicked ? r.flat.type : ''" :options="flatOptions" label="Room type" hint="Price ranges are from HDB's launch. You can fine-tune the price on the next tab." @update:model-value="onFlat($event as string)" />
      </div>
    </Card>

    <Card class="p-6 sm:p-7">
      <SectionTitle>2. About the two of you</SectionTitle>
      <div class="flex flex-col gap-5">
        <div class="grid grid-cols-2 gap-4">
          <Field v-slot="{ id }" label="Your age"><input :id="id" :value="draft.household.ageA || ''" @input="draft.household.ageA = Number(($event.target as HTMLInputElement).value)" type="number" inputmode="numeric" min="18" max="99" placeholder="e.g. 28" :class="inputCls" /></Field>
          <Field v-slot="{ id }" label="Partner's age"><input :id="id" :value="draft.household.ageB || ''" @input="draft.household.ageB = Number(($event.target as HTMLInputElement).value)" type="number" inputmode="numeric" min="18" max="99" placeholder="e.g. 29" :class="inputCls" /></Field>
        </div>
        <div class="grid grid-cols-2 gap-4">
          <Field v-slot="{ id }" label="Your gross monthly wage"><MoneyInput :id="id" :model-value="wageA" suffix="/ mo" @update:model-value="setWage('A', $event)" /></Field>
          <Field v-slot="{ id }" label="Partner's gross monthly wage"><MoneyInput :id="id" :model-value="wageB" suffix="/ mo" @update:model-value="setWage('B', $event)" /></Field>
        </div>
        <p class="-mt-2 text-[13px] text-faint">Household income {{ fmt(h.monthlyIncome * 100) }}/month, averaged over the last 12 months before CPF.</p>
        <ChoiceGroup v-model="draft.particulars.status" :options="STATUS" label="Where are you in your relationship?" />
        <ChoiceGroup v-model="draft.particulars.citizenship" :options="CITIZEN" label="Citizenship" />
        <ChoiceGroup v-model="draft.household.firstTimers" :options="FIRST" label="Has either of you owned an HDB flat or got a housing grant before?" />
        <ChoiceGroup
          :model-value="p.ownsPrivate ? 'yes' : 'no'"
          :options="PRIVATE"
          label="Does either of you own private property?"
          @update:model-value="draft.particulars.ownsPrivate = $event === 'yes'"
        />
      </div>
    </Card>

    <Card class="p-6 sm:p-7">
      <SectionTitle>3. Your plans</SectionTitle>
      <div class="flex flex-col gap-5">
        <ChoiceGroup v-model="draft.particulars.children" :options="CHILDREN" label="Children" />
        <ChoiceGroup v-model="draft.particulars.parents" :options="PARENTS" label="Do you plan to stay close to your parents?" />
      </div>
    </Card>

    <p v-if="error" class="text-sm text-bad" role="alert">{{ error }}</p>
    <div class="flex justify-end"><Button @click="check">Check what we're eligible for <ArrowRight :size="18" /></Button></div>
  </div>

  <!-- 2. the results -->
  <div v-else class="flex flex-col gap-6">
    <Card :class="cx('p-6', a.canApply ? '' : 'ring-2 ring-bad/40')">
      <div class="flex flex-wrap items-start gap-4">
        <span :class="cx('flex size-11 shrink-0 items-center justify-center rounded-full', a.canApply ? 'bg-ok-soft text-ok' : 'bg-bad-soft text-bad')">
          <BadgeCheck v-if="a.canApply" :size="22" />
          <CircleAlert v-else :size="22" />
        </span>
        <div class="min-w-0 flex-1">
          <h3 class="text-lg font-semibold">{{ a.canApply ? `You can apply for ${r.project.name} together` : "Something blocks your application" }}</h3>
          <p v-if="a.canApply" class="text-sm text-muted">
            {{ r.project.name }}, {{ r.project.town }} · {{ FLAT_TYPE_LABEL[r.flat.type] }} · about {{ fmt(a.affordability.price) }}. You qualify for {{ qualifies }} {{ qualifies === 1 ? "scheme or grant" : "schemes and grants" }} below.
          </p>
          <ul v-else class="mt-1 list-disc pl-4 text-sm text-bad"><li v-for="b in a.blockers" :key="b">{{ b }}</li></ul>
        </div>
        <Button variant="secondary" @click="draft.eligibilityDone = false"><Pencil :size="16" /> Edit details</Button>
      </div>
    </Card>

    <section v-for="g in groups" :key="g.id">
      <SectionTitle>{{ g.title }}</SectionTitle>
      <p class="-mt-2 mb-3 text-[13.5px] text-muted">{{ g.blurb }}</p>
      <div class="grid grid-cols-2 gap-4">
        <Card v-for="i in g.items" :key="i.id" class="p-5">
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-2">
              <component :is="ICON[i.status]" :size="18" :class="cx('shrink-0', iconCls[i.status])" />
              <h4 class="font-semibold">{{ i.title }}</h4>
            </div>
            <Badge :tone="TONE[i.status]">{{ LABEL[i.status] }}</Badge>
          </div>
          <div v-if="big(i)" class="tabular mt-3 font-serif text-[30px] leading-none">{{ big(i) }}</div>
          <p class="mt-2 text-sm text-muted">{{ i.detail }}</p>
        </Card>
      </div>
    </section>

    <Notice>
      <template #icon><CircleAlert :size="16" /></template>
      This is an estimate from public rules as of {{ RULES_AS_OF }}. Your HDB Flat Eligibility (HFE) letter is the final word on grants and loans. Apply for one before you book.
    </Notice>
    <div class="flex flex-wrap justify-end gap-3">
      <Button variant="secondary" @click="draft.eligibilityDone = false"><Pencil :size="16" /> Edit details</Button>
      <Button @click="toFinances">Save and see what you'll pay <ArrowRight :size="18" /></Button>
    </div>
  </div>
</template>
