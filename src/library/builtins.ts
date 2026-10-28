import type { Asset, AssetCategory } from './types'

// `import.meta.glob` is a Vite feature: it finds every file matching the
// pattern at build time and gives us each file's URL. Adding a sample asset is
// as simple as dropping an .svg or .png into one of the samples/ folders.
const files = import.meta.glob('./samples/*/*.{svg,png,jpg,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>

export const BUILT_IN_ASSETS: Asset[] = Object.entries(files).map(([path, url]) => {
  // "./samples/icons/cost-badge.svg" -> folder "icons", file "cost-badge"
  const [, , folder, file] = path.split('/')
  const base = file.replace(/\.\w+$/, '')
  return {
    id: `builtin:${folder}/${base}`,
    name: titleCase(base),
    category: folder as AssetCategory,
    src: url,
    builtIn: true,
  }
})

function titleCase(name: string) {
  return name.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}
