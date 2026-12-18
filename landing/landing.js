// Shuffles the sample feed, as Readover does each time it opens.
(() => {
  const feed = document.getElementById('feed');
  const button = document.getElementById('shuffle');
  const status = document.getElementById('shuffle-status');
  if (!feed || !button) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function shuffled(list) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  // A highlight always leads: it is the clearest card to meet first.
  function order(cards, previousFirst) {
    const highlights = cards.filter((c) => c.dataset.kind === 'highlight');
    const lead = shuffled(highlights.filter((c) => c !== previousFirst));
    const first = (lead.length ? lead : highlights)[0] || cards[0];
    return [first, ...shuffled(cards.filter((c) => c !== first))];
  }

  function place(cards) {
    cards.forEach((card, i) => {
      card.style.setProperty('--i', String(i));
      feed.appendChild(card);
    });
    feed.scrollTo({ top: 0 });
    if (reduceMotion.matches) return;
    cards.forEach((card) => {
      card.classList.remove('is-entering');
      void card.offsetWidth;
      card.classList.add('is-entering');
    });
  }

  function shuffle(announce) {
    const cards = Array.from(feed.querySelectorAll('.card'));
    place(order(cards, cards[0]));
    if (announce) status.textContent = 'Feed shuffled. A new card is first.';
  }

  button.addEventListener('click', () => shuffle(true));
  shuffle(false);
})();
