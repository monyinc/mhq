// Guess my order, from a link: what somebody ranked, out of order, for a
// friend to put in the order they think it was in. Nothing is kept here but
// that this one has been played, on the phone it was played on.
(() => {
  const LIVE = false; // whether Sorter is on the App Store yet
  const local = /^(localhost|127\.|.*\.local$)/.test(location.hostname);
  const at = local ? `http://${location.hostname}:8790` : 'https://sorter-production-3dea2d80.up.railway.app';
  const code = decodeURIComponent(location.search.slice(1)).match(/^[\w-]{6,20}/)?.[0];
  const page = document.getElementById('page'), mark = page.querySelector('.mark');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, wait = (ms) => new Promise((r) => setTimeout(r, still ? 0 : ms));
  const el = (tag, className, text) => { const e = document.createElement(tag); if (className) e.className = className; if (text != null) e.textContent = text; return e; };
  const nth = (n) => `${n}${[, 'st', 'nd', 'rd'][n % 100 >> 3 ^ 1 && n % 10] || 'th'}`;
  const ask = async (method, body) => {
    const r = await fetch(`${at}/rounds/${code}`, { method, body: body && JSON.stringify(body) }).catch(() => null);
    if (!r) throw new Error('That did not go through. Check your connection and try again.');
    const said = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(said.error || 'Something went wrong. Try again in a moment.');
    return said;
  };
  const only = (...words) => { const m = el('div', 'middle'); m.append(...words); page.replaceChildren(mark, m); };
  const verdict = (share) => share === 1 ? 'You read their mind' : share >= 0.8 ? 'You really know them' : share >= 0.6 ? 'Not bad at all' : share >= 0.4 ? 'You were guessing' : 'Have you two met?';

  const play = (round) => {
    const { name, title, things } = round, chosen = [];
    const who = el('p', 'who'), how = el('p', 'quiet how'), list = el('ol'), foot = el('div', 'foot'), you = el('input'), go = el('button', '', 'See how you did');
    who.append(el('b', '', name), ' put these in order');
    you.placeholder = 'Your name'; you.maxLength = 24; you.autocomplete = 'given-name'; you.setAttribute('aria-label', 'Your name');
    try { you.value = localStorage.getItem('sorter-name') || ''; } catch { /* kept nowhere, then */ }
    const rows = new Map(things.map((t) => {
      const row = el('li'); row.tabIndex = 0; row.setAttribute('role', 'button'); row.append(el('span', 'n'), el('span', 'name', t.name)); list.append(row);
      const press = () => {
        // Pressed again, it and whatever came after it are taken back.
        const i = chosen.indexOf(t.id);
        if (i >= 0) chosen.splice(i); else chosen.push(t.id);
        if (chosen.length === things.length - 1 && i < 0) chosen.push(things.find((x) => !chosen.includes(x.id)).id);
        navigator.vibrate?.(8); draw();
      };
      row.onclick = press; row.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(); } };
      return [t.id, row];
    }));
    const draw = () => {
      for (const t of things) { const i = chosen.indexOf(t.id); rows.get(t.id).firstChild.textContent = i < 0 ? '' : i + 1; rows.get(t.id).setAttribute('aria-label', i < 0 ? t.name : `${i + 1}, ${t.name}`); }
      how.textContent = !chosen.length ? `What did ${name} put first?` : chosen.length < things.length ? 'And then?' : 'Sure? Tap one to take it back.';
      foot.hidden = chosen.length < things.length; go.disabled = !you.value.trim();
    };
    you.oninput = draw; you.onkeydown = (e) => { if (e.key === 'Enter' && !go.disabled) go.click(); };
    go.onclick = async () => {
      go.disabled = true; go.textContent = 'Checking';
      try {
        const told = await ask('POST', { name: you.value.trim(), order: chosen });
        const kept = { ...told, said: chosen };
        try { localStorage.setItem('sorter-name', you.value.trim()); localStorage.setItem(`round-${code}`, JSON.stringify(kept)); } catch { /* as above */ }
        reveal(round, kept, true);
      } catch (e) { how.textContent = e.message; go.textContent = 'See how you did'; go.disabled = false; }
    };
    const told = el('p', 'quiet small'), policy = el('a', '', 'Privacy');
    policy.href = '../privacy/'; told.append(`${name} sees your name and how you did. `, policy);
    foot.append(you, go, told); page.replaceChildren(mark, who, el('h1', '', title), how, list, foot); draw();
  };

  /// The real order, from the last of it up, with where each was said to be.
  const reveal = async (round, told, slowly) => {
    const named = new Map(round.things.map((t) => [t.id, t.name])), list = el('ol'), score = el('p', 'score'), says = el('p', 'verdict', ''), foot = el('div', 'foot');
    const number = document.createTextNode('0'); score.append(number, el('small', '', ` of ${told.of}`));
    // What each place came to, as the server has it: things thrown together
    // share their places, and any of those is right.
    const worth = (i) => told.each?.[i] ?? Math.max(0, 2 - Math.abs(told.said.indexOf(told.order[i]) - i));
    const rows = told.order.map((id, i) => {
      const said = told.said.indexOf(id), right = worth(i) === 2, row = el('li', right ? 'right out' : 'out');
      row.append(el('span', 'n', i + 1), el('span', 'name', named.get(id)), el('span', 'said', right ? 'You got it' : `You said ${nth(said + 1)}`)); list.append(row); return row;
    });
    const who = el('p', 'who'); who.append(el('b', '', `${round.name}’s`), ' real order');
    page.replaceChildren(mark, who, el('h1', '', round.title), score, says, list, foot); scrollTo(0, 0);
    let sum = 0;
    for (let i = rows.length - 1; i >= 0; i--) {
      if (slowly) await wait(i === rows.length - 1 ? 500 : i === 0 ? 1100 : 750);
      rows[i].classList.remove('out'); sum += worth(i); number.data = sum; if (slowly) navigator.vibrate?.(rows[i].classList.contains('right') ? 22 : 8);
    }
    if (slowly) await wait(500);
    says.textContent = verdict(told.score / told.of);
    if (LIVE) { const go = el('a', 'go', `Make ${round.name} guess yours`); go.href = 'https://apps.apple.com/app/id6848036793'; foot.append(go); }
    foot.append(el('p', 'quiet', LIVE ? 'Sorter is free on the App Store' : `${round.name} can see how you did. Soon you can send yours back: Sorter is on its way to the App Store.`));
  };

  if (!code) return only(el('h1', '', 'Guess my order'), el('p', 'quiet how', 'Open the link a friend sent you to play.'));
  ask('GET').then((round) => {
    let had; try { had = JSON.parse(localStorage.getItem(`round-${code}`)); } catch { /* not played here */ }
    if (had?.order?.length === round.things.length && had.order.every((id) => round.things.some((t) => t.id === id))) reveal(round, had, false); else play(round);
  }).catch((e) => only(el('h1', '', 'This one is over'), el('p', 'quiet how', e.message)));
})();
