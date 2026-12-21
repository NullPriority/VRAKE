import type {Quote} from './dispatch'

export const maraBank='mara-voice/mara.mp3'
export type MaraReply={id:string;text:string;start:number;seconds:number}
const replies=new Map<string,MaraReply>([
  ["Nori/air1", {"id": "Nori/air1", "text": "Do you wanna get there or what?", "start": 0.0, "seconds": 1.905}],
  ["Nori/pickup0", {"id": "Nori/pickup0", "text": "You were late when I got here!", "start": 2.08, "seconds": 1.767583}],
  ["Nori/pickup2", {"id": "Nori/pickup2", "text": "Emotionally? Very. Mechanically? Eh.", "start": 4.022583, "seconds": 2.954333}],
  ["Nori/slow1", {"id": "Nori/slow1", "text": "Fine, tip the toolbox!", "start": 7.151917, "seconds": 1.982625}],
  ["Nori/air2", {"id": "Nori/air2", "text": "He wouldn't let me merge!", "start": 9.309542, "seconds": 1.621083}],
  ["Nori/hit1", {"id": "Nori/hit1", "text": "Fourth. You missed Tuesday.", "start": 11.105625, "seconds": 1.963667}],
  ["Nori/hit2", {"id": "Nori/hit2", "text": "It had all day to move!", "start": 13.244292, "seconds": 1.767833}],
  ["Nori/near0", {"id": "Nori/near0", "text": "Then what's the wall for?", "start": 15.187125, "seconds": 1.491292}],
  ["Kei/pickup0", {"id": "Kei/pickup0", "text": "Ugly costs extra, sailor!", "start": 16.853417, "seconds": 1.750542}],
  ["Kei/pickup1", {"id": "Kei/pickup1", "text": "Bail? Oh, I LIKE you!", "start": 18.778958, "seconds": 2.097}],
  ["Kei/slow0", {"id": "Kei/slow0", "text": "That bird's on something!", "start": 21.050958, "seconds": 1.562958}],
  ["Kei/slow1", {"id": "Kei/slow1", "text": "Just get out. I'll handle the rest.", "start": 22.788917, "seconds": 1.989875}],
  ["Kei/air0", {"id": "Kei/air0", "text": "And you're my accomplice!", "start": 24.953792, "seconds": 1.718708}],
  ["Kei/air1", {"id": "Kei/air1", "text": "Wave goodbye, captain!", "start": 26.8475, "seconds": 1.316125}],
  ["Kei/hit1", {"id": "Kei/hit1", "text": "Oh no! Both nickels?", "start": 28.338625, "seconds": 2.024958}],
  ["Kei/near1", {"id": "Kei/near1", "text": "Straight's for elevators!", "start": 30.538583, "seconds": 1.585792}],
  ["Mina/pickup0", {"id": "Mina/pickup0", "text": "I'm driving! You chop!", "start": 32.299375, "seconds": 2.145333}],
  ["Mina/slow0", {"id": "Mina/slow0", "text": "You want it raw? Hang on!", "start": 34.619708, "seconds": 1.74725}],
  ["Mina/hurry1", {"id": "Mina/hurry1", "text": "You brought LIVE ones?!", "start": 36.541958, "seconds": 1.655167}],
  ["Mina/drift1", {"id": "Mina/drift1", "text": "I do weddings, too.", "start": 38.372125, "seconds": 1.232292}],
  ["Mina/air0", {"id": "Mina/air0", "text": "They're scrambled. You're welcome.", "start": 39.779417, "seconds": 1.647}],
  ["Mina/hit0", {"id": "Mina/hit0", "text": "Lick fast. Next turn’s a left.", "start": 41.601417, "seconds": 1.979875}],
  ["Mina/hit2", {"id": "Mina/hit2", "text": "I won it in a raffle!", "start": 43.756292, "seconds": 1.325417}],
  ["Mina/near0", {"id": "Mina/near0", "text": "Relax. I know that sign.", "start": 45.256708, "seconds": 1.974125}],
  ["Sato/pickup0", {"id": "Sato/pickup0", "text": "They do. They're two months behind.", "start": 47.405833, "seconds": 2.020125}],
  ["Sato/pickup1", {"id": "Sato/pickup1", "text": "Point that thing downhill!", "start": 49.600958, "seconds": 1.427083}],
  ["Sato/slow0", {"id": "Sato/slow0", "text": "It's a suspense film, genius.", "start": 51.203042, "seconds": 1.9905}],
  ["Sato/drift0", {"id": "Sato/drift0", "text": "You better get my good side!", "start": 53.368542, "seconds": 1.468958}],
  ["Sato/air1", {"id": "Sato/air1", "text": "Tell that to my suspension!", "start": 55.0125, "seconds": 1.650833}],
  ["Sato/air2", {"id": "Sato/air2", "text": "One take, sweetheart!", "start": 56.838333, "seconds": 1.443833}],
  ["Sato/hit1", {"id": "Sato/hit1", "text": "Then get a cheaper lens.", "start": 58.457167, "seconds": 1.390833}],
  ["Sato/paid0", {"id": "Sato/paid0", "text": "Exposure? Cash or walk!", "start": 60.023, "seconds": 2.066333}],
])

/** The full speaker and cue ID matter. air1 alone also matches three other passengers. */
export function maraReply(q:Pick<Quote,'who'|'id'>):MaraReply|undefined{
 return replies.get(q.who+'/'+q.id)
}
