/**
 * Magic Translator — Bulle de traduction de sélection.
 * ═══════════════════════════════════════════════════
 *
 * Fonction autonome sérialisable, injectée par background.js via
 * browser.scripting.executeScript({ func, args }) dans :
 *   • le panneau de lecture (messageDisplay)
 *   • l'éditeur de rédaction (messageCompose)
 *
 * Elle ne modifie jamais le contenu de l'e-mail : la bulle vit dans un
 * Shadow DOM accroché à <html> (jamais à <body>, qui est l'éditeur en
 * rédaction), et disparaît à la fermeture.
 *
 * Aucune référence à une variable extérieure : le corps de la fonction est
 * auto-suffisant afin de survivre à la sérialisation de executeScript.
 */

"use strict";

async function afficherBulleSelection(config) {
  const donnees = config || {};
  const texte = typeof donnees.text === "string" ? donnees.text : "";
  const cible = typeof donnees.target === "string" ? donnees.target : "en";
  const source = typeof donnees.source === "string" ? donnees.source : "auto";
  const chaines = donnees.strings || {};
  const libelle = (cle, repli) => (typeof chaines[cle] === "string" && chaines[cle]) ? chaines[cle] : repli;

  const ID = "magic-translator-selection-bubble";
  document.getElementById(ID)?.remove();
  if (!texte) return;

  let rect = null;
  try {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
      rect = sel.getRangeAt(0).getBoundingClientRect();
    }
  } catch { /* sélection indisponible : positionnement de repli */ }

  const host = document.createElement("div");
  host.id = ID;
  const racine = host.attachShadow({ mode: "open" });

  const style = document.createElement("style");
  style.textContent = `
    :host {
      all: initial;
      display: block;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      font-size: 14px;
      line-height: 1.5;
      color-scheme: dark;
    }
    .mt-sb {
      box-sizing: border-box;
      position: relative;
      display: flex;
      flex-direction: column;
      width: 460px;
      min-width: 320px;
      min-height: 180px;
      max-height: 600px;
      background: rgba(15, 23, 42, 0.98);
      color: #f8fafc;
      border: 1px solid rgba(167, 139, 250, 0.5);
      border-radius: 10px;
      box-shadow: 0 14px 38px rgba(0, 0, 0, 0.5);
      overflow: hidden;
      resize: both;
      font-size: 14px;
    }
    .mt-sb-entete {
      flex: 0 0 auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 12px;
      background: linear-gradient(90deg, #6d28d9, #4f46e5);
      color: #fff;
      font-weight: 600;
      cursor: move;
      user-select: none;
      touch-action: none;
    }
    .mt-sb-titre { display: flex; align-items: center; gap: 7px; min-width: 0; }
    .mt-sb-fermer {
      flex: 0 0 auto;
      width: 26px;
      height: 26px;
      display: grid;
      place-items: center;
      border: 0;
      border-radius: 5px;
      background: rgba(255, 255, 255, 0.14);
      color: #fff;
      cursor: pointer;
      font-size: 18px;
      line-height: 1;
    }
    .mt-sb-fermer:hover { background: rgba(255, 255, 255, 0.28); }
    .mt-sb-fermer:focus-visible { outline: 2px solid #a78bfa; outline-offset: 1px; }
    .mt-sb-corps {
      box-sizing: border-box;
      flex: 1 1 auto;
      min-height: 100px;
      max-height: 340px;
      padding: 14px;
      overflow-y: auto;
      overflow-x: hidden;
      overscroll-behavior: contain;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      font-size: 14px;
      line-height: 1.6;
    }
    .mt-sb-corps.is-attente { color: #c4b5fd; }
    .mt-sb-corps.is-erreur { color: #fca5a5; }
    .mt-sb-poignee {
      position: absolute;
      right: 2px;
      bottom: 2px;
      width: 12px;
      height: 12px;
      pointer-events: none;
      border-right: 2px solid rgba(196, 181, 253, 0.75);
      border-bottom: 2px solid rgba(196, 181, 253, 0.75);
      border-bottom-right-radius: 6px;
    }
  `;
  racine.appendChild(style);

  const boite = document.createElement("div");
  boite.className = "mt-sb";

  const entete = document.createElement("div");
  entete.className = "mt-sb-entete";
  const titre = document.createElement("span");
  titre.className = "mt-sb-titre";
  titre.textContent = libelle("selectionBubbleTitle", "Translation");
  entete.appendChild(titre);

  const boutonFermer = document.createElement("button");
  boutonFermer.type = "button";
  boutonFermer.className = "mt-sb-fermer";
  boutonFermer.textContent = "×";
  boutonFermer.setAttribute("aria-label", libelle("selectionBubbleClose", "Close"));
  entete.appendChild(boutonFermer);
  boite.appendChild(entete);

  const corps = document.createElement("div");
  corps.className = "mt-sb-corps is-attente";
  corps.setAttribute("role", "status");
  corps.setAttribute("aria-live", "polite");
  corps.textContent = libelle("selectionBubbleLoading", "Translating…");
  boite.appendChild(corps);

  const poignee = document.createElement("span");
  poignee.className = "mt-sb-poignee";
  poignee.setAttribute("aria-hidden", "true");
  boite.appendChild(poignee);

  racine.appendChild(boite);

  // Les API Thunderbird peuvent renvoyer un viewport à 0 dans le panneau de
  // lecture : on plancher sur des valeurs minimales pour ne jamais écraser
  // la bulle (largeur 0) ni rendre le contenu non scrollable.
  const vue = {
    width: Math.max(
      Number.isFinite(window.innerWidth) ? window.innerWidth : 0,
      document.documentElement ? (document.documentElement.clientWidth || 0) : 0,
      640
    ),
    height: Math.max(
      Number.isFinite(window.innerHeight) ? window.innerHeight : 0,
      document.documentElement ? (document.documentElement.clientHeight || 0) : 0,
      480
    )
  };
  const maxGauche = (v, max) => Math.max(8, Math.min(Math.round(v), max));

  let ferme = false;
  let deplacementActif = false;
  const surTouche = (evenement) => {
    if (evenement.key === "Escape") {
      evenement.stopPropagation();
      fermer();
    }
  };
  const surClic = (evenement) => {
    if (deplacementActif) return;
    if (evenement.target !== host) fermer();
  };
  const fermer = () => {
    if (ferme) return;
    ferme = true;
    document.removeEventListener("keydown", surTouche, true);
    document.removeEventListener("mousedown", surClic, true);
    host.remove();
  };

  boutonFermer.addEventListener("click", fermer);
  entete.addEventListener("pointerdown", (evenement) => {
    if (evenement.button !== 0) return;
    if (evenement.composedPath().includes(boutonFermer)) return;
    evenement.preventDefault();
    deplacementActif = true;

    const depart = {
      x: evenement.clientX,
      y: evenement.clientY,
      left: host.offsetLeft,
      top: host.offsetTop
    };
    const deplacer = (ev) => {
      const limites = {
        width: Math.max(8, vue.width - host.offsetWidth - 8),
        height: Math.max(8, vue.height - host.offsetHeight - 8)
      };
      host.style.left = `${maxGauche(depart.left + ev.clientX - depart.x, limites.width)}px`;
      host.style.top = `${maxGauche(depart.top + ev.clientY - depart.y, limites.height)}px`;
    };
    const finir = () => {
      document.removeEventListener("pointermove", deplacer);
      document.removeEventListener("pointerup", finir);
      document.removeEventListener("pointercancel", finir);
      deplacementActif = false;
    };
    document.addEventListener("pointermove", deplacer);
    document.addEventListener("pointerup", finir);
    document.addEventListener("pointercancel", finir);
  });
  document.addEventListener("keydown", surTouche, true);
  document.addEventListener("mousedown", surClic, true);

  host.style.position = "fixed";
  host.style.visibility = "hidden";
  host.style.zIndex = "2147483647";
  document.documentElement.appendChild(host);

  const taille = { width: host.offsetWidth || 460, height: host.offsetHeight || 220 };
  const aRect = rect && Number.isFinite(rect.left) && Number.isFinite(rect.top) &&
    Number.isFinite(rect.width) && Number.isFinite(rect.height) && rect.width > 0 && rect.height > 0;
  const gaucheSouhaite = aRect
    ? rect.left + rect.width / 2 - taille.width / 2
    : (vue.width - taille.width) / 2;
  const hautSouhaite = aRect ? rect.top + rect.height + 10 : 24;
  const maxPosition = {
    width: vue.width - taille.width - 8,
    height: vue.height - taille.height - 8
  };
  if (maxPosition.width < 8 || maxPosition.height < 8) {
    host.style.left = "8px";
    host.style.top = "8px";
  } else {
    host.style.left = `${maxGauche(gaucheSouhaite, maxPosition.width)}px`;
    host.style.top = `${maxGauche(hautSouhaite, maxPosition.height)}px`;
  }
  host.style.visibility = "visible";

  const afficherErreur = (code) => {
    if (ferme) return;
    corps.classList.remove("is-attente");
    corps.classList.add("is-erreur");
    corps.textContent = code === "CONSENT_REQUIRED"
      ? libelle("selectionBubbleConsent", "Enable a translation provider first.")
      : libelle("selectionBubbleError", "Translation failed. Try again later.");
  };

  try {
    if (!globalThis.browser || !browser.runtime || !browser.runtime.sendMessage) {
      afficherErreur("SERVICE_UNAVAILABLE");
      return;
    }
    const reponse = await browser.runtime.sendMessage({
      action: "translate",
      text: texte,
      source: source,
      target: cible
    });
    if (ferme) return;
    if (reponse && reponse.success && typeof reponse.text === "string") {
      corps.classList.remove("is-attente");
      corps.textContent = reponse.text;
    } else {
      afficherErreur(reponse && reponse.error);
    }
  } catch (erreur) {
    afficherErreur(erreur && erreur.message);
  }
}

globalThis.MTSelectionBubble = { afficher: afficherBulleSelection };
