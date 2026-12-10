import { createRoot } from 'react-dom/client';
import { FormIsland } from './FormIsland';

export function mountForm(el: HTMLElement) {
  const code = el.dataset.aubeForm!;
  const lang = el.dataset.lang === 'fr' ? 'fr' : 'ar';
  el.innerHTML = '';
  createRoot(el).render(<FormIsland categoryCode={code} lang={lang} />);
}
