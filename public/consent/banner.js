// Cookie banner + "Configurações de cookies" panel, shared by every page (raw store pages and React pages).
// Shown only where consent is required (see consent.js). Any element with [data-cookie-settings] opens the panel.
import { needsAnswer, saveChoices, readChoice, onConsentChange } from "/consent/consent.js";

const PURPOSES = ["analytics", "advertising"];
const gpc = () => navigator.globalPrivacyControl === true;

const TEXT =
  "Contamos as visitas sem cookies. Se você aceitar, também medimos cliques e usamos cookies de publicidade para saber quais anúncios trazem compras.";

let root = null;

function close() {
  if (root) root.remove();
  root = null;
}

function mount(html) {
  close();
  root = document.createElement("section");
  root.className = "psck";
  root.setAttribute("role", "region");
  root.setAttribute("aria-label", "Aviso de cookies");
  root.tabIndex = -1;
  root.innerHTML = html;
  document.body.appendChild(root);
  root.focus({ preventScroll: true });
  return root;
}

function acceptAll() {
  saveChoices({ analytics: "granted", advertising: "granted" });
  close();
}
function rejectAll() {
  saveChoices({ analytics: "denied", advertising: "denied" });
  close();
}

function showBanner() {
  const el = mount(`
    <p class="psck-text">${TEXT} <a href="/politica-de-privacidade">Política de Privacidade</a></p>
    <div class="psck-actions">
      <button type="button" class="psck-btn" data-act="accept">Aceitar todos</button>
      <button type="button" class="psck-btn" data-act="reject">Rejeitar todos</button>
    </div>
    <button type="button" class="psck-link" data-act="settings">Configurações de cookies</button>`);
  el.querySelector('[data-act="accept"]').addEventListener("click", acceptAll);
  el.querySelector('[data-act="reject"]').addEventListener("click", rejectAll);
  el.querySelector('[data-act="settings"]').addEventListener("click", showSettings);
}

function row(purpose, title, provider, desc) {
  const on = !gpc() && readChoice(purpose) === "granted";
  return `
    <label class="psck-row">
      <span class="psck-row-text"><strong>${title}</strong><span>${provider}</span><span>${desc}</span></span>
      <input type="checkbox" role="switch" class="psck-switch" name="${purpose}" ${on ? "checked" : ""} ${gpc() ? "disabled" : ""}>
    </label>`;
}

function showSettings() {
  const el = mount(`
    <h2 class="psck-title">Configurações de cookies</h2>
    ${gpc() ? '<p class="psck-note">Seu navegador pediu para não ser rastreado (Global Privacy Control), então análise e publicidade ficam desligadas.</p>' : ""}
    <div class="psck-row">
      <span class="psck-row-text"><strong>Necessários</strong><span>Carrinho e checkout funcionarem. Sempre ativos.</span></span>
      <span class="psck-always">Sempre ativos</span>
    </div>
    ${row("analytics", "Análise", "Análise, fornecida pela Lovable", "Mede cliques para melhorar a loja.")}
    ${row("advertising", "Publicidade", "Publicidade, fornecida pelo X (Twitter)", "Cookies que mostram quais anúncios trazem visitas e compras.")}
    <p class="psck-text"><a href="/politica-de-privacidade">Política de Privacidade</a></p>
    <div class="psck-actions">
      <button type="button" class="psck-btn" data-act="save">Salvar escolhas</button>
      <button type="button" class="psck-btn psck-btn--ghost" data-act="close">Fechar</button>
    </div>`);
  el.querySelector('[data-act="save"]').addEventListener("click", () => {
    if (!gpc()) {
      const choices = {};
      for (const p of PURPOSES) choices[p] = el.querySelector(`input[name="${p}"]`).checked ? "granted" : "denied";
      saveChoices(choices);
    }
    close();
  });
  el.querySelector('[data-act="close"]').addEventListener("click", async () => {
    close();
    if (await needsAnswer(PURPOSES)) showBanner();
  });
}

window.psOpenCookieSettings = showSettings;
document.addEventListener("click", (e) => {
  const t = e.target instanceof Element ? e.target.closest("[data-cookie-settings]") : null;
  if (!t) return;
  e.preventDefault();
  showSettings();
});

onConsentChange(async () => {
  if (root && root.querySelector('[data-act="accept"]') && !(await needsAnswer(PURPOSES))) close();
});

needsAnswer(PURPOSES).then((needed) => {
  if (needed && !root) showBanner();
});
