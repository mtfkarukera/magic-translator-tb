// Tests unitaires des utilitaires de traduction de sélection (selection-utils.js).
// Lancer avec : npm test

import { test } from "node:test";
import assert from "node:assert/strict";
import "../selection-utils.js";

const {
  nettoyerTexteSelection,
  estCodeLangue,
  determinerLangueCible,
  determinerPositionBulle,
  bornerPositionBulle
} = globalThis.MTSelection;

test("nettoyerTexteSelection : normalise les espaces et supprime les bords", () => {
  assert.equal(nettoyerTexteSelection("  Bonjour   le\tmonde  \n"), "Bonjour le monde");
  assert.equal(nettoyerTexteSelection("Bonjour\nmonde"), "Bonjour monde");
});

test("nettoyerTexteSelection : rejette les valeurs vides ou non textuelles", () => {
  assert.equal(nettoyerTexteSelection("   \n\t "), "");
  assert.equal(nettoyerTexteSelection(""), "");
  assert.equal(nettoyerTexteSelection(null), "");
  assert.equal(nettoyerTexteSelection(undefined), "");
  assert.equal(nettoyerTexteSelection(42), "");
});

test("nettoyerTexteSelection : tronque au-delà de la limite fournie", () => {
  const texte = "a".repeat(50);
  assert.equal(nettoyerTexteSelection(texte, 10).length, 10);
  assert.equal(nettoyerTexteSelection(texte, 100), texte);
});

test("estCodeLangue : accepte BCP-47 court et rejette les valeurs invalides", () => {
  assert.equal(estCodeLangue("fr"), true);
  assert.equal(estCodeLangue("pt-BR"), true);
  assert.equal(estCodeLangue("zh-Hans"), true);
  assert.equal(estCodeLangue("auto"), false);
  assert.equal(estCodeLangue("f"), false);
  assert.equal(estCodeLangue("english"), false);
  assert.equal(estCodeLangue(""), false);
  assert.equal(estCodeLangue(null), false);
});

test("determinerLangueCible : la cible du bandeau est prioritaire", () => {
  assert.equal(determinerLangueCible({
    bannerTarget: "de",
    storedTarget: "es",
    uiLanguage: "fr-FR"
  }), "de");
});

test("determinerLangueCible : repli sur la cible mémorisée puis sur l'UI", () => {
  assert.equal(determinerLangueCible({
    storedTarget: "es",
    uiLanguage: "fr-FR"
  }), "es");
  assert.equal(determinerLangueCible({ uiLanguage: "fr-FR" }), "fr");
  assert.equal(determinerLangueCible({ uiLanguage: "en-US" }), "en");
});

test("determinerLangueCible : ignore les codes invalides et applique le défaut", () => {
  assert.equal(determinerLangueCible({
    bannerTarget: "auto",
    storedTarget: "??",
    uiLanguage: "inconnu",
    defaut: "ja"
  }), "ja");
  assert.equal(determinerLangueCible({}), "en");
});

test("determinerPositionBulle : place la bulle sous la sélection", () => {
  const pos = determinerPositionBulle(
    { left: 100, top: 40, right: 300, bottom: 60, width: 200, height: 20 },
    { width: 1000, height: 800 },
    { width: 300, height: 150 }
  );
  assert.equal(pos.left, 50);
  assert.equal(pos.top, 70);
});

test("determinerPositionBulle : borne la position aux bords du viewport", () => {
  const pos = determinerPositionBulle(
    { left: 950, top: 780, right: 990, bottom: 795, width: 40, height: 15 },
    { width: 1000, height: 800 },
    { width: 300, height: 150 }
  );
  assert.equal(pos.left, 692);
  assert.equal(pos.top, 642);
});

test("determinerPositionBulle : sans sélection, centre en largeur et reste en haut", () => {
  const pos = determinerPositionBulle(
    null,
    { width: 1000, height: 800 },
    { width: 300, height: 150 }
  );
  assert.equal(pos.left, 350);
  assert.equal(pos.top, 12);
});

test("determinerPositionBulle : viewport plus petit que la bulle", () => {
  const pos = determinerPositionBulle(
    { left: 0, top: 0, right: 10, bottom: 10, width: 10, height: 10 },
    { width: 200, height: 100 },
    { width: 300, height: 150 }
  );
  assert.deepEqual(pos, { left: 8, top: 8 });
});

test("bornerPositionBulle : garde la bulle dans le viewport pendant un déplacement", () => {
  const vue = { width: 1000, height: 800 };
  const taille = { width: 460, height: 320 };
  assert.deepEqual(bornerPositionBulle({ left: 20, top: 30 }, vue, taille), { left: 20, top: 30 });
  assert.deepEqual(bornerPositionBulle({ left: -50, top: -20 }, vue, taille), { left: 8, top: 8 });
  assert.deepEqual(bornerPositionBulle({ left: 5000, top: 5000 }, vue, taille), { left: 532, top: 472 });
});

test("bornerPositionBulle : repli quand le viewport est plus petit que la bulle", () => {
  assert.deepEqual(
    bornerPositionBulle({ left: 100, top: 100 }, { width: 300, height: 200 }, { width: 460, height: 320 }),
    { left: 8, top: 8 }
  );
});
