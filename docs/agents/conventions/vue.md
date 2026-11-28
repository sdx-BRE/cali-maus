# Vue

ESLint (`pnpm lint`) enforces these rules for `**/*.vue` in `eslint.config.ts`. Each rule is named once in this list; the style guide below names the rule behind each line, or says it is not linted.

- `vue/block-order`: block order `<template>`, `<script>`, `<style>`.
- `vue/component-api-style`: script setup only, no options API.
- `vue/define-props-declaration`, `vue/define-emits-declaration`: props and emits are type-based.
- `vue/require-prop-types`: every prop has a type.
- `vue/no-v-html`: no `v-html`.
- `vue/enforce-style-attribute`: styles are `scoped`.
- `vue/multi-word-component-names`: more than one word.
- `vue/require-v-for-key`: every `v-for` has a `:key`.
- `vue/no-use-v-if-with-v-for`: no `v-if` on the element of a `v-for`.
- `vue/component-name-in-template-casing`, `vue/component-definition-name-casing`: PascalCase component names.
- `vue/prop-name-casing`: camelCase props.
- `vue/attribute-hyphenation`, `vue/v-on-event-hyphenation`: kebab-case attributes and events in templates.
- `vue/html-self-closing`, `vue/html-quotes`: self-closing without content, double quotes.
- `vue/v-bind-style`, `vue/v-on-style`, `vue/v-slot-style`: directive shorthands.
- `vue/max-attributes-per-line`, `vue/first-attribute-linebreak`: one attribute per line.
- `vue/html-indent`, `vue/html-closing-bracket-newline`: layout that keeps the autofix valid (no style guide line of its own).
- `vue/attributes-order`: the guide's attribute order.
- `vue/no-mutating-props`: no mutating a prop.
- `vue/no-restricted-syntax` (template) and `no-restricted-syntax` (script): the `$parent` selector.

The script tag form (`<script setup lang="ts">`) is not linted.

- An optional prop is `prop?: T` and takes `undefined` when omitted, never `Option` (`.claude/rules/result-option.md`); a prop default is set only when a default value is meant, not to replace `undefined`. Not linted.
- Component names have more than one word (`CatCard.vue`, not `Cat.vue`).
- Component files are PascalCase; no file-name rule is configured, and the other naming and layout rules are in `javascript.md`. Not linted.

## Style guide

Follow every rule of the official [Vue style guide](https://vuejs.org/style-guide/): priority A (essential), B (strongly recommended), C (recommended) and D (use with caution). When a rule is a free choice, this file fixes it. When this file and the guide differ, the guide wins; a new component is named by the guide from the start. Ask the user before you deviate from a rule.

Priority A:

- Component names have more than one word (see the exemption above). Lint: `vue/multi-word-component-names`.
- Declare props with at least their type (type-based `defineProps`). Lint: `vue/require-prop-types`.
- Every `v-for` has a `:key`. Lint: `vue/require-v-for-key`.
- Never put `v-if` on the element of a `v-for`; filter in a computed, or move the `v-if` to a wrapper (`<template v-for>`). Lint: `vue/no-use-v-if-with-v-for`.
- Styles are scoped. Lint: `vue/enforce-style-attribute`.

Priority B:

- One component per file. File names are PascalCase (`CatCard.vue`). Not linted.
- A child that makes sense for one parent only carries the parent's name as prefix (`CatCard.vue`, `CatCardActions.vue`) and sits next to it, not in a folder named after the parent. Not linted.
- Names start with the highest-level word and end with the modifier: `CatAddTask.vue`, not `AddCatTask.vue`; `CatImagesPanel.vue`. The suffixes `View`, `Task` and `Panel` stay last. Not linted.
- Use full words, no abbreviations (`CatImages…`, not `CatImgs…`). Not linted.
- Write a component without content self-closing (`<CatCard />`). Lint: `vue/html-self-closing`.
- Name components PascalCase in templates and in script. Lint: `vue/component-name-in-template-casing`, `vue/component-definition-name-casing`.
- Declare props in camelCase; write them and events in kebab-case in templates (`:cat-id="id"`, `@image-selected="…"`). Do not mix the two casings. Lint: `vue/prop-name-casing`, `vue/attribute-hyphenation`, `vue/v-on-event-hyphenation`.
- An element with more than one attribute puts one attribute per line. Lint: `vue/max-attributes-per-line`, `vue/first-attribute-linebreak`.
- Template expressions are simple (a name, a call, a short comparison); anything more goes into a computed or a function. Not linted.
- Split a complex computed into several simple, named ones. Not linted.
- Quote every non-empty attribute value with double quotes. Lint: `vue/html-quotes`.
- Use the directive shorthands always: `:`, `@`, `#` (never `v-bind:`, `v-on:`, `v-slot:`). Lint: `vue/v-bind-style`, `vue/v-on-style`, `vue/v-slot-style`.

Priority C:

- Block order is `<template>`, `<script setup>`, `<style scoped>`, the same in every file. Lint: `vue/block-order`.
- Order the attributes of an element: `is`; `v-for`; `v-if`, `v-else-if`, `v-else`, `v-show`, `v-cloak`; `v-pre`, `v-once`; `id`; `ref`, `key`; `v-model`; other attributes (bound and plain); events (`@`); `v-html`, `v-text`. Lint: `vue/attributes-order`.
- In `<script setup>` follow the guide's order of options: `defineOptions`; `defineProps`, `defineEmits`, `defineExpose`; composables and local state (`ref`, `reactive`, `computed`); `watch` and lifecycle hooks in the order they run; functions. Put one empty line between multi-line blocks. Not linted.

Priority D:

- In `<style scoped>` select by class, not by element (`.close`, not `button`). Not linted.
- Parent and child talk through props down and events up: no `$parent`, no mutating a prop (emit the new value instead). Lint: `vue/no-mutating-props`; the `$parent` selector of `vue/no-restricted-syntax` (template) and `no-restricted-syntax` (script).

ESLint enforces the rules that have an eslint-plugin-vue rule; the others are for you and the reviewer.
