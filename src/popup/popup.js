// ── Toolbar popup ────────────────────────────────────────────────────────────
// Two tabs: create.js makes a link, generator.js makes a password.
import { byId } from '../shared/page.js';
import { getSettings } from '../shared/settings.js';
import { useAsSecret } from './create.js';
import { currentPassword } from './generator.js';

const tabs = [...document.querySelectorAll('.tab')];

function openTab(tab) {
  for (const other of tabs) {
    other.classList.toggle('active', other === tab);
    byId(`tab-${other.dataset.tab}`).classList.toggle('hidden', other !== tab);
  }
}
for (const tab of tabs) tab.addEventListener('click', () => openTab(tab));

byId('btn-use-as-secret').addEventListener('click', () => {
  openTab(tabs[0]);
  useAsSecret(currentPassword());
});

byId('btn-settings').addEventListener('click', () => chrome.runtime.openOptionsPage());

getSettings().then(({ serverUrl }) => { byId('website-link').href = serverUrl; });
