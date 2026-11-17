<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { cloudEnabled } from "@/lib/config";
import { snapshotProblem } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { cx, inputCls } from "@/lib/cx";
import {
  CHALLENGES, GOALS, HEARD_FROM, INCOME_PATTERNS, INTENTS, LAST_STEP, LIFE_STAGES, MAX_AGE, MIN_AGE, RELATIONSHIP_LENGTHS, ROLES,
  STEP_TITLES, TIMELINES, TRACKING_NOW, emptySignup, toMetadata, validateStep,
} from "@/lib/onboarding";
import { useApp } from "@/stores/app";
import Button from "@/components/ui/Button.vue";
import Card from "@/components/ui/Card.vue";
import Field from "@/components/ui/Field.vue";
import ChoiceGroup from "@/components/auth/ChoiceGroup.vue";
import Logo from "@/components/art/Logo.vue";

const app = useApp();
const route = useRoute();
const router = useRouter();

const signup = ref(route.query.signup === "1");
const step = ref(0);
const f = reactive(emptySignup());
const busy = ref(false);
const error = ref<string | null>(null);
const info = ref<string | null>(null);

const SUBTITLES = [
  "Start with the basics. It takes about a minute.",
  "A little about you, so the app fits your life.",
  "What are you planning for?",
  "Last one: what makes saving together hard?",
];
const heading = computed(() => (!signup.value ? "Welcome back" : step.value === 0 ? "Create your account" : STEP_TITLES[step.value]));
const subtitle = computed(() => (signup.value ? SUBTITLES[step.value] : "Sign in to your shared milestones."));
const planning = computed(() => f.intent === "planning");

function toggleMode() {
  signup.value = !signup.value;
  step.value = 0;
  error.value = null;
  info.value = null;
}

function back() {
  error.value = null;
  step.value = Math.max(0, step.value - 1);
}

async function submit() {
  error.value = null;
  info.value = null;
  if (signup.value) {
    const problem = validateStep(step.value, f);
    if (problem) return void (error.value = problem);
    // earlier steps are checked as you go, so only the last step creates the account
    if (step.value < LAST_STEP) return void (step.value += 1);
  } else if (f.password.length < 8) {
    return void (error.value = "Use at least 8 characters for your password.");
  }
  busy.value = true;
  if (signup.value) {
    const { data, error: err } = await supabase().auth.signUp({
      email: f.email.trim(),
      password: f.password,
      options: { data: toMetadata(f), emailRedirectTo: `${location.origin}/auth/callback` },
    });
    busy.value = false;
    if (err) return void (error.value = err.message);
    if (!data.session) return void (info.value = "Check your inbox to confirm your email, then sign in.");
  } else {
    const { error: err } = await supabase().auth.signInWithPassword({ email: f.email.trim(), password: f.password });
    busy.value = false;
    if (err) return void (error.value = err.message === "Invalid login credentials" ? "That email and password don't match." : err.message);
  }
  // a visitor who tried the demo first is switched over to their real account
  app.leaveDemo();
  // signing in worked; now load the workspace from the server, and say so if that fails instead of bouncing back here
  busy.value = true;
  const ok = await app.boot();
  busy.value = false;
  if (!ok) return void (error.value = `You're signed in, but the app couldn't load your workspace. Reason: ${await snapshotProblem()}`);
  await router.push("/home");
}

function tryDemo() {
  app.enterDemo();
  void router.push("/home");
}

const textareaCls = cx(inputCls, "h-auto min-h-20 py-2.5 leading-snug");
</script>

<template>
  <div class="flex min-h-screen flex-col items-center justify-center px-6 py-10">
    <RouterLink to="/" class="mb-8 flex items-center gap-2.5">
      <Logo /> <span class="text-lg font-bold"><span class="text-who-a">S</span>Milestones</span>
    </RouterLink>
    <div class="w-full" :class="signup ? 'max-w-[520px]' : 'max-w-[420px]'">
      <Card v-if="!cloudEnabled" class="p-8 text-center">
        <h1 class="text-xl font-semibold">Accounts are switched off for now</h1>
        <p class="mt-2 text-muted">This version runs as a demo with sample data. Everything in the app works in the demo.</p>
        <Button class="mt-6 w-full" @click="tryDemo">Try the demo</Button>
      </Card>

      <Card v-else class="p-8">
        <div v-if="signup" class="mb-6" role="progressbar" :aria-valuenow="step + 1" aria-valuemin="1" :aria-valuemax="STEP_TITLES.length" :aria-label="`Step ${step + 1} of ${STEP_TITLES.length}`">
          <div class="flex gap-1.5">
            <span v-for="(_, i) in STEP_TITLES" :key="i" :class="cx('h-1 flex-1 rounded-full transition-colors', i <= step ? 'bg-terra' : 'bg-ink/15')" />
          </div>
          <p class="mt-2 font-mono text-[11px] tracking-[0.08em] text-muted uppercase">Step {{ step + 1 }} of {{ STEP_TITLES.length }}</p>
        </div>

        <h1 class="font-serif text-3xl">{{ heading }}</h1>
        <p class="mt-1.5 text-muted">{{ subtitle }}</p>

        <form class="mt-6 flex flex-col gap-5" novalidate @submit.prevent="submit">
          <!-- sign in -->
          <template v-if="!signup">
            <Field v-slot="{ id }" label="Email">
              <input :id="id" v-model="f.email" type="email" required :class="inputCls" autocomplete="email" />
            </Field>
            <Field v-slot="{ id }" label="Password">
              <input :id="id" v-model="f.password" type="password" required :class="inputCls" autocomplete="current-password" />
            </Field>
          </template>

          <!-- 1. account -->
          <template v-else-if="step === 0">
            <Field v-slot="{ id }" label="Your name">
              <input :id="id" v-model="f.name" :class="inputCls" autocomplete="name" />
            </Field>
            <Field v-slot="{ id }" label="Email">
              <input :id="id" v-model="f.email" type="email" required :class="inputCls" autocomplete="email" />
            </Field>
            <Field v-slot="{ id }" label="Password" hint="At least 8 characters.">
              <input :id="id" v-model="f.password" type="password" required :class="inputCls" autocomplete="new-password" />
            </Field>
          </template>

          <!-- 2. about you -->
          <template v-else-if="step === 1">
            <Field v-slot="{ id }" label="Your age">
              <input :id="id" v-model="f.age" type="number" inputmode="numeric" :min="MIN_AGE" :max="MAX_AGE" :class="cx(inputCls, 'max-w-28')" autocomplete="off" />
            </Field>
            <ChoiceGroup v-model="f.role" :options="ROLES" label="In your relationship, you're the" />
            <ChoiceGroup v-model="f.relationshipLength" :options="RELATIONSHIP_LENGTHS" label="Together for" />
            <ChoiceGroup v-model="f.lifeStage" :options="LIFE_STAGES" label="Where are you in life?" />
          </template>

          <!-- 3. plans -->
          <template v-else-if="step === 2">
            <ChoiceGroup v-model="f.intent" :options="INTENTS" label="What brings you here?" />
            <template v-if="planning">
              <ChoiceGroup v-model="f.goals" :options="GOALS" multiple label="What are you saving for?" hint="Pick all that apply." />
              <ChoiceGroup v-model="f.timeline" :options="TIMELINES" label="When will you need the money?" />
            </template>
            <ChoiceGroup v-model="f.income" :options="INCOME_PATTERNS" label="Your income" hint="Only used to tailor suggestions. Never shared with your partner." />
            <ChoiceGroup v-model="f.tracking" :options="TRACKING_NOW" label="How do you track savings now? (optional)" />
          </template>

          <!-- 4. saving together -->
          <template v-else>
            <ChoiceGroup v-model="f.challenges" :options="CHALLENGES" multiple label="What gets in the way of saving together?" hint="Pick as many as feel true. Skip if none." />
            <Field v-slot="{ id }" label="Anything else? (optional)">
              <textarea :id="id" v-model="f.challengeNote" maxlength="300" :class="textareaCls" placeholder="Tell us in your own words" />
            </Field>
            <ChoiceGroup v-model="f.heardFrom" :options="HEARD_FROM" label="How did you hear about us? (optional)" />
            <label class="flex cursor-pointer items-start gap-3 text-[14px] leading-snug text-muted">
              <input v-model="f.acknowledged" type="checkbox" class="mt-0.5 size-4 shrink-0 cursor-pointer accent-[#e07a5f]" />
              <span>I understand the numbers here are estimates to guide our planning, and I'll check official figures (HDB, CPF) before making big decisions.</span>
            </label>
          </template>

          <p v-if="error" class="text-sm text-bad" role="alert">{{ error }}</p>
          <p v-if="info" class="text-sm text-ok" role="status">{{ info }}</p>

          <div class="mt-1 flex gap-3">
            <Button v-if="signup && step > 0" type="button" variant="secondary" :disabled="busy" @click="back">Back</Button>
            <Button type="submit" :loading="busy" class="flex-1">{{ !signup ? "Sign in" : step < LAST_STEP ? "Continue" : "Create account" }}</Button>
          </div>
        </form>

        <p class="mt-6 text-center text-sm text-muted">
          {{ signup ? "Already have an account?" : "New here?" }}
          <button type="button" class="cursor-pointer font-semibold text-terra hover:underline" @click="toggleMode">{{ signup ? "Sign in" : "Create an account" }}</button>
        </p>
        <p class="mt-3 text-center text-sm text-muted">
          Just looking?
          <button type="button" class="cursor-pointer font-semibold text-terra hover:underline" @click="tryDemo">Try the demo</button>
        </p>
      </Card>
    </div>
  </div>
</template>
