import process from 'node:process'
import antfu from '@antfu/eslint-config'

const guardFiles = ['**/guards.ts', '**/*-guards.ts']

const promiseResult = {
  selector: 'TSTypeReference[typeName.name=\'Promise\'] > TSTypeParameterInstantiation > TSTypeReference[typeName.name=\'Result\']',
  message: 'Use AsyncResult<T, E> from @cat-racer/shared instead of Promise<Result<T, E>>.',
}

const inlineParamType = {
  selector: ':function > :matches(Identifier, ObjectPattern, ArrayPattern, RestElement) > TSTypeAnnotation TSTypeLiteral, :function > AssignmentPattern > :matches(Identifier, ObjectPattern, ArrayPattern).left > TSTypeAnnotation TSTypeLiteral',
  message: 'Give a function parameter a named type or interface (or a union of them), never an inline object type.',
}

const topLevel = ':matches(Program, ExportNamedDeclaration)'
const guardMessage = 'A guards file holds nothing but typeguards; put other code and types in their own files.'

const guardOnly = [
  {
    selector: `${topLevel} > :matches(TSInterfaceDeclaration, TSTypeAliasDeclaration, TSEnumDeclaration, ClassDeclaration, ExpressionStatement)`,
    message: guardMessage,
  },
  {
    selector: `${topLevel} > FunctionDeclaration:not([returnType.typeAnnotation.type='TSTypePredicate'])`,
    message: guardMessage,
  },
  {
    selector: `${topLevel} > VariableDeclaration > VariableDeclarator:not([init.returnType.typeAnnotation.type='TSTypePredicate'])`,
    message: guardMessage,
  },
]

const productionFiles = ['src/**/*.{ts,vue}', 'packages/*/src/**/*.{ts,vue}']

const productionGuardFiles = productionFiles.flatMap(glob => guardFiles.map(guard => glob.replace('**/*.{ts,vue}', guard)))

const noThrow = [
  {
    selector: 'ThrowStatement',
    message: 'Our TypeScript never throws: answer err(...) or an Option, or wrap the external API with wrapSafe, safeAsync or tryAsync.',
  },
  {
    selector: 'CallExpression[callee.object.name=\'Promise\'][callee.property.name=\'reject\']',
    message: 'Our TypeScript never rejects: answer err(...) in an AsyncResult instead of Promise.reject(...).',
  },
]

// The wrappers of external APIs (packages/shared/src/result.ts) and the guards files are the only places that meet null and undefined.
const resultWrappers = 'packages/shared/src/result.ts'

const noNullish = [
  {
    selector: 'Literal[raw=\'null\']',
    message: 'Our TypeScript never uses null as a value: answer an Option, or wrap the external API with wrapOption or wrapSafe.',
  },
  {
    selector: 'Identifier[name=\'undefined\']',
    message: 'Our TypeScript never uses undefined as a value: answer an Option, or wrap the external API with wrapOption or wrapSafe.',
  },
]

const noAssertion = [
  {
    selector: 'TSAsExpression:not([typeAnnotation.typeName.name=\'const\'])',
    message: 'Do not cast with as: narrow with a typeguard, instanceof or typeof, or read untyped input with safeParseJson or ensure.',
  },
  {
    selector: 'TSTypeAssertion',
    message: 'Do not cast with <T>value: narrow with a typeguard, instanceof or typeof, or read untyped input with safeParseJson or ensure.',
  },
]

const noParent = {
  selector: 'Identifier[name=\'$parent\']',
  message: 'Do not use $parent; pass the value or emit an event.',
}

const typePredicate = {
  selector: 'TSTypePredicate',
  message: 'Define typeguards in a guards file (guards.ts or <concept>-guards.ts), never next to the code that uses them.',
}

export default antfu(
  {
    pnpm: false,
    typescript: process.env.ESLINT_TYPE_AWARE === '1'
      ? { tsconfigPath: 'tsconfig.eslint.json' }
      : true,
    vue: true,
    ignores: [
      '**/dist/**',
      '**/coverage/**',
      'docs/**',
      '.claude/**',
      '.agents/**',
    ],
  },
  {
    files: ['**/*.vue'],
    rules: {
      'vue/block-order': ['error', { order: ['template', 'script', 'style'] }],
      'vue/multi-word-component-names': 'error',
      'vue/no-v-html': 'error',
      'vue/component-api-style': ['error', ['script-setup']],
      'vue/define-props-declaration': ['error', 'type-based'],
      'vue/define-emits-declaration': ['error', 'type-based'],
      'vue/enforce-style-attribute': 'error',
      'vue/require-prop-types': 'error',
      'vue/require-v-for-key': 'error',
      'vue/no-use-v-if-with-v-for': 'error',
      'vue/component-name-in-template-casing': ['error', 'PascalCase', { registeredComponentsOnly: false }],
      'vue/component-definition-name-casing': ['error', 'PascalCase'],
      'vue/prop-name-casing': ['error', 'camelCase'],
      'vue/attribute-hyphenation': ['error', 'always'],
      'vue/v-on-event-hyphenation': ['error', 'always'],
      'vue/html-self-closing': 'error',
      'vue/html-quotes': ['error', 'double'],
      'vue/v-bind-style': ['error', 'shorthand'],
      'vue/v-on-style': ['error', 'shorthand'],
      'vue/v-slot-style': ['error', 'shorthand'],
      'vue/max-attributes-per-line': ['error', { singleline: { max: 1 }, multiline: { max: 1 } }],
      'vue/first-attribute-linebreak': ['error', { singleline: 'beside', multiline: 'below' }],
      'vue/html-indent': ['error', 2],
      'vue/html-closing-bracket-newline': ['error', { singleline: 'never', multiline: 'always' }],
      'vue/attributes-order': 'error',
      'vue/no-mutating-props': 'error',
      'vue/no-restricted-syntax': ['error', noParent],
    },
  },
  {
    files: ['packages/shared/src/types.ts', '**/tests/**'],
    rules: {
      'no-restricted-syntax': ['error', inlineParamType],
    },
  },
  {
    files: ['**/*.{ts,vue}'],
    ignores: ['packages/shared/src/types.ts', '**/tests/**', ...guardFiles],
    rules: {
      'no-restricted-syntax': ['error', promiseResult, inlineParamType, typePredicate, noParent],
    },
  },
  {
    files: guardFiles,
    rules: {
      'no-restricted-syntax': ['error', promiseResult, inlineParamType, ...guardOnly],
    },
  },
  {
    files: productionFiles,
    ignores: ['packages/shared/src/types.ts', '**/tests/**', resultWrappers, ...guardFiles],
    rules: {
      'no-restricted-syntax': ['error', promiseResult, inlineParamType, typePredicate, ...noThrow, ...noNullish, ...noAssertion, noParent],
    },
  },
  {
    files: [resultWrappers],
    rules: {
      'no-restricted-syntax': ['error', promiseResult, inlineParamType, typePredicate, ...noThrow, ...noAssertion, noParent],
    },
  },
  {
    files: productionGuardFiles,
    rules: {
      'no-restricted-syntax': ['error', promiseResult, inlineParamType, ...guardOnly, ...noThrow, ...noAssertion],
    },
  },
)
