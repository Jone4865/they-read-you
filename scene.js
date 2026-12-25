/* The two drawings: the hall seen from the crowd, and the crowd seen from the stage.
   The pictures in window.ART replace them. The virtual crowd never hints at the call. */
(function (root) {
'use strict';
const SKIN = ['#f2c9a5', '#c98d62', '#8a5a3c', '#e8b48c', '#5f3d2a', '#f6d7bd'];
const HAIR = ['#2b1d18', '#11131a', '#6b4128', '#1c1512', '#b98a4a', '#3a2a52'];
const TOP = ['#e9eef2', '#3f8fc4', '#2b3440', '#f3c63a', '#c9d3da', '#e8653f'];
const HAIRS = [
  '<path d="M-56-6C-60-58-30-78 2-78S62-54 56-4C48-30 30-42 0-42S-46-32-56-6Z"/>',
  '<path d="M-58 6C-66-60-30-82 0-82S66-60 58 6C62 40 66 62 56 78L40 74C48 40 50 6 40-26C18-20-18-22-38-34C-50 0-48 42-40 74L-56 78C-66 60-62 38-58 6Z"/>',
  '<path d="M-54-14C-54-60-26-72 0-72S54-60 54-14C50-32 40-44 26-48C8-38-26-36-40-46C-48-40-52-28-54-14Z"/><circle cx="0" cy="-84" r="20"/>',
  '<path d="M-55-8C-70-40-52-74-22-78C-8-92 30-88 40-72C66-62 64-26 55-6C52-28 44-40 30-44C10-40-16-40-34-44C-46-36-52-24-55-8Z"/>',
  '<path d="M-60-26C-58-70-28-80 0-80S58-70 60-26L74-22C76-14 66-12 52-16C20-26-20-26-54-16Z"/>',
  '<path d="M-55 0C-60-56-34-76 0-76S60-56 55 0L46-22C20-30-10-48-14-52C-22-36-40-24-46-20Z"/>'
];
function person(i, x, y, s, hush) {
  const skin = SKIN[i % 6], hair = HAIR[(i * 5 + 1) % 6], top = TOP[(i * 7 + 2) % 6], d = ((i * 37) % 100) / 100;
  return `<g transform="translate(${x} ${y}) scale(${s})"><g class="body" style="--d:-${d}s">
<g class="up" stroke="${top}" stroke-width="34" stroke-linecap="round" fill="none"><path d="M-74 128L-108 20L-84-92M74 128L108 20L84-92"/><g fill="${skin}" stroke="none"><circle cx="-82" cy="-112" r="21"/><circle cx="82" cy="-112" r="21"/></g></g>
<path d="M-104 260C-106 130-70 96 0 94S106 130 104 260Z" fill="${top}"/><path d="M-20 44h40v46C12 106-12 106-20 90Z" fill="${skin}"/><path d="M-20 58C-8 72 8 72 20 58V70C8 82-8 82-20 70Z" fill="#000" opacity=".16"/>
<ellipse cx="-52" cy="4" rx="10" ry="14" fill="${skin}"/><ellipse cx="52" cy="4" rx="10" ry="14" fill="${skin}"/>
<path d="M-51-14C-51-60 51-60 51-14C51 30 30 64 0 64S-51 30-51-14Z" fill="${skin}"/>
<g fill="${hair}">${HAIRS[i % 6]}</g>
<g class="look"><ellipse cx="-20" cy="-2" rx="11" ry="9" fill="#fff"/><ellipse cx="20" cy="-2" rx="11" ry="9" fill="#fff"/><g fill="#1a1a1f" class="pupil"><circle cx="-20" cy="-6" r="5.4"/><circle cx="20" cy="-6" r="5.4"/></g><path d="M-32-22q12-8 24-2M8-24q12-6 24 2" stroke="${hair}" stroke-width="5" fill="none" stroke-linecap="round"/></g>
<path class="shut" d="M-31 0q11-13 22 0M9 0q11-13 22 0" stroke="#1a1a1f" stroke-width="5" fill="none" stroke-linecap="round"/>
<path class="m-wait" d="M-13 32q13 8 26-1" stroke="#7a2f2a" stroke-width="5" fill="none" stroke-linecap="round"/>
<ellipse class="m-hold" cx="0" cy="33" rx="8" ry="6" fill="#5a1e1e"/>
<g class="m-laugh"><path d="M-25 22H25C24 46 12 54 0 54S-24 46-25 22Z" fill="#5a1e1e"/><path d="M-21 22H21V29H-21Z" fill="#fff"/><path d="M-13 47C-6 40 6 40 13 47C8 53-8 53-13 47Z" fill="#e2746a"/></g>
<ellipse class="m-cheer" cx="0" cy="36" rx="15" ry="18" fill="#5a1e1e"/>
${hush ? `<g class="hush"><path d="M58 190C70 120 46 70 14 46" stroke="${top}" stroke-width="32" stroke-linecap="round" fill="none"/><path d="M-26 30C-24 18 20 14 28 26C36 42 22 58 4 56C-14 56-28 46-26 30Z" fill="${skin}"/><path d="M-20 32H8M-18 42H8" stroke="#000" stroke-opacity=".22" stroke-width="3" stroke-linecap="round"/></g>` : ''}
</g></g>`;
}
function crowd() {
  let s = '', i = 0;
  for (let k = 0; k < 9; k++) s += person(i++, 40 + k * 140, 178 + (k % 2) * 16, .74, k % 4 === 1);
  s += '<rect x="-200" y="0" width="1600" height="560" fill="#141a26" opacity=".34"/>';
  for (let k = 0; k < 7; k++) s += person(i++, 30 + k * 190, 330 + (k % 2) * 22, 1.06, k % 3 === 1);
  return `<svg viewBox="0 0 1200 560" preserveAspectRatio="xMidYMax slice"><rect x="-400" y="-400" width="2000" height="1400" fill="#1d2636"/><g class="rig"><path d="M120-400L-60 560H330ZM1080-400L870 560H1260Z" fill="#ffe14d" opacity=".07"/></g>${s}</svg>`;
}
function hall() {
  let heads = '';
  for (let k = 0; k < 8; k++) {
    const x = 20 + k * 166, y = 560 + (k % 3) * 18, s = 1.05 + (k % 2) * .12, col = ['#10151f', '#161c28', '#0d1119'][k % 3];
    heads += `<g transform="translate(${x} ${y}) scale(${s})"><g class="body" style="--d:-${(k * 31 % 100) / 100}s"><path class="up" d="M-62 90L-96-10L-70-96M62 90L96-10L70-96" stroke="${col}" stroke-width="30" stroke-linecap="round" fill="none"/><path d="M-96 230C-98 90-62 64 0 62S98 90 96 230Z" fill="${col}"/><path d="M-46-8C-50-58-24-70 0-70S50-58 46-8C44 30 26 52 0 52S-44 30-46-8Z" fill="${col}"/><path d="M-44-20C-42-58-20-68 0-68S42-58 44-20" stroke="#ffe14d" stroke-opacity=".5" stroke-width="3" fill="none"/></g></g>`;
  }
  return `<svg viewBox="0 0 1200 675" preserveAspectRatio="xMidYMid slice"><rect x="-600" y="-400" width="2400" height="1500" fill="#1d2636"/><path d="M-600 470H1800V1100H-600Z" fill="#141b28"/><path d="M250 330L90 560H1110L950 330Z" fill="#ffe14d" opacity=".08"/><path d="M330 470H870L920 520H280Z" fill="#2a3547"/><path d="M280 520H920V548H280Z" fill="#1a2230"/>
<rect x="262" y="26" width="676" height="326" rx="8" fill="#0b0e15"/><path d="M330 352V470M870 352V470" stroke="#0b0e15" stroke-width="14"/>
<g transform="translate(600 392) scale(.62)"><path d="M-66 210C-70 96-46 66 0 64S70 96 66 210Z" fill="#e9eef2"/><path d="M-36-10C-38-46 38-46 36-10C36 24 22 44 0 44S-36 24-36-10Z" fill="#e8b48c"/><path d="M-40 0C-46-44-20-58 0-58S46-44 40 0C36-18 24-28 0-28S-36-18-40 0Z" fill="#2b1d18"/><path d="M-20 8q8 6 14 0M6 8q8 6 14 0" stroke="#1a1a1f" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M-62 120C-60 150-30 158-14 146M62 120C60 150 30 158 14 146" stroke="#d5dde3" stroke-width="24" stroke-linecap="round" fill="none"/><rect x="-22" y="112" width="44" height="66" rx="7" fill="#10141c"/><circle cx="-20" cy="152" r="12" fill="#e8b48c"/><circle cx="20" cy="152" r="12" fill="#e8b48c"/></g>${heads}</svg>`;
}
/* bundle.py puts the pictures inside dist.html. Opened as index.html, the page takes the same files from art/ */
if (!root.ART) { root.ART = { shake: 'behind-laugh.jpg', arms: 'behind-arms.jpg', fists: 'arms-front.webp', peekCut: 'peek-cut.webp', holdCut: 'hold-cut.webp' };
  for (const k of ['behind', 'wait', 'laugh', 'cheer']) ART[k] = k + '.jpg'; for (const k of ['fan', 'told', 'peek', 'hold']) ART[k] = k + '.webp'; for (const k in ART) ART[k] = 'art/' + ART[k]; }
root.Scene = {
  mount(front, back, cut) {
    const A = root.ART || {};
    front.innerHTML = A.wait ? ['wait', 'laugh', 'cheer'].map(k => `<img class="i-${k}" src="${A[k]}" alt="">`).join('') : crowd();
    cut.innerHTML = (A.wait ? ['wait', 'laugh', 'cheer'].map(k => `<img class="i-${k}" src="${A[k]}" alt="">`).join('') : crowd()) + (A.told ? `<img class="i-told" src="${A.told}" alt=""><b></b>` : '');
    back.innerHTML = A.arms ? [['wait', A.behind], ['cheer', A.arms], ['laugh', A.shake]].map(([k, src]) => `<img class="i-${k}" src="${src}" alt="">`).join('') : A.behind ? `<img src="${A.behind}" alt="">` : hall();
    /* the fan looking over a shoulder, and the fan with folded arms. Each is a small piece laid over the same hall:
       one under the screen, and one cut out along the hair so that the lit screen stays behind the head */
    const pose = (k, src) => src ? `<img class="pose p-${k}" src="${src}" alt="">` : '';
    back.insertAdjacentHTML('beforeend', pose('peek', A.peek) + pose('hold', A.hold));
    if (A.behind && A.fan) {   // the fan stands in front of the screen
      back.parentNode.classList.add('pic');
      back.parentNode.querySelector('.led').insertAdjacentHTML('afterend', `<div class="art fancut" aria-hidden="true"><img class="p-fan" src="${A.fan}" alt="">${pose('peek', A.peekCut)}${pose('hold', A.holdCut)}</div>` + (A.fists ? `<div class="art fists" aria-hidden="true"><img src="${A.fists}" alt=""></div>` : ''));   // raised fists reach over the screen too
    }
  }
};
})(window);
