// Puts `token` into a text box where the cursor is (replacing any selected
// text), reports the new text with `onChange`, then places the cursor after it.
export function insertAtCursor(textBox: HTMLTextAreaElement, token: string, onChange: (text: string) => void) {
  const { selectionStart: start, selectionEnd: end, value } = textBox
  onChange(value.slice(0, start) + token + value.slice(end))
  // Wait until React has put the new text in the box, then move the cursor.
  requestAnimationFrame(() => {
    textBox.focus()
    textBox.setSelectionRange(start + token.length, start + token.length)
  })
}
