const API_URL = 'https://script.google.com/macros/s/AKfycbwBs_jD4j9wPRMTcaAbB9ANhoVUmuvnQegqDSOvU58a/dev';

let state = {
  catalogue: [],
  etapes: [],
  adresses: [],
  logistique: [],
  tickets: [],
  checklists: [],
  unlock: false,
  planB: false,
  variante: 'ALL',
  selectedVoyage: 'algarve-alentejo-7j',
  expenses: JSON.parse(localStorage.getItem('voya_expenses') || '[]'),
  votes: JSON.parse(localStorage.getItem('voya_votes') || '{}')
};

let map, markersLayer;

const DEMO_FALLBACK = {
  unlock: false,
  catalogue: [
    { id_voyage: 'algarve-alentejo-7j', titre: 'Algarve Sauvage & Alentejo en Van', pays: 'Portugal', format: 'Roadtrip', mood_tags: 'Vanlife, Nature, Manger local, Budget systeme D', duree_jours: 7, mois_ideaux: 'Avril-Juin, Sept-Oct', budget_eco_eur: 390, budget_equilibre_eur: 620, budget_plaisir_eur: 980, resume_editorial: 'Falaises ocre, tascas familiales et nuits face à l’Atlantique loin des resorts.', image_arche_url: 'https://images.unsplash.com/photo-1555881400-74d7acaacd8b?w=800', prix_pack_eur: 12, lien_paiement_stripe: '#stripe' }
  ],
  etapes: [
    { id_voyage: 'algarve-alentejo-7j', jour_num: 1, heure_conseil: '09:00', titre_etape: 'Cap Saint-Vincent & Falaises de Sagres', recit_routard: 'Arrivez tôt avant les bus. Vent fort mais panorama fou sur l’Atlantique.', variante: 'Classique', categorie: 'Spot_Panorama', plan_b_meteo: 'Oui', titre_plan_b: 'Musée Maritime & Café Vila do Bispo', recit_plan_b: 'Chocolat chaud et histoire des navigateurs à l’abri.', lat: 37.0226, lng: -8.9965, distance_km: 12, duree_route_min: 20, info_parking_van: 'Grand parking gratuit gravier à 400m du phare', astuce_terrain: 'Prendre un coupe-vent même en plein été', piege_a_eviter: 'Ne pas acheter les pulls souvenirs hors de prix sur le parking', acces_niveau: 'Gratuit' },
    { id_voyage: 'algarve-alentejo-7j', jour_num: 2, heure_conseil: '08:30', titre_etape: 'Praia da Bordeira & Piste côtière', acces_niveau: 'Premium', locked: true, categorie: 'Parking_Van' }
  ],
  adresses: [
    { id_voyage: 'algarve-alentejo-7j', nom: 'Tasca do Zé', type: 'Resto_Local', budget_symbole: '€', specialite: 'Sardines grillées & vin verde', astuce_resa: 'Venir avant 12h30', coup_de_coeur: 'Oui', acces_niveau: 'Gratuit' }
  ],
  logistique: [
    { id_voyage: 'algarve-alentejo-7j', categorie: 'Peages_ZFE', titre: 'Péages électroniques A22', detail: 'Pas de barrières sur l’A22 : activez EasyToll à la frontière avec votre CB.', criticite: 'Haute', phrase_fr: 'L\'addition s\'il vous plaît', phrase_locale: 'A conta, por favor', phonetique: 'a kon-ta pour fa-vor' }
  ],
  tickets: [
    { id_voyage: 'algarve-alentejo-7j', mode: 'Systeme_D', poste: 'Van & Essence', detail_reel: 'Partagé à 3 potes', montant_eur: 180 },
    { id_voyage: 'algarve-alentejo-7j', mode: 'Equilibre', poste: 'Restos & Tascas', detail_reel: '1 resto/jour + pique-nique', montant_eur: 210 }
  ],
  checklists: [
    { id_voyage: 'algarve-alentejo-7j', categorie: 'Roadtrip_Van', element: 'Lampe frontale + batterie externe', obligatoire: 'Oui' }
  ]
};

async function init() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  const savedCode = localStorage.getItem('voya_access_code') || '';
  await loadData(savedCode);
  renderCatalogue();
  renderTrip();
  renderOffline();
  renderSplitwise();
}

async function loadData(code = '') {
  if (!API_URL || API_URL.includes('COLLEZ_ICI')) {
    Object.assign(state, DEMO_FALLBACK);
    if (code.toUpperCase() === 'VOYA-DEMO-2027') state.unlock = true;
    return;
  }
  try {
    const url = `${API_URL}?voyage=${state.selectedVoyage}${code ? '&code=' + encodeURIComponent(code) : ''}`;
    const res = await fetch(url);
    const data = await res.json();
    state.catalogue = data.catalogue || [];
    state.etapes = data.etapes || [];
    state.adresses = data.adresses || [];
    state.logistique = data.logistique || [];
    state.tickets = data.tickets || [];
    state.checklists = data.checklists || [];
    state.unlock = !!data.unlock;
  } catch (e) {
    Object.assign(state, DEMO_FALLBACK);
  }
}

function showView(name) {
  ['explore', 'trip', 'group', 'offline'].forEach(v => {
    document.getElementById(`view-${v}`).classList.toggle('hidden', v !== name);
  });
  if (name === 'trip') setTimeout(() => { initMap(); }, 100);
}

function toggleDarkMode() { document.body.classList.toggle('dark-mode'); }

function filterMood(mood, btn) {
  document.querySelectorAll('#mood-filters .pill').forEach(p => p.classList.remove('active'));
  btn.classList.add('active');
  renderCatalogue(mood);
}

function renderCatalogue(mood = 'ALL') {
  const grid = document.getElementById('catalogue-grid');
  const items = state.catalogue.filter(v => mood === 'ALL' || (v.mood_tags || '').includes(mood));
  grid.innerHTML = items.map(v => `
    <div class="card">
      <img src="${v.image_arche_url || 'https://images.unsplash.com/photo-1555881400-74d7acaacd8b?w=800'}" class="arche-img" alt="${v.titre}" />
      <span class="stamp">${v.format} • ${v.duree_jours}j</span>
      <h3 class="serif" style="margin:0.5rem 0;">${v.titre}</h3>
      <p style="font-size:0.9rem; color:var(--ink-muted);">${v.resume_editorial}</p>
      <p class="mono" style="font-size:0.8rem; margin:0.6rem 0;">💸 Éco ${v.budget_eco_eur}€ • Équilibré ${v.budget_equilibre_eur}€</p>
      <button class="btn btn-primary" onclick="openVoyage('${v.id_voyage}')">Ouvrir le carnet</button>
    </div>
  `).join('');
}

function openVoyage(id) {
  state.selectedVoyage = id;
  renderTrip();
  showView('trip');
}

function setVariante(v, btn) {
  state.variante = v;
  document.querySelectorAll('#variante-pills .pill').forEach(p => p.classList.remove('active'));
  btn.classList.add('active');
  renderTrip();
}

function togglePlanB() {
  state.planB = !state.planB;
  document.getElementById('btn-plan-b').textContent = state.planB ? '☀️ Revenir au Plan A' : '☔ Activer Plan B Météo';
  renderTrip();
}

function renderTrip() {
  const voyage = state.catalogue.find(v => v.id_voyage === state.selectedVoyage) || state.catalogue[0];
  if (voyage) {
    document.getElementById('trip-title').textContent = voyage.titre;
    document.getElementById('trip-badge').textContent = `${voyage.pays} • ${voyage.mois_ideaux || ''}`;
  }

  const steps = state.etapes.filter(e =>
    e.id_voyage === state.selectedVoyage &&
    (state.variante === 'ALL' || !e.variante || e.variante === state.variante)
  );

  const container = document.getElementById('steps-container');
  let paywallShown = false;

  container.innerHTML = steps.map((s, idx) => {
    if (s.locked && !state.unlock) {
      if (paywallShown) return '';
      paywallShown = true;
      return `
        <div class="locked-box">
          <span class="stamp alert">Contenu Premium Verrouillé</span>
          <h3 class="serif" style="margin:0.75rem 0;">Débloquez les Jours 2 à 7 + Parkings Van Secrets</h3>
          <p style="font-size:0.9rem; color:var(--ink-muted); margin-bottom:1rem;">Inclut le mode hors-ligne complet, les adresses cachées et le Pack Groupe.</p>
          <div style="display:flex; gap:0.5rem; justify-content:center; flex-wrap:wrap;">
            <a href="${voyage?.lien_paiement_stripe || '#'}" target="_blank" class="btn btn-primary">Débloquer ce guide (${voyage?.prix_pack_eur || 12} €)</a>
            <input type="text" id="unlock-code-input" class="input-text" placeholder="Code (ex: VOYA-DEMO-2027)" />
            <button class="btn btn-pine" onclick="unlockWithCode()">Valider le code</button>
          </div>
        </div>
      `;
    }
    const usePlanB = state.planB && s.plan_b_meteo === 'Oui' && s.titre_plan_b;
    const voteVal = state.votes[`step_${idx}`] || '';
    return `
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap;">
          <span class="mono" style="font-weight:700;">JOUR ${s.jour_num} • ${s.heure_conseil || ''}</span>
          <span class="stamp">${s.categorie}</span>
        </div>
        <h4 class="serif" style="font-size:1.3rem; margin:0.4rem 0;">${usePlanB ? '☔ ' + s.titre_plan_b : s.titre_etape}</h4>
        <p>${usePlanB ? s.recit_plan_b : (s.recit_routard || '')}</p>
        ${s.info_parking_van ? `<p class="mono" style="font-size:0.8rem; margin-top:0.5rem;">🚐 Van : ${s.info_parking_van}</p>` : ''}
        ${s.piege_a_eviter ? `<p style="color:var(--terracotta); font-size:0.85rem; margin-top:0.3rem;">⚠️ Piège : ${s.piege_a_eviter}</p>` : ''}
        <div style="margin-top:0.75rem; display:flex; gap:0.4rem;">
          <button class="pill ${voteVal==='Oui'?'active':''}" onclick="voteStep('step_${idx}','Oui')">👍 Oui</button>
          <button class="pill ${voteVal==='Bof'?'active':''}" onclick="voteStep('step_${idx}','Bof')">😐 Bof</button>
          <button class="pill ${voteVal==='Non'?'active':''}" onclick="voteStep('step_${idx}','Non')">👎 Non</button>
        </div>
      </div>
    `;
  }).join('');

  const grouped = {};
  state.tickets.filter(t => t.id_voyage === state.selectedVoyage).forEach(t => {
    grouped[t.mode] = (grouped[t.mode] || 0) + Number(t.montant_eur || 0);
  });
  document.getElementById('tickets-container').innerHTML = Object.entries(grouped).map(([mode, total]) => `
    <div class="card">
      <span class="stamp">${mode}</span>
      <p class="mono" style="font-size:1.6rem; font-weight:700; margin-top:0.5rem;">${total} €</p>
    </div>
  `).join('');

  document.getElementById('addresses-container').innerHTML = state.adresses
    .filter(a => a.id_voyage === state.selectedVoyage)
    .map(a => `
      <div class="card">
        <span class="stamp">${a.type} • ${a.budget_symbole}</span>
        <h4 class="serif" style="margin:0.4rem 0;">${a.nom} ${a.coup_de_coeur === 'Oui' ? '💚' : ''}</h4>
        <p style="font-size:0.9rem;">${a.specialite}</p>
        <p class="hand">${a.astuce_resa || ''}</p>
      </div>
    `).join('');
}

async function unlockWithCode() {
  const code = document.getElementById('unlock-code-input').value.trim();
  if (!code) return;
  localStorage.setItem('voya_access_code', code);
  await loadData(code);
  if (state.unlock) {
    alert('Carnet débloqué ! Bon voyage.');
    renderTrip();
  } else {
    alert('Code invalide ou expiré.');
  }
}

function initMap() {
  if (!map) {
    map = L.map('map').setView([37.02, -8.99], 9);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(map);
    markersLayer = L.layerGroup().addTo(map);
  }
  map.invalidateSize();
  markersLayer.clearLayers();
  const pts = [];
  state.etapes.filter(e => e.id_voyage === state.selectedVoyage && e.lat && e.lng && (!e.locked || state.unlock)).forEach(e => {
    const latlng = [Number(e.lat), Number(e.lng)];
    pts.push(latlng);
    L.marker(latlng).bindPopup(`<b>J${e.jour_num} — ${e.titre_etape}</b>`).addTo(markersLayer);
  });
  if (pts.length) {
    L.polyline(pts, { color: '#D95334', weight: 3, dashArray: '6,6' }).addTo(markersLayer);
    map.fitBounds(pts, { padding: [30, 30] });
  }
}

function voteStep(key, val) {
  state.votes[key] = val;
  localStorage.setItem('voya_votes', JSON.stringify(state.votes));
  renderTrip();
}

function addExpense(e) {
  e.preventDefault();
  state.expenses.push({
    payer: document.getElementById('exp-payer').value.trim(),
    label: document.getElementById('exp-label').value.trim(),
    amount: Number(document.getElementById('exp-amount').value)
  });
  localStorage.setItem('voya_expenses', JSON.stringify(state.expenses));
  e.target.reset();
  renderSplitwise();
}

function renderSplitwise() {
  const el = document.getElementById('splitwise-summary');
  if (!state.expenses.length) { el.innerHTML = '<p style="color:var(--ink-muted);">Aucune dépense enregistrée.</p>'; return; }
  const totals = {};
  let sum = 0;
  state.expenses.forEach(x => { totals[x.payer] = (totals[x.payer] || 0) + x.amount; sum += x.amount; });
  const people = Object.keys(totals);
  const avg = sum / people.length;
  el.innerHTML = `<p class="mono">Total groupe : <b>${sum.toFixed(2)} €</b> (${avg.toFixed(2)} €/pers)</p>` +
    people.map(p => {
      const diff = totals[p] - avg;
      return `<p>${p} : ${diff >= 0 ? 'doit recevoir +' + diff.toFixed(2) + ' €' : 'doit payer ' + Math.abs(diff).toFixed(2) + ' €'}</p>`;
    }).join('');
}

function renderOffline() {
  document.getElementById('offline-logistics').innerHTML = state.logistique.map(l => `
    <div class="card">
      <span class="stamp ${l.criticite==='Haute'?'alert':''}">${l.categorie}</span>
      <h4 class="serif" style="margin:0.4rem 0;">${l.titre}</h4>
      <p style="font-size:0.9rem;">${l.detail}</p>
      ${l.phrase_locale ? `<p class="mono" style="font-size:0.8rem; margin-top:0.5rem;">🗣️ "${l.phrase_locale}" (${l.phonetique})</p>` : ''}
    </div>
  `).join('');

  document.getElementById('offline-checklist').innerHTML = state.checklists.map((c, i) => `
    <label style="display:block; margin-bottom:0.4rem; cursor:pointer;">
      <input type="checkbox" /> <b>[${c.categorie}]</b> ${c.element}
    </label>
  `).join('');
}

async function submitLead(e) {
  e.preventDefault();
  const email = document.getElementById('lead-email').value.trim();
  if (API_URL && !API_URL.includes('COLLEZ_ICI')) {
    await fetch(API_URL, { method: 'POST', body: JSON.stringify({ email, type_action: 'Lead_Gratuit', source_voyage: state.selectedVoyage }) });
  }
  alert('Check-list envoyée ! Merci.');
  e.target.reset();
}

function exportGroupData() {
  const blob = new Blob([JSON.stringify({ expenses: state.expenses, votes: state.votes })], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'voya-groupe.json'; a.click();
}

function importGroupData() {
  const raw = prompt('Collez le contenu JSON partagé par votre ami :');
  if (!raw) return;
  const parsed = JSON.parse(raw);
  state.expenses = parsed.expenses || [];
  state.votes = parsed.votes || {};
  localStorage.setItem('voya_expenses', JSON.stringify(state.expenses));
  localStorage.setItem('voya_votes', JSON.stringify(state.votes));
  renderSplitwise(); renderTrip();
}

function openWrapped() {
  alert('✨ Travel Wrapped : 7 jours • Algarve & Alentejo • 3 potes • Tampon débloqué !');
}

init();
