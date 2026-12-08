'use strict';

/* LuCash, deel 5 van 10: Het slot met pincode en Face ID. */


/* ---------- Slot op de app ----------
   Een pincode (en als je wilt Face ID) bij het openen. Het slot is een
   gordijn voor meekijkers: het houdt iemand tegen die je telefoon even
   vasthoudt. De pincode zelf wordt niet bewaard, alleen een afdruk ervan. */

const SLOT_VLAG = 'lucash-slot';
const slotScherm = document.getElementById('slot');
let uitBeeldSinds = 0;

function slotInstelling() {
  try {
    return JSON.parse(localStorage.getItem(SLOT_VLAG) || 'null');
  } catch (fout) {
    return null;
  }
}

async function afdrukVan(pincode, zout) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(zout + ':' + pincode));
  return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function toonSlot() {
  const instelling = slotInstelling();
  if (!instelling || !slotScherm) return;
  if (dialoog.open) dialoog.close();
  slotScherm.hidden = false;
  slotScherm.querySelector('#slot-fout').textContent = '';
  slotScherm.querySelector('#slot-faceid').hidden = !instelling.faceId;
  const veld = slotScherm.querySelector('#slot-pin');
  veld.value = '';
  veld.focus();
}

function ontgrendel() {
  slotScherm.hidden = true;
  slotScherm.querySelector('#slot-pin').value = '';
}

async function probeerPincode() {
  const instelling = slotInstelling();
  const veld = slotScherm.querySelector('#slot-pin');
  if (!instelling) { ontgrendel(); return; }
  if ((await afdrukVan(veld.value, instelling.zout)) === instelling.afdruk) {
    ontgrendel();
  } else {
    veld.value = '';
    slotScherm.querySelector('#slot-fout').textContent = 'Die pincode klopt niet.';
  }
}

async function probeerFaceId() {
  const instelling = slotInstelling();
  if (!instelling || !instelling.faceId) return;
  try {
    await navigator.credentials.get({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      allowCredentials: [{ type: 'public-key', id: base64NaarBytes(instelling.faceId) }],
      userVerification: 'required',
      timeout: 60000
    } });
    ontgrendel();
  } catch (fout) {
    slotScherm.querySelector('#slot-fout').textContent = 'Face ID is niet gelukt. Gebruik je pincode.';
  }
}

// Pincode vergeten: met je herstelcode haal je het slot eraf.
function pincodeVergeten() {
  const code = koppelcode() + onthouden(GEHEIM_VLAG);
  if (code.length !== 64) {
    slotScherm.querySelector('#slot-fout').textContent = 'Zonder herstelcode kan het slot er niet af.';
    return;
  }
  const invoer = (prompt('Plak hier je herstelcode om het slot te verwijderen.') || '').replace(/\s+/g, '').toLowerCase();
  if (!invoer) return;
  if (invoer === code) {
    localStorage.removeItem(SLOT_VLAG);
    ontgrendel();
    teken();
    toonMelding('Het slot is verwijderd. Stel bij Meer een nieuwe pincode in.');
  } else {
    slotScherm.querySelector('#slot-fout').textContent = 'Die herstelcode klopt niet.';
  }
}

function slotKaart() {
  const instelling = slotInstelling();
  if (!instelling) {
    return `
      <section class="kaart">
        <h2>Slot</h2>
        <p class="zacht">Vraag om een pincode bij het openen van LuCash, zodat niemand zomaar je uitgaven en uren ziet.</p>
        <button class="knop" data-actie="slot-zet">Pincode instellen</button>
      </section>`;
  }
  const kanFaceId = 'PublicKeyCredential' in window;
  return `
    <section class="kaart">
      <h2>Slot</h2>
      <p class="zacht">LuCash vraagt om je pincode bij het openen en als je langer dan een halve minuut weg bent geweest. Vergeet je hem, dan haal je het slot eraf met je herstelcode.</p>
      <button class="knop" data-actie="slot-zet">Pincode wijzigen</button>
      ${kanFaceId ? `<button class="knop" data-actie="slot-faceid">${instelling.faceId ? 'Face ID uitzetten' : 'Face ID aanzetten'}</button>` : ''}
      <button class="knop gevaar" data-actie="slot-weg">Slot verwijderen</button>
    </section>`;
}

function vensterPincode() {
  const html = `
    <h2>Pincode instellen</h2>
    <div class="velden-duo">
      <label>Pincode
        <input name="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="4 tot 6 cijfers">
      </label>
      <label>Nog een keer
        <input name="pin2" type="password" inputmode="numeric" autocomplete="off" maxlength="6">
      </label>
    </div>
    <p class="hulp">Bewaar eerst je herstelcode (bij Back-up). Daarmee kom je er weer in als je de pincode vergeet.</p>`;
  const formulier = openVenster(html, velden => {
    if (!/^\d{4,6}$/.test(velden.pin)) return 'Kies een pincode van 4 tot 6 cijfers.';
    if (velden.pin !== velden.pin2) return 'De twee pincodes zijn niet hetzelfde.';
    const pincode = velden.pin;
    return async () => {
      const oud = slotInstelling() || {};
      const zout = willekeurig(8);
      localStorage.setItem(SLOT_VLAG, JSON.stringify({ zout: zout, afdruk: await afdrukVan(pincode, zout), faceId: oud.faceId || '' }));
      teken();
      toonMelding('De pincode is ingesteld.');
    };
  });
  formulier.elements.pin.focus();
}

async function wisselFaceId() {
  const instelling = slotInstelling();
  if (!instelling) return;
  if (instelling.faceId) {
    instelling.faceId = '';
    localStorage.setItem(SLOT_VLAG, JSON.stringify(instelling));
    teken();
    toonMelding('Face ID staat uit.');
    return;
  }
  try {
    const sleutel = await navigator.credentials.create({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'LuCash' },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'LuCash', displayName: 'LuCash' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
      timeout: 60000
    } });
    instelling.faceId = bytesNaarBase64(new Uint8Array(sleutel.rawId));
    localStorage.setItem(SLOT_VLAG, JSON.stringify(instelling));
    teken();
    toonMelding('Face ID staat aan.');
  } catch (fout) {
    toonMelding('Face ID aanzetten is niet gelukt. Je pincode werkt gewoon.', 'let-op');
  }
}

function verwijderSlot() {
  if (!confirm('Het slot verwijderen? LuCash opent daarna zonder pincode.')) return;
  localStorage.removeItem(SLOT_VLAG);
  teken();
  toonMelding('Het slot is verwijderd.');
}

if (slotScherm) {
  slotScherm.querySelector('form').addEventListener('submit', gebeurtenis => {
    gebeurtenis.preventDefault();
    probeerPincode();
  });
  slotScherm.querySelector('#slot-faceid').addEventListener('click', () => probeerFaceId());
  slotScherm.querySelector('#slot-vergeten').addEventListener('click', () => pincodeVergeten());
  // Ben je langer dan een halve minuut weg geweest, dan gaat het slot er weer op.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      uitBeeldSinds = Date.now();
    } else if (uitBeeldSinds && Date.now() - uitBeeldSinds > 30000) {
      toonSlot();
    }
  });
}
