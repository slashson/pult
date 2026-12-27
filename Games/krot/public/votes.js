// Голосование «Кто крот?». Только подсчёт: у каждого случая один ясный итог.
export const NOBODY = 'nobody'; // «Пока никого»: есть только между сменами

// votes: Map «кто → за кого», candidates: за кого можно было. last: беречь проверки уже незачем, поэтому ничью решает жребий.
// Вернёт { how, who, tied }: accused обвинён один, tie голоса разделились (в последний раз who выбирает жребий), wait решили подождать, silent никто не голосовал. tied: у кого голосов поровну и больше всех, бывает там и NOBODY
export function tally(votes, candidates, last, rnd) {
  const count = new Map(); for (const who of votes.values()) if (who === NOBODY || candidates.includes(who)) count.set(who, (count.get(who) ?? 0) + 1);
  if (!count.size) return { how: 'silent', who: null, tied: [] };
  const top = Math.max(...count.values()), tied = [...count].filter(([, n]) => n === top).map(([who]) => who), people = tied.filter(who => who !== NOBODY);
  if (tied.length === 1) return tied[0] === NOBODY ? { how: 'wait', who: null, tied } : { how: 'accused', who: tied[0], tied };
  return { how: 'tie', who: last ? people[Math.floor(rnd() * people.length)] : null, tied };
}
