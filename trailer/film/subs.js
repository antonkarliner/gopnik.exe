// English subtitles for the international cut: [from, to, text] in frames of each shot.
const SUBS = {
  stela: [[112, 222, 'AKADEMGORODOK. Novosibirsk, Siberia.']], hydro: [[7, 110, 'The city of scientists.']], minds: [[7, 110, "The nation's finest minds."]], ity: [[28, 110, 'And you.']],
  rector1: [[6, 92, 'RECTOR: You freak, you goddamn slacker!'], [94, 166, 'Get out of my university!']], ty: [[56, 110, 'YOU: So, like... what?']], rector2: [[28, 106, "RECTOR: You're expelled, asshole!!!"]],
  tower: [[6, 176, 'Everybody heard it.'], [282, 363, 'You decided to prove how tough you are'], [364, 419, 'TO THE WHOLE WORLD'], [426, 492, '(by which you mean: the City).']],
  class: [[8, 56, 'Regular guy... dumb clumsy asshole...'], [56, 111, '...a gopnik is a gopnik... lucky bastard.'], [113, 166, 'And your name is: Screwup.']],
  wander: [[28, 65, 'You hang around the blocks. Grannies crack seeds.'], [66, 111, 'You meet: a dumb thug (level 6).']], backup: [[14, 55, 'The boys are here -'], [56, 107, "it's about to start!"]],
  fight: [[74, 166, 'CROWD: Why so weak?! Kick harder!'], [169, 206, 'DOUBLE DAMAGE!!!'], [207, 251, "You broke his jaw!"], [308, 335, 'The dumb thug croaked.']],
  places: [[0, 41, 'Yeltsovka'], [43, 93, "Hey, doc, what's the soldering iron for?"], [94, 125, 'Shut up, animal!'], [126, 167, 'The dam district'], [169, 223, 'Loud music, mugs as dumb as yours.'], [224, 265, 'The docks'], [267, 334, 'Your girl kissed you back to full health.']],
  puddle: [[28, 96, 's = look at your ugly mug in a puddle'], [132, 242, 'An ugly mug stares into the puddle.'], [252, 334, 'Street rank: TOTAL LOSER']],
  ranks: [[0, 111, 'Total Loser... Partly Not a Loser...'], [112, 223, 'Not a Loser... Normal Dude...'], [224, 335, 'Cool Dude... Tough Lad...'], [336, 391, 'Real Lad... Insanely Real Lad...']], roof: [[4, 111, 'THE TOUGHEST REAL LAD']],
  boss: [[14, 61, 'In walks the real Rector.'], [62, 111, 'Did you think I was an idiot, you moron?'], [166, 223, 'Then DIE!']], intellect: [[8, 62, 'ONCE AGAIN STRENGTH TRIUMPHS'], [64, 160, 'OVER INTELECT.']],
  gag: [[28, 68, 'Hey.'], [70, 138, 'Got a browser?'], [140, 211, 'What if I check?']], stinger: [[14, 91, 'What are you looking at?']],
};
export const subtitleAt = s => (SUBS[s.id] ?? []).find(([a, b]) => s.n >= a && s.n < b)?.[2] ?? null;
export const SUBS_ALL = SUBS;
// the trailer's own words (not the game's) are simply translated
export const LABELS_EN = { '* Кадры не из игры.': '* Not actual gameplay.', '  В игре — буквы.': '  The game is all letters.', '* А вот это — из игры.': '* Now THIS is actual gameplay.', 'ВЕСЬ РАЙОН —': 'THE WHOLE HOOD:', '88 656 БАЙТ': '88,656 BYTES', 'Бесплатно. Без регистрации и СМС.': 'Free. No sign-up. No SMS.', 'Оригинал:': 'Original:', 'Фото (в символах):': 'Photos, redrawn:' };
