// Who chases him, and everything they say. One of them is picked for each run. No pictures here: those are in chasers.ts.
export const HUNTERS = ['gulp', 'dad', 'pile', 'blood', 'heresy', 'waaagh'] as const;
export type Hunter = (typeof HUNTERS)[number];

/** Seconds between the bite and the curtain opening on the death scene. */
export const CURTAIN = 0.45;

interface Lines {
  name: string;
  /** Under the title, when this one is next. */
  story: string;
  /** Shouted as the run starts, and again when it gets close. */
  hello: string; taunts: readonly string[];
  /** The Commander, when one more hit ends it. */
  doom: string;
  causes: readonly string[];
  /** How long the death scene is, what is said in it and what it sounds like: seconds after the curtain opens. */
  secs: number; says: readonly (readonly [at: number, text: string])[]; cues: readonly (readonly [at: number, sound: Cue])[];
}
export type Cue = 'chomp' | 'burp' | 'flush' | 'mumble' | 'rumble' | 'thud' | 'clang' | 'pop' | 'slurp' | 'stamp' | 'fall' | 'boom' | 'squeak';

export const HUNT: Record<Hunter, Lines> = {
  gulp: {
    name: 'Gulp', story: 'He stepped on an egg. Its mother is a worm the size of a planet. She has some feedback.',
    hello: 'GULP: THAT WAS MY EGG!', taunts: ['GULP: YOU SMELL LIKE LUNCH!', 'GULP: I SKIPPED BREAKFAST FOR THIS!', 'GULP: RUN! IT MAKES YOU TENDER!'], doom: 'ONE MORE HIT AND YOU ARE LUNCH!',
    causes: ['Was a snack.', 'Left the world as he entered it: naked and screaming.', 'Went to see where the noise came from. From inside.', 'Tasted, reportedly, of chicken.', 'Became lunch, then a burp.'],
    secs: 5.2, says: [[0.1, 'GULP: OPEN WIDE!'], [1.5, 'GULP: CRUNCHY.'], [3.5, 'GULP: BUUUUURP.'], [4.5, 'GULP: NEEDS SALT.']], cues: [[0.95, 'chomp'], [1.45, 'chomp'], [1.95, 'chomp'], [2.6, 'slurp'], [2.95, 'burp'], [4.05, 'clang']],
  },
  dad: {
    name: 'Dad on the Golden Toilet', story: "Dad has been on the golden toilet for 10,000 years. Somebody used the last roll. He has fitted rockets.",
    hello: 'DAD: WE NEED TO TALK, SON.', taunts: ['DAD: I AM NOT ANGRY, SON.', 'DAD: DO I LOOK LIKE I CAN GET UP?', 'DAD: YOUR BROTHERS NEVER RAN IN THE HOUSE.', 'DAD: WHO TOUCHED THE THERMOSTAT?'], doom: 'ONE MORE HIT AND YOU GET THE LECTURE!',
    causes: ['Dad is not angry. Just disappointed.', 'Used the last roll.', 'Flushed. Twice, to be sure.', 'Was asked what time he calls this.', 'Has ten thousand brothers. Is nobody\'s favourite.'],
    secs: 6, says: [[0.15, 'DAD: I AM NOT ANGRY, SON.'], [1.7, 'DAD: JUST DISAPPOINTED.'], [3.1, 'DAD: MIND THE WATER. IT IS COLD.']], cues: [[0.2, 'mumble'], [1.75, 'mumble'], [3.1, 'clang'], [3.4, 'flush'], [5.3, 'pop']],
  },
  pile: {
    name: 'The Pile of Shame', story: 'He bought them all. He painted none of them. Now the pile has learned to roll.',
    hello: 'PILE: YOU SAID THIS WEEKEND!', taunts: ['PILE: YOU PROMISED US PAINT!', 'PILE: YOU BOUGHT ANOTHER BOX?!', 'PILE: WE HAVE BEEN GREY SINCE 2009!'], doom: 'ONE MORE HIT AND YOU JOIN THE PILE!',
    causes: ['Buried under his own hobby.', 'Now 0% painted.', 'Bought one more box. It was the last one.', 'Will be finished next weekend, probably.', 'Assembled. Never painted. Never loved.'],
    secs: 5.2, says: [[0.1, 'PILE: JOIN US!'], [2.7, 'PILE: ONE OF US! ONE OF US!'], [4.1, 'PILE: PAINT YOU NEXT WEEKEND.']], cues: [[0.1, 'rumble'], [1.1, 'thud'], [2.5, 'pop'], [3.5, 'clang']],
  },
  blood: {
    name: 'The Blood Drive', story: 'He missed his appointment at the blood bank. The nurse is a demon, and very committed.',
    hello: 'NURSE: BLOOD FOR THE BLOOD BANK!', taunts: ['NURSE: JUST A LITTLE SCRATCH!', 'NURSE: YOU GET A BISCUIT!', 'NURSE: WHAT TYPE ARE YOU? I LIKE ALL OF THEM!'], doom: 'ONE MORE HIT AND SHE GETS A PINT!',
    causes: ['Donated a pint. Then the other nine.', 'Was very brave. Got a sticker.', 'Only needed a little scratch.', 'Stood up too soon after the biscuit.', 'Is type O. As in "oh no".'],
    secs: 5.6, says: [[0.1, 'NURSE: JUST A LITTLE SCRATCH!'], [1.5, 'NURSE: ONLY A PINT. OR NINE.'], [3.0, 'NURSE: SO BRAVE! HAVE A STICKER!'], [4.1, 'NURSE: AND A BISCUIT.']], cues: [[0.95, 'squeak'], [1.2, 'slurp'], [2.0, 'slurp'], [3.0, 'pop'], [3.8, 'pop'], [4.95, 'thud']],
  },
  heresy: {
    name: 'The Heresy Inspector', story: 'He forgot to file one form. The Heresy Inspector has a very big hat, and a cathedral with legs.',
    hello: 'INSPECTOR: UNFILED PAPERWORK! HERESY!', taunts: ['INSPECTOR: RUNNING? HERESY!', 'INSPECTOR: THOSE KNEES! HERESY!', 'INSPECTOR: I HAVE A FORM FOR THIS!', 'INSPECTOR: IS THAT A SMILE? HERESY!'], doom: 'ONE MORE HIT AND YOU GET STAMPED!',
    causes: ['One form short of innocent.', 'Filed under H.', 'Stamped, dated and signed in triplicate.', 'Breathed in a suspicious way.', 'Guilty of everything, pending review.'],
    secs: 5.4, says: [[0.1, 'INSPECTOR: YOUR FORM IS LATE!'], [1.1, 'INSPECTOR: HERESY!'], [2.4, 'INSPECTOR: FILE HIM UNDER H.'], [4.2, 'INSPECTOR: NEXT!']], cues: [[0.9, 'stamp'], [2.1, 'rumble'], [3.1, 'squeak'], [3.9, 'clang']],
  },
  waaagh: {
    name: 'The Whole WAAAGH', story: 'A thousand orcs. One shopping trolley. It is painted red, so it goes faster. It has no brakes.',
    hello: 'ORCS: WAAAAAAAGH!', taunts: ['ORCS: RED ONE GOES FASTER!', "ORCS: OI! MIND YER BACK!", "ORCS: WHO'S STEERIN'?", 'ORCS: DIS IS DA EXPRESS LANE!'], doom: 'ONE MORE HIT AND YOU GO IN THE TROLLEY!',
    causes: ['Ten items or fewer. He was the eleventh.', 'Went shopping with a thousand orcs.', 'Found out who had the brakes. Nobody.', 'Red ones go faster. Down, too.', 'Unexpected orc in the bagging area.'],
    secs: 5.4, says: [[0.1, 'ORCS: WAAAAAAAGH!'], [1.25, "ORCS: GOT 'IM! 'OO'S GOT DA BRAKES?"], [2.55, 'ORCS: ...BRAKES?'], [4.3, 'ORCS: AGAIN! AGAIN!']], cues: [[0.05, 'rumble'], [1.05, 'clang'], [3.1, 'fall'], [4.0, 'boom'], [4.5, 'squeak']],
  },
};
/** The other two ways to go are his own fault, whoever is behind him. */
export const FAULT = { vending: 3.4, slip: 3.4 } as const;
