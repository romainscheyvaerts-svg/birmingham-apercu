// Demande de devis ou de visite : vérification et rédaction de l'e-mail (lien mailto).
// Partagé par le navigateur (src/js/site.js) et par les tests (tests/demande.test.mjs).

export function verifierDemande(d) {
  const manques = [];
  if (!String(d.nom || '').trim()) manques.push({ champ: 'nom', texte: 'votre nom' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(d.email || '').trim())) manques.push({ champ: 'email', texte: 'une adresse e-mail valide' });
  if (!d.accord) manques.push({ champ: 'accord', texte: 'votre accord pour le traitement de la demande' });
  return manques;
}

function dateLongue(iso) {
  if (!iso) return '';
  return new Date(`${iso}T12:00:00`).toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function composerDemande(d, destinataire) {
  const objet = d.objet === 'visite' ? 'Demande de visite' : 'Demande de devis';
  const date = dateLongue(d.date);
  const sujet = `${objet} : ${d.type}${date ? ` le ${date}` : ''}`;
  const lignes = [
    `${objet} : ${d.type}`,
    '',
    `Date souhaitée : ${date || 'à définir'}`,
    `Nombre d'invités : ${d.invites || 'à définir'}`,
    `Salle : ${d.salle || 'je ne sais pas encore'}`,
    `Services : ${(d.services || []).join(', ') || 'aucun pour l\'instant'}`,
    '',
    String(d.message || '').trim(),
    '',
    String(d.nom || '').trim(),
    d.tel ? `Tél. : ${String(d.tel).trim()}` : '',
    String(d.email || '').trim(),
  ];
  const corps = lignes
    .filter((l, i, a) => !(l === '' && (i === 0 || a[i - 1] === '')))
    .join('\n')
    .trim();
  const url = `mailto:${destinataire}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(corps)}`;
  return { sujet, corps, url };
}
