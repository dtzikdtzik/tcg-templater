import type { Template } from './types'

// The browser's localStorage keeps small amounts of text per website, even
// after the tab is closed. We save the current template there automatically.
const STORAGE_KEY = 'tcg-templater:template'

export function loadSavedTemplate(): Template | null {
  try {
    const text = localStorage.getItem(STORAGE_KEY)
    return text ? parseTemplate(text) : null
  } catch {
    return null
  }
}

// Returns false if saving failed, usually because large images filled up the
// browser's storage (about 5 MB per site).
export function saveTemplate(template: Template): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(template))
    return true
  } catch {
    return false
  }
}

// Turns text from a file back into a template, with a basic sanity check.
export function parseTemplate(text: string): Template {
  const data = JSON.parse(text)
  if (typeof data !== 'object' || data === null || !Array.isArray(data.elements)) {
    throw new Error('This file is not a TCG Templater template.')
  }
  return data as Template
}

// Saves the template as a .json file through the browser's normal download.
export function downloadTemplate(template: Template) {
  const blob = new Blob([JSON.stringify(template, null, 2)], { type: 'application/json' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `${template.name || 'template'}.template.json`
  link.click()
  URL.revokeObjectURL(link.href)
}

// Opens the browser's file picker and resolves with the chosen file.
export function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.onchange = () => resolve(input.files?.[0] ?? null)
    input.click()
  })
}

// Reads an image file as a data URL and measures its natural size in pixels.
export function readImageFile(file: File): Promise<{ src: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error)
    reader.onload = () => {
      const src = reader.result as string
      const img = new window.Image()
      img.onload = () => resolve({ src, width: img.naturalWidth, height: img.naturalHeight })
      img.onerror = () => reject(new Error('Could not read that image.'))
      img.src = src
    }
    reader.readAsDataURL(file)
  })
}
