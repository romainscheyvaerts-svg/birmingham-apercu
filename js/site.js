import { evaluerSalles } from './salles.mjs';
import { verifierDemande, composerDemande } from './demande.mjs';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const nb = (n) => n.toLocaleString('fr-BE');

document.documentElement.classList.add('js');
requestAnimationFrame(() => document.body.classList.add('pret'));

/* Vidéo d'ambiance de l'accueil.
   Jamais chargée si « réduire les animations » ou « économie de données » est demandé :
   la photo d'accueil reste alors seule. Elle n'apparaît (en fondu) qu'une fois la lecture lancée,
   et se met en pause quand l'accueil sort de l'écran. */
const video = $('.accueil-video');
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const economie = navigator.connection?.saveData === true;
function arreterVideo() {
  if (!video) return;
  video.pause();
  video.classList.remove('lit');
}
if (video && !calme.matches && !economie) {
  const portrait = matchMedia('(max-width: 700px) and (orientation: portrait)').matches;
  const base = portrait ? video.dataset.portrait : video.dataset.paysage;
  for (const [ext, type] of [['webm', 'video/webm'], ['mp4', 'video/mp4']]) {
    const source = document.createElement('source');
    source.src = `${base}.${ext}`;
    source.type = type;
    video.append(source);
  }
  video.addEventListener('playing', () => video.classList.add('lit'));
  video.load();
  video.play().catch(() => {});
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      if (calme.matches) return;
      if (e.isIntersecting) video.play().catch(() => {});
      else video.pause();
    }).observe(video);
  }
}
calme.addEventListener?.('change', (e) => { if (e.matches) arreterVideo(); });

/* Menu téléphone */
const menuBouton = $('.menu-bouton');
const menu = $('#menu');
function basculerMenu(ouvrir) {
  menuBouton.setAttribute('aria-expanded', String(ouvrir));
  menuBouton.textContent = ouvrir ? 'Fermer' : 'Menu';
  document.body.classList.toggle('menu-ouvert', ouvrir);
}
function fermerMenu() { basculerMenu(false); }
menuBouton.addEventListener('click', () => basculerMenu(menuBouton.getAttribute('aria-expanded') !== 'true'));
menu.addEventListener('click', (e) => { if (e.target.closest('a')) fermerMenu(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('menu-ouvert')) { fermerMenu(); menuBouton.focus(); } });

/* Trouver ma salle */
const donnees = JSON.parse($('#donnees-salles').textContent);
const champ = $('#invites');
const curseur = $('#invites-curseur');
const resultat = $('#trouver-resultat');
const min = Number(champ.min);
const max = Number(champ.max);

let compteurTouche = false; // le nombre d'invités ne passe au formulaire que si le visiteur l'a réglé

function formuleChoisie() { return $('input[name="formule"]:checked').value; }

function majSalles() {
  let n = Math.round(Number(champ.value));
  if (!Number.isFinite(n) || n < 1) n = min;
  const formule = formuleChoisie();
  const nomFormule = donnees.formules.find((f) => f.id === formule).nom.toLowerCase();
  const r = evaluerSalles(donnees.salles, n, formule);
  for (const s of r) {
    const tuile = $(`.tuile[data-salle="${s.id}"]`);
    tuile.classList.toggle('allumee', s.convient);
    tuile.classList.toggle('eteinte', !s.convient);
    tuile.classList.toggle('conseillee', s.conseillee);
    $('[data-capacite]', tuile).textContent = `${nb(s.capacite)} places en ${nomFormule}`;
  }
  const ok = r.filter((s) => s.convient);
  if (!ok.length) {
    resultat.textContent = `Au-delà de ${nb(Math.max(...r.map((s) => s.capacite)))} invités en ${nomFormule}, appelez l'équipe : une autre disposition est peut-être possible.`;
  } else {
    const c = ok.find((s) => s.conseillee);
    resultat.textContent = `${ok.length === 1 ? 'Une salle convient' : `${ok.length} salles conviennent`} pour ${nb(n)} invités en ${nomFormule}. La plus adaptée\u00a0: ${c.nom}, jusqu'à ${nb(c.capacite)} places.`;
  }
  const formInvites = $('#f-invites');
  if (formInvites) formInvites.placeholder = String(n);
}

function regler(n, source) {
  compteurTouche = true;
  n = Math.max(min, Math.min(max, Math.round(n)));
  if (source !== champ) champ.value = n;
  if (source !== curseur) curseur.value = n;
  majSalles();
}
champ.addEventListener('input', () => {
  const n = Number(champ.value);
  if (Number.isFinite(n) && n >= min && n <= max) { compteurTouche = true; curseur.value = n; majSalles(); }
});
champ.addEventListener('change', () => regler(Number(champ.value) || min));
curseur.addEventListener('input', () => regler(Number(curseur.value), curseur));
$$('.compteur-pas').forEach((b) => b.addEventListener('click', () => regler(Number(champ.value) + Number(b.dataset.pas))));
$$('input[name="formule"]').forEach((r) => r.addEventListener('change', majSalles));
majSalles();

/* Liens qui pré-remplissent la demande */
document.addEventListener('click', (e) => {
  const lien = e.target.closest('a[href="#devis"]');
  if (!lien) return;
  if (lien.dataset.salle) $('#f-salle').value = lien.dataset.salle;
  const objet = lien.dataset.objet || (lien.closest('.accueil-actions') ? 'devis' : null);
  if (objet) $(`input[name="objet"][value="${objet}"]`).checked = true;
  if (compteurTouche && !$('#f-invites').value) $('#f-invites').value = champ.value;
});
// Les tuiles de « Trouver ma salle » mènent à la salle ; on garde le nombre d'invités pour le formulaire.
$$('.tuile a').forEach((a) => a.addEventListener('click', () => { if (compteurTouche && !$('#f-invites').value) $('#f-invites').value = champ.value; }));

/* Galerie : filtres et visionneuse */
const items = $$('.mosaique-item');
$$('.filtre').forEach((b) => b.addEventListener('click', () => {
  $$('.filtre').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  const t = b.dataset.theme;
  items.forEach((it) => { it.hidden = t !== 'tout' && it.dataset.theme !== t; });
}));

const vis = $('#visionneuse');
const visImg = $('#visionneuse-img');
const visWebp = $('#visionneuse-webp');
const visLegende = $('#visionneuse-legende');
let courant = 0;
let declencheur = null;
const visibles = () => items.filter((it) => !it.hidden);

function montrer(i) {
  const liste = visibles();
  courant = (i + liste.length) % liste.length;
  const bouton = $('.mosaique-bouton', liste[courant]);
  const alt = $('img', bouton).alt;
  visWebp.srcset = bouton.dataset.grand;
  visImg.src = bouton.dataset.grandJpg;
  visImg.alt = alt;
  visLegende.textContent = `${alt} (${courant + 1} sur ${liste.length})`;
}
items.forEach((it) => $('.mosaique-bouton', it).addEventListener('click', (e) => {
  declencheur = e.currentTarget;
  montrer(visibles().indexOf(it));
  vis.showModal();
}));
$('.visionneuse-prec').addEventListener('click', () => montrer(courant - 1));
$('.visionneuse-suiv').addEventListener('click', () => montrer(courant + 1));
$('.visionneuse-fermer').addEventListener('click', () => vis.close());
vis.addEventListener('click', (e) => { if (e.target === vis) vis.close(); });
vis.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') montrer(courant - 1);
  if (e.key === 'ArrowRight') montrer(courant + 1);
});
vis.addEventListener('close', () => declencheur?.focus());

/* Carte chargée à la demande */
$('#carte-bouton').addEventListener('click', () => {
  const carte = $('#carte');
  const f = document.createElement('iframe');
  f.src = carte.dataset.src;
  f.title = 'Carte : Rue de Birmingham 112, 1070 Anderlecht';
  f.loading = 'lazy';
  f.referrerPolicy = 'no-referrer';
  carte.replaceChildren(f);
  carte.classList.add('carte--chargee');
});

/* Formulaire : prépare un e-mail dans la messagerie du visiteur */
const email = JSON.parse($('#donnees-contact').textContent).email;
const form = $('#formulaire');
const erreur = $('#formulaire-erreur');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(form);
  const demande = {
    objet: f.get('objet'), type: f.get('type'), date: f.get('date'), invites: f.get('invites'),
    salle: f.get('salle') ? $('#f-salle').selectedOptions[0].textContent : '',
    services: f.getAll('services'), message: f.get('message'), nom: f.get('nom'), tel: f.get('tel'),
    email: f.get('email'), accord: Boolean(f.get('accord')),
  };
  const champs = { nom: '#f-nom', email: '#f-email', accord: '#f-accord' };
  const manques = verifierDemande(demande);
  $$('[aria-invalid]', form).forEach((x) => x.removeAttribute('aria-invalid'));
  if (manques.length) {
    erreur.textContent = `Il manque ${manques.map((m) => m.texte).join(', ')}.`;
    manques.forEach((m) => $(champs[m.champ]).setAttribute('aria-invalid', 'true'));
    $(champs[manques[0].champ]).focus();
    return;
  }
  erreur.textContent = '';
  const { url } = composerDemande(demande, email);
  form.dataset.dernierEnvoi = url; // trace pour les vérifications automatiques
  window.location.href = url;
});
