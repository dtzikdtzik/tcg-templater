import { THEMES, type ThemeId } from '../theme'

type Props = {
  theme: ThemeId
  onChange: (theme: ThemeId) => void
  className?: string
}

// A drop-down for the app's look. Used in the top bar, and in the ☰ menu on phones.
export function ThemePicker({ theme, onChange, className }: Props) {
  return (
    <label className={['theme-picker', className].filter(Boolean).join(' ')} title="The app's look"
      // Inside the phone's ☰ menu, a click would otherwise close the menu.
      onClick={(e) => e.stopPropagation()}>
      <span className="theme-picker-label">Theme</span>
      <select value={theme} onChange={(e) => onChange(e.target.value as ThemeId)} aria-label="Theme">
        {THEMES.map((t) => (
          <option key={t.id} value={t.id}>{t.name}</option>
        ))}
      </select>
    </label>
  )
}
