/**
 * Magic Translator — Utilitaires purs de traduction de sélection.
 * ═══════════════════════════════════════════════════════════
 *
 * Fonctions sans effet de bord, partagées entre le background script et les
 * tests unitaires Node.js. Aucune dépendance aux API Thunderbird/DOM.
 */

(() => {
  "use strict";

  const CODE_LANGUE_RE = /^[a-z]{2,3}(?:-[a-zA-Z]{2,4})?$/i;

  /**
   * Nettoie une sélection avant envoi au fournisseur : espaces normalisés,
   * bords supprimés et longueur plafonnée.
   */
  function nettoyerTexteSelection(texte, limite = 8000) {
    if (typeof texte !== "string") return "";
    const normalise = texte.replace(/\s+/g, " ").trim();
    if (!normalise) return "";
    const borne = Number.isFinite(limite) && limite > 0 ? Math.floor(limite) : 8000;
    return normalise.length > borne ? normalise.slice(0, borne) : normalise;
  }

  /**
   * Valide un code de langue BCP-47 court (2-3 lettres + sous-région optionnelle).
   * "auto" n'est pas une langue cible valide.
   */
  function estCodeLangue(code) {
    if (typeof code !== "string") return false;
    return CODE_LANGUE_RE.test(code.trim());
  }

  /**
   * Résout la langue cible : bandeau (lecture) > mémoire (rédaction) > UI > défaut.
   * La langue de l'UI est réduite à son code primaire (fr-FR → fr).
   */
  function determinerLangueCible(options = {}) {
    const { bannerTarget, storedTarget, uiLanguage, defaut = "en" } = options || {};

    for (const candidat of [bannerTarget, storedTarget]) {
      if (estCodeLangue(candidat)) {
        return candidat.trim();
      }
    }

    if (estCodeLangue(uiLanguage)) {
      return uiLanguage.trim().split("-")[0].toLowerCase();
    }

    return estCodeLangue(defaut) ? defaut.trim().toLowerCase() : "en";
  }

  /**
   * Borne une position de bulle au viewport (utilisé aussi bien au placement
   * initial que pendant le déplacement à la souris).
   */
  function bornerPositionBulle(position, viewport, taille) {
    const largeurVue = Number.isFinite(viewport?.width) ? viewport.width : 0;
    const hauteurVue = Number.isFinite(viewport?.height) ? viewport.height : 0;
    const largeurBulle = Number.isFinite(taille?.width) ? taille.width : 0;
    const hauteurBulle = Number.isFinite(taille?.height) ? taille.height : 0;

    const maxGauche = largeurVue - largeurBulle - 8;
    const maxHaut = hauteurVue - hauteurBulle - 8;
    if (maxGauche < 8 || maxHaut < 8) {
      return { left: 8, top: 8 };
    }

    const borner = (valeur, max) => Math.max(
      8,
      Math.min(Math.round(Number.isFinite(valeur) ? valeur : 8), max)
    );

    return {
      left: borner(position?.left, maxGauche),
      top: borner(position?.top, maxHaut)
    };
  }

  /**
   * Calcule la position d'une bulle ancrée sous la sélection, bornée au viewport.
   * Retourne des coordonnées de viewport (pour un élément en `position: fixed`).
   */
  function determinerPositionBulle(rect, viewport, taille) {
    const largeurVue = Number.isFinite(viewport?.width) ? viewport.width : 0;
    const largeurBulle = Number.isFinite(taille?.width) ? taille.width : 0;

    const aRect = rect &&
      Number.isFinite(rect.left) && Number.isFinite(rect.top) &&
      Number.isFinite(rect.width) && Number.isFinite(rect.height) &&
      rect.width > 0 && rect.height > 0;

    const gaucheSouhaite = aRect
      ? rect.left + rect.width / 2 - largeurBulle / 2
      : (largeurVue - largeurBulle) / 2;
    const hautSouhaite = aRect ? rect.top + rect.height + 10 : 12;

    return bornerPositionBulle({ left: gaucheSouhaite, top: hautSouhaite }, viewport, taille);
  }

  globalThis.MTSelection = {
    nettoyerTexteSelection,
    estCodeLangue,
    determinerLangueCible,
    bornerPositionBulle,
    determinerPositionBulle
  };
})();
