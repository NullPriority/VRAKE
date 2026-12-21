import {lines} from './lines'

/** Prefix each returning passenger's cue with the released recording order.
 * Stable ids let existing cuts and exact Mara exchanges survive expansion. */
export const passenger26 = {
 Nori:{
  pickup:[
   ...lines.Nori.pickup,
   "I'm off the clock. Break something!",
   "My shop closes in five. Punch it!"
  ],
  slow:[
   ...lines.Nori.slow,
   "Is that a gas pedal or a footrest?"
  ],
  hurry:[
   ...lines.Nori.hurry,
   "I can hear my boss from here!"
  ],
  drift:[
   ...lines.Nori.drift,
   "Oh, you little tire thief!",
   "Ooh, I can smell the overtime."
  ],
  air:[
   ...lines.Nori.air,
   "I see daylight through the floor!",
   "Those shocks are gonna need a priest!"
  ],
  hit:[
   ...lines.Nori.hit,
   "I JUST fixed that!",
   "That's a very expensive noise."
  ],
  boost:[
   ...lines.Nori.boost,
   "Hear that? That's rent money!",
   "There's my tune-up!"
  ],
  near:[
   ...lines.Nori.near,
   "Right there! Save the clutch!"
  ],
  paid:[
   ...lines.Nori.paid,
   "Bring it by. I'll lie to insurance.",
   "Nice work. Leave the keys."
  ]
 },
 Kei:{
  pickup:[
   ...lines.Kei.pickup,
   "Race the ferry. I hate that guy.",
   "Port's downhill. Show me some spray!"
  ],
  slow:[
   ...lines.Kei.slow,
   "Drop the anchor by mistake?"
  ],
  hurry:[
   ...lines.Kei.hurry,
   "Last boat! Let her rip!"
  ],
  drift:[
   ...lines.Kei.drift,
   "You got a rudder back there?!",
   "Ha! That'll spill a sailor's drink!"
  ],
  air:[
   ...lines.Kei.air,
   "I can see down the smokestacks!",
   "If we splash, I'm captain!"
  ],
  hit:[
   ...lines.Kei.hit,
   "You dock like my brother!",
   "Well, there goes the paint job."
  ],
  boost:[
   ...lines.Kei.boost,
   "Full steam, you menace!",
   "Oh, she's got lungs!"
  ],
  near:[
   ...lines.Kei.near,
   "There's my berth. Easy now!"
  ],
  paid:[
   ...lines.Kei.paid,
   "I owe that ferry ten bucks.",
   "Best ride I've had on dry land."
  ]
 },
 Mina:{
  pickup:[
   ...lines.Mina.pickup,
   "Table for one. Make it fly!",
   "You're my getaway car, dumpling."
  ],
  slow:[
   ...lines.Mina.slow,
   "My bread's gone stale waiting!"
  ],
  hurry:[
   ...lines.Mina.hurry,
   "My steaks are turning to leather!"
  ],
  drift:[
   ...lines.Mina.drift,
   "Now flip it back, gorgeous!",
   "Oh, the crust on that corner!"
  ],
  air:[
   ...lines.Mina.air,
   "Catch the salt shaker!",
   "My apron just went up a size!"
  ],
  hit:[
   ...lines.Mina.hit,
   "Oh, good. The pepper's ground.",
   "I needed those teeth, sugar."
  ],
  boost:[
   ...lines.Mina.boost,
   "Who put hot sauce in the tank?!",
   "Yes, chef! More of THAT!"
  ],
  near:[
   ...lines.Mina.near,
   "Here, love! Mind the china!"
  ],
  paid:[
   ...lines.Mina.paid,
   "Come by hungry. You're family now.",
   "Keep the change. Wash your hands."
  ]
 },
 Sato:{
  pickup:[
   ...lines.Sato.pickup,
   "I need a stunt double. You'll do.",
   "One take. Don't get precious."
  ],
  slow:[
   ...lines.Sato.slow,
   "The credits are catching up."
  ],
  hurry:[
   ...lines.Sato.hurry,
   "We're burning film here! GO!"
  ],
  drift:[
   ...lines.Sato.drift,
   "That's my opening shot!",
   "Oh, gorgeous! Love the smoke!"
  ],
  air:[
   ...lines.Sato.air,
   "Who needs a drone?!",
   "Oh, the skyline's UNDER us!"
  ],
  hit:[
   ...lines.Sato.hit,
   "Was that in the budget?!",
   "Don't move. That's the poster."
  ],
  boost:[
   ...lines.Sato.boost,
   "Now THAT'S a trailer!",
   "Ha! Shook the subtitles loose!"
  ],
  near:[
   ...lines.Sato.near,
   "Stop there! Hold for applause!"
  ],
  paid:[
   ...lines.Sato.paid,
   "You're getting top billing.",
   "Print it! I'm buying lunch."
  ]
 },
 Vera:{
  pickup:[
   "Bingo starts at eight. Scare me.",
   "I've jumped this hill in heels.",
   "Your best shortcut, kid. I'm insured.",
   "I taught your instructor. Probably.",
   "Haven't had a good bruise in years!"
  ],
  slow:[
   "You want me to drive from back here?",
   "Did we stop for my pension?",
   "I've fallen down stairs faster.",
   "Oh, good. Time to knit.",
   "You're making my bad knee restless."
  ],
  hurry:[
   "They're calling numbers! Move!",
   "Come on, kid! I got money on this!",
   "I've got one good hip. Don't make me run!",
   "That clock's got more nerve than you!"
  ],
  drift:[
   "Oh, that's a lovely angle.",
   "Show 'em the whole door, kid!",
   "Right there! Hold that line!",
   "Ha! I'd have charged double for that.",
   "You got a little of the devil in you."
  ],
  air:[
   "Chin tucked, teeth together!",
   "Oh, I missed that feeling!",
   "I did this one on a horse!",
   "I used to get paid for this!",
   "Ha! Still got my stomach!"
  ],
  hit:[
   "Felt that in the original hip.",
   "The breakaway ones cost extra, huh?",
   "That's a wrap on that fender.",
   "Ooh! My chiropractor says thanks.",
   "Kid, you gotta sell the dodge!"
  ],
  boost:[
   "There you are! I knew it!",
   "Give the old girl a little more!",
   "Oh, that's put my hair back!",
   "Whoo! Do you take students?"
  ],
  near:[
   "My stop! Show me a clean finish.",
   "Bring it in nice and tight.",
   "There, kid. Make me proud."
  ],
  paid:[
   "Keep the tip. You earned the limp.",
   "Call me if you need a double.",
   "I'm telling the girls about you.",
   "Best seat in town. My back agrees."
  ]
 },
 Oz:{
  pickup:[
   "Three tiers. One seat belt. Go!",
   "Quick! The frosting's getting ideas.",
   "The bride said hurry. She scares me.",
   "Easy on the cake. Hard on the gas!",
   "You smell vanilla? That's a deadline."
  ],
  slow:[
   "The dough's risen twice back here.",
   "At this speed I'll have to rebake it.",
   "The cake's sweating. So am I.",
   "My rolling pin would win this race.",
   "Oh, come ON. Even the butter's running!"
  ],
  hurry:[
   "They're playing the wedding march!",
   "She's got the knife out. MOVE!",
   "They'll cut me instead! Faster!",
   "Go! They're eating the flowers!"
  ],
  drift:[
   "Lean with it, little groom!",
   "Hey, that leveled the icing!",
   "Oh, that's a gorgeous swirl.",
   "I caught it! I caught it!",
   "Hang on, sweetheart. I meant the cake."
  ],
  air:[
   "Cake's up! Cake's UP!",
   "I can see the bottom layer!",
   "The bride and groom just eloped!",
   "Oh, please come down in order.",
   "I'm hugging a cloud of sugar!"
  ],
  hit:[
   "Well, it's a sheet cake now.",
   "I think I sat on the groom.",
   "That was my good piping hand!",
   "One tier. Still classy.",
   "You've got fondant in your hair."
  ],
  boost:[
   "That's the stuff! Keep whisking!",
   "Oh! There go the candles!",
   "Hang on to your little plastic hats!",
   "My beard's full of sprinkles!"
  ],
  near:[
   "There's the spot. Both hands are busy!",
   "Gentle stop. I beg you.",
   "Right here. Keep the layers together."
  ],
  paid:[
   "Saved you a slice. It's on your seat.",
   "I'm naming a pastry after you.",
   "Here. You deserve a big tip.",
   "They'll think it was a design choice."
  ]
 },
 Kit:{
  pickup:[
   "Sound check. Two minutes. Hit it!",
   "Hope you like kick drums!",
   "Beat the band van. Long story.",
   "Surprise me. I play punk.",
   "Everybody ready? One, two, GO!"
  ],
  slow:[
   "You got a slower setting? Kidding!",
   "Are we doing a ballad now?",
   "I could play this tempo asleep.",
   "My drum kit gets more mileage.",
   "Did the song end? Why'd we stop?"
  ],
  hurry:[
   "I'm on in thirty! Move!",
   "They're gonna let the bassist sing!",
   "Faster! I can hear my intro!",
   "Go, go, GO! That's my cue!"
  ],
  drift:[
   "Listen to those tires sing!",
   "Oh, that bend was nasty!",
   "Keep it loose! Yeah, like that!",
   "Love the slide. Hate the smell.",
   "That squeal's going on the record."
  ],
  air:[
   "Crowd surf! Where's the crowd?!",
   "Wait for the drop...",
   "Oh, we're doing stage dives!",
   "My stomach's still on the hill!",
   "Now THAT'S a drum riser!"
  ],
  hit:[
   "Who let you play percussion?!",
   "That was a little ahead of the beat.",
   "I just ate a drumstick!",
   "You owe me a new snare.",
   "That crash was in the wrong key!"
  ],
  boost:[
   "Double time! YES!",
   "Turn that motor up!",
   "There's the kick I wanted!",
   "Oh, I felt that in my fillings!"
  ],
  near:[
   "Big finish! Right here!",
   "That's my stop. Cut the noise!",
   "Stick the ending. You got this."
  ],
  paid:[
   "You're on the guest list!",
   "You free for the tour?",
   "Keep the tip. Buy earplugs.",
   "Good set. Never touch my drums."
  ]
 },
 Dex:{
  pickup:[
   "You never saw me in a cab.",
   "Follow gravity. I'll do the bragging.",
   "Quick! My buddy's on a ten-speed!",
   "I got a delivery and a flat.",
   "Beat my best time. I dare you!"
  ],
  slow:[
   "I could've patched the tire by now.",
   "I'm getting passed by my own lunch.",
   "You know it's downhill, right?",
   "Did I just pay to walk?",
   "My bike's faster with the flat!"
  ],
  hurry:[
   "There goes my bonus! Chase it!",
   "Move! He's taking the stairs!",
   "Faster! I've got a streak going!",
   "He's gonna win on a rental!"
  ],
  drift:[
   "Dude, you just shaved the corner!",
   "Oh, I'd lose skin doing that!",
   "Take the inside! Yes!",
   "That's a whole new bike lane!",
   "Wait, can you teach me that?"
  ],
  air:[
   "I usually walk this bit!",
   "Hey! That's my roof!",
   "I can see my shortcut from here!",
   "Should've bought the flying bike!",
   "Oh man, my bag's open!"
  ],
  hit:[
   "That counts as a delivery attempt.",
   "Hey! This package says fragile!",
   "There goes my five-star rating.",
   "Buddy, we share the road!",
   "Awesome. Another flat."
  ],
  boost:[
   "That's cheating! Keep cheating!",
   "Oh, I want that on my bike!",
   "Look at us go! I mean you!",
   "Now we're stealing seconds!"
  ],
  near:[
   "That's it! Up by the curb!",
   "Pull in! I'll run the rest!",
   "There's the mark! Nice and close!"
  ],
  paid:[
   "Tell 'em I biked it.",
   "Half the winnings. Keep it quiet.",
   "That's my best time! I'm counting it!",
   "I owe you lunch. And a wheel."
  ]
 },
 Inez:{
  pickup:[
   "The service starts soon. Step lively.",
   "I'm here on business. Drive accordingly.",
   "I have a wake to get to. Hurry.",
   "A little speed would lift my spirits.",
   "Surprise me. Very little does."
  ],
  slow:[
   "My clients move faster than this.",
   "This silence is usually my job.",
   "Should I send for pallbearers?",
   "I can feel myself aging.",
   "Must we observe a minute of silence?"
  ],
  hurry:[
   "The family's waiting! Go!",
   "For heaven's sake, put your foot down!",
   "They're starting without me. Again!",
   "Step on it! The wreaths are wilting."
  ],
  drift:[
   "Oh, that was wicked.",
   "Such a graceful little skid.",
   "I do love a sweeping entrance.",
   "A moment of silence for those tires.",
   "Oh my. You've made me smile."
  ],
  air:[
   "I can see the pearly gates!",
   "Too soon! Take me back!",
   "Oh, what a view. I may stay.",
   "My hat's gone on ahead.",
   "Higher than the church bells!"
  ],
  hit:[
   "Shall I leave you my card?",
   "A lovely spot for a memorial.",
   "Goodness. Take a head count.",
   "You may want a closed hood.",
   "Was that a knock? I hate those."
  ],
  boost:[
   "Now there's a pulse!",
   "Back from the brink, are we?",
   "Oh, that woke the neighborhood!",
   "What a glorious racket!"
  ],
  near:[
   "That's my stop, dear. Gently.",
   "Pull in here. No ceremony.",
   "Right there. No need to dig in."
  ],
  paid:[
   "A pleasure. Let's meet socially next time.",
   "You made my day. How unusual.",
   "Here. Hazard pay.",
   "Goodbye, dear. Take the long way home."
  ]
 },
 Bo:{
  pickup:[
   "The octopus got out. Again.",
   "Hurry. He's learned to open doors.",
   "Night shift. Drive quiet, drive fast.",
   "The penguins think I'm their mother.",
   "I got a tank to get back to!"
  ],
  slow:[
   "A sea slug could lap us.",
   "My clams get out more.",
   "We're just gonna float here?",
   "Even my coral's making progress.",
   "I could've ridden a turtle!"
  ],
  hurry:[
   "Faster! He's got my keys!",
   "Go! That's feeding time!",
   "He knows the alarm code! Hurry!",
   "Move it! The seals are rioting!"
  ],
  drift:[
   "Whoa! That was eel slick!",
   "That tail's got some kick!",
   "Nice! You swim competitively?",
   "Oh, that was smooth as glass.",
   "Look at that little fishtail!"
  ],
  air:[
   "We're above sea level. WAY above!",
   "I forgot to hold my breath!",
   "Oh, so that's what birds see!",
   "How deep's the landing?!",
   "I can see the big tank!"
  ],
  hit:[
   "That sounded like expensive glass.",
   "Oh, my lunch bucket!",
   "I felt that in my gills!",
   "You just scared the ink out of me.",
   "Hey! I'm the one who cleans up!"
  ],
  boost:[
   "Who opened the floodgates?!",
   "Ha! That's mako speed!",
   "There goes my last dry sock!",
   "Yeah! Show him who's faster!"
  ],
  near:[
   "Here! I can smell the herring!",
   "Slow down! I need my legs!",
   "Bring us in. Nice and easy."
  ],
  paid:[
   "Keep an eye out for eight arms.",
   "I'll put your name on a stingray.",
   "Thanks! Come by at feeding time.",
   "If a squid calls, I'm out."
  ]
 },
 Sasha:{
  pickup:[
   "I'm late for court. Impress me.",
   "Drive fast. I'll handle the paperwork.",
   "You have the right to floor it.",
   "Assume I'm billing you by the minute.",
   "Take the shortcut. I'll allow it."
  ],
  slow:[
   "Is this a sit-in?",
   "I could've settled by now.",
   "You're making a strong case for walking.",
   "My client gets out before we do.",
   "Do you need a written invitation?"
  ],
  hurry:[
   "The judge is on the bench!",
   "Faster! I'm out of excuses!",
   "Go! I'm already in contempt!",
   "We are seconds from a very bad day!"
  ],
  drift:[
   "Objection! Oh, withdrawn.",
   "I like how you bent that rule.",
   "That'll look great on appeal.",
   "Motion to keep doing that!",
   "Now that's how you cut a corner!"
  ],
  air:[
   "Is this still my jurisdiction?!",
   "I object to the altitude!",
   "Oh, good. No witnesses up here.",
   "Can I bill for air time?!",
   "Nobody mention this part in court."
  ],
  hit:[
   "Say NOTHING. Especially sorry.",
   "Please tell me that's your property.",
   "Well, that's exhibit A.",
   "I just felt my retainer double.",
   "Congratulations. You need a lawyer."
  ],
  boost:[
   "Yes! Lose the prosecution!",
   "I didn't see a speed limit. Did you?",
   "I move to do that again!",
   "For the record, I love this."
  ],
  near:[
   "Pull over. Voluntarily.",
   "Right there. Don't make me ask twice.",
   "Stop on the mark. Case closed."
  ],
  paid:[
   "You're lucky you know me.",
   "If anyone asks, I was asleep.",
   "Keep it. Professional courtesy.",
   "Five stars. Off the record."
  ]
 },
 Rafi:{
  pickup:[
   "For my first trick, get me there!",
   "I'm on in five. No pressure!",
   "Ignore the hat. It bites.",
   "Fast, please. I've got live doves.",
   "Tonight's my big break. Don't jinx it!"
  ],
  slow:[
   "Shall I try a little push?",
   "You've made our speed disappear.",
   "Even my rabbit's tapping his foot.",
   "Are we waiting for applause?",
   "Go on. Pick a gear. Any gear!"
  ],
  hurry:[
   "They're chanting my name! Hurry!",
   "Quick! My assistant's still in the box!",
   "Go! I'm out of patter!",
   "Faster! The rabbit needs a bathroom!"
  ],
  drift:[
   "Is that sleight of hand?!",
   "Oh, you had me fooled!",
   "I was watching your hands!",
   "That belongs on a stage!",
   "I know the trick. Still got me!"
  ],
  air:[
   "I'm levitating! I'm actually doing it!",
   "Seriously, where are the wires?!",
   "Oh, I can't do the second half!",
   "Ta-da! Wait, I'm scared!",
   "The doves are flying next to us!"
  ],
  hit:[
   "That was my trick knee!",
   "Well, pick up a card. Any card.",
   "Oh no. That's the real glass.",
   "Can you put it back together?!",
   "My wand just snapped in half!"
  ],
  boost:[
   "Teach me the magic word!",
   "Now THAT'S a disappearing act!",
   "Oh! You found the secret button!",
   "Does that button work on people?!"
  ],
  near:[
   "Stop here! Watch the hat!",
   "Right on the spot. Eyes on me!",
   "Easy! I've got a grand finale!"
  ],
  paid:[
   "And for my next trick, your tip!",
   "You can keep the rabbit.",
   "Come see the show. Front row!",
   "I was never here. Ta-da!"
  ]
 }
} as const
