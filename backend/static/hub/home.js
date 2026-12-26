// How long until the next truck leaves. The time itself is already on the page, so this is only an extra.
const wait = document.querySelector('[data-leaves]'), bn = document.documentElement.lang === 'bn';
const bangla = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
const tick = () => {
  const left = Math.ceil((new Date(wait.dataset.leaves) - Date.now()) / 60000), h = Math.floor(left / 60), m = left % 60;
  wait.hidden = left <= 0;
  wait.textContent = bn ? `ছাড়তে ${h ? `${bangla(h)} ঘণ্টা ` : ''}${bangla(m)} মিনিট বাকি` : `Leaves in ${h ? `${h} h ` : ''}${m} min`;
};
if (wait) { tick(); setInterval(tick, 20000); }
