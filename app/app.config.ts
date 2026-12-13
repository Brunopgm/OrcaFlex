// Touch targets must be at least 44 × 44 px on every screen (docs/business/spec.md).
// Nuxt UI's largest size is 40 px, so the minimum is raised here for every control.
export default defineAppConfig({
  ui: {
    button: {
      slots: { base: 'min-h-11' },
      variants: { square: { true: 'min-w-11 justify-center' } }
    },
    input: { slots: { base: 'min-h-11' } },
    selectMenu: { slots: { base: 'min-h-11', item: 'min-h-11' } },
    tabs: { slots: { trigger: 'min-h-11' } }
  }
})
