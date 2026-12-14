// Logique de « Trouver ma salle » : quelles salles accueillent N invités dans une formule donnée.
// Partagée par le navigateur (src/js/site.js) et par les tests (tests/salles.test.mjs).

export function evaluerSalles(salles, invites, formule) {
  if (!Number.isFinite(invites) || invites < 1) {
    throw new Error(`Nombre d'invités invalide : ${invites}`);
  }
  if (!salles.every((s) => Number.isFinite(s.capacites?.[formule]))) {
    throw new Error(`Formule inconnue : ${formule}`);
  }
  const resultat = salles.map((s) => ({
    id: s.id,
    nom: s.nom,
    capacite: s.capacites[formule],
    convient: s.capacites[formule] >= invites,
    conseillee: false,
  }));
  const candidates = resultat.filter((s) => s.convient);
  if (candidates.length) {
    candidates.reduce((a, b) => (b.capacite < a.capacite ? b : a)).conseillee = true;
  }
  return resultat;
}

export function bornesInvites(salles, invitesMin) {
  const max = Math.max(...salles.flatMap((s) => Object.values(s.capacites)));
  return { min: invitesMin, max };
}
