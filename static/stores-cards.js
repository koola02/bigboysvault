// Stores > Cards (release 54): Show More brings the next page of singles in under the ones showing, without leaving the
// page. Without this script the button is a plain link to that page.
document.addEventListener('click', async (e) => {
  const more = e.target.closest('.sg-more[data-from]'); if (!more || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  if (more.classList.contains('waiting')) return;
  more.classList.add('waiting'); more.textContent = 'Loading…';
  try {
    const r = await fetch(`/stores/cards?from=${encodeURIComponent(more.dataset.from)}&part=1`, { headers: { accept: 'text/html' } });
    if (!r.ok) throw new Error(String(r.status));
    const t = document.createElement('template'); t.innerHTML = await r.text();
    more.replaceWith(t.content);
  } catch (_) {
    more.classList.remove('waiting'); more.textContent = 'Show More';
    location.href = more.href;
  }
});
