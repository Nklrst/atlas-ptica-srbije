'use strict'
// Kopiranje gotovog teksta na prijava.html.
{
  const [copied, selected] = document.documentElement.lang.startsWith('en')
    ? ['Copied', 'Copying was blocked. The text is selected, copy it yourself']
    : ['Kopirano', 'Kopiranje nije uspelo. Tekst je označen, kopirajte ga sami']
  for (const button of document.querySelectorAll('.kopiraj')) {
    const source = document.getElementById(button.dataset.tekst)
    const label = button.textContent
    let timer = 0
    button.hidden = false
    button.addEventListener('click', async () => {
      let message = copied
      try {
        await navigator.clipboard.writeText(source.textContent)
      } catch {
        // Kopiranje nije dozvoljeno: tekst se označi, pa posetilac može sam da ga kopira.
        getSelection().selectAllChildren(source)
        message = selected
      }
      button.textContent = message
      clearTimeout(timer)
      timer = setTimeout(() => (button.textContent = label), message === copied ? 2000 : 10000)
    })
  }
}
