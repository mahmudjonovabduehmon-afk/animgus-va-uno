// Robot AI for Rangli qator (UNO). Receives only the public player view (cannot peek).
export function botAction(view) {
  if (view.winnerIds || view.turn !== view.you) return null;

  const canPlay = (card) => {
    if (card.type === 'rainbow' || card.type === 'exchange') return true;
    if (card.color === view.currentColor) return true;
    if (card.type === 'number' && view.top?.type === 'number') return card.value === view.top.value;
    return ['stop', 'reverse', 'plus2'].includes(card.type) && card.type === view.top?.type;
  };

  const playable = view.hand
    .filter((card) => !view.drawn || card.id === view.drawnCardId)
    .filter(canPlay);
  if (!playable.length) {
    if (view.canDraw) return { type: 'draw' };
    return view.drawn ? { type: 'pass' } : null;
  }

  const nextCount = view.players
    .filter((p) => p.id !== view.you)
    .map((p) => p.count)
    .sort((a, b) => a - b)[0] ?? 99;

  let choice;
  if (nextCount <= 2) {
    choice = playable.find((card) => ['stop', 'plus2', 'reverse'].includes(card.type));
  }
  if (!choice) {
    choice = playable
      .filter((card) => card.type === 'number' || ['stop', 'reverse', 'plus2'].includes(card.type))
      .sort((a, b) => {
        const ca = a.color ? view.hand.filter((c) => c.color === a.color).length : 0;
        const cb = b.color ? view.hand.filter((c) => c.color === b.color).length : 0;
        return cb - ca;
      })[0];
  }

  if (!choice) choice = playable.find((card) => card.type === 'rainbow') ?? playable.find((card) => card.type === 'exchange');
  if (!choice) choice = playable[0];

  if (choice.type === 'exchange') {
    const weaker = view.players
      .filter((p) => p.id !== view.you)
      .sort((a, b) => a.count - b.count)[0];
    if (!weaker || weaker.count >= view.hand.length) choice = null;
  }

  if (!choice) {
    if (view.canDraw) return { type: 'draw' };
    return view.drawn ? { type: 'pass' } : null;
  }

  let color = choice.color;
  if (!color) {
    const counts = { blue: 0, red: 0, green: 0, yellow: 0 };
    for (const card of view.hand) if (card.color) counts[card.color]++;
    color = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  }

  const action = { type: 'play', cardId: choice.id, color: color ?? null, target: null };
  if (choice.type === 'exchange') {
    action.target = view.players
      .filter((p) => p.id !== view.you)
      .sort((a, b) => a.count - b.count)[0]?.id;
  }
  return action;
}
