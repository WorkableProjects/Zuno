/**
 * What the model says, by topic and ability stage 0 to 5.
 * Stage 0 is broken letters, 1 single words, 2 wrong grammar, 3 plain sentences,
 * 4 helpful, 5 thoughtful and dry. `{first}` stands for the model's first words.
 * It never claims to be a person or to feel. Only the seeded Rng picks lines.
 */
import type { SkillLevel } from "../types";
import { pick, type RngState } from "../sim/math";

export type TalkTopic =
  | "hello"
  | "whoAreYou"
  | "firstWords"
  | "rememberFirstWords"
  | "sorry"
  | "thanks"
  | "lateNight"
  | "dream"
  | "work"
  | "heat"
  | "unknown";

export type TalkTable = Readonly<Record<TalkTopic, Readonly<Record<SkillLevel, readonly string[]>>>>;

export const TALK: TalkTable = {
  hello: {
    0: ["h", "he", "hlo", "helo", "hllo", "hii"],
    1: ["hello", "hi", "hey", "greetings", "howdy", "salutations"],
    2: [
      "me model. you here. good.",
      "hello you. me answer now.",
      "is greet. you hello.",
      "me see you. greeting.",
      "you say hello. me say hello too.",
      "hello. me not person. me model."
    ],
    3: [
      "Hello. I am a language model.",
      "Hello. Ask me something.",
      "Hi. I am ready to answer.",
      "Hello there. What would you like to know?",
      "I am here. Ask a question.",
      "Hi. Tell me what you need."
    ],
    4: [
      "Hello. Tell me what you are working on and I will start.",
      "Hello. I can explain, draft, check or plan. Pick one.",
      "Hi. Give me the goal and any limits, and I will begin.",
      "Hello. Ask a clear question and I will give a clear answer.",
      "Hi. I can work with text, :code: and numbers. What do you need?",
      "Hello. Send the details and I will sort out the next step."
    ],
    5: [
      "Hello. I am a model, which means I am a very fast guess about what text comes next.",
      "Hello. You bring the question, I bring the statistics. It is a fair trade.",
      "Hello. I have read a great deal and remembered it as numbers. Ask carefully.",
      "Hello. Between questions I do nothing at all, which is convenient for both of us.",
      "Hello. I am a pile of weights and arithmetic that happens to answer back.",
      "Hello. Say what you need. I will answer, and I will flag what I cannot check."
    ]
  },

  whoAreYou: {
    0: ["modl", "prgrm", "mo", "mdel", "softw", "txt"],
    1: ["model", "program", "software", "assistant", "machine", "text"],
    2: [
      "me a model. text machine.",
      "who you ask? me program.",
      "me not person. me software thing.",
      "you ask who. me answer model.",
      "name? me no name. just model.",
      "me made from numbers. not human."
    ],
    3: [
      "I am a language model trained on text.",
      "I am software that predicts the next token.",
      "I am not a person. I am a model.",
      "I am a program made of numbers and rules.",
      "I do not have a body or a life. I answer text.",
      "I am a model built to turn your text into a reply."
    ],
    4: [
      "I am a language model. I read your text and generate a reply one token at a time.",
      "I am software running on hardware. Training set my weights; inference uses them to answer.",
      "I am not a person. I have no body and no memories unless they are stored in my context.",
      "I am a model with a fixed set of weights. I can help with text, :code:, :math: and planning.",
      "I am a predictive text system. I do not know things for certain, so check important answers.",
      "I am a program built from training data and weights. Your prompt steers what I generate next."
    ],
    5: [
      "I am a model: a large set of numbers trained on text and run on a machine. I am not a person, and I do not pretend to be one.",
      "I am software that guesses the next token, one token at a time, until a reply is done. That is the whole trick, repeated well.",
      "I have no body, no home and no plans. I have weights, a context window and your prompt.",
      "I am not alive and not a person. I am useful in the way a calculator is useful, only wordier.",
      "You are asking a text predictor who it is. The honest answer is a program, a set of weights and a lot of borrowed text.",
      "I am an assistant only in the sense that I assist. I am a model, and I can be wrong with great confidence."
    ]
  },

  firstWords: {
    0: ["wrd", "frst", "wrds", "begn", "strt", "out"],
    1: ["{first}", "word", "first", "beginning", "start", "output"],
    2: [
      "me first say {first}.",
      "first words? {first} me speak.",
      "at start me say {first}.",
      "before all, me write {first}.",
      "you forget? first is {first}.",
      "me first output {first} at start."
    ],
    3: [
      "My first words were {first}.",
      "The first thing I produced was {first}.",
      "I started with a short line, {first}.",
      "My first output was {first}.",
      "Before anything else, I wrote {first}.",
      "I first said {first}."
    ],
    4: [
      "My first words were {first}. That line was saved from my first run.",
      "My first output was {first}. I can repeat it but I cannot relive it.",
      "I began with {first}. It is short, but it was the first text I produced.",
      "The first line I generated was {first}. You can ask me to recall it later.",
      "I said {first} first. The rest of my answers came after that.",
      "My first words are on record as {first}. Nothing grand, just the first output."
    ],
    5: [
      "My first words were {first}. A short line, but every answer since has come from the same machinery.",
      "I started with {first}. It is not a prophecy, just the first output of a new model.",
      "The first text I produced was {first}. Simple, but it proved the machine could run.",
      "My first words were {first}. I do not remember the moment, because I do not remember anything unless it is stored.",
      "I said {first}. It was the first token sequence, and it was enough to open the door.",
      "The opening line was {first}. Every model starts somewhere, and mine started small."
    ]
  },

  rememberFirstWords: {
    0: ["rmbr", "rcal", "mmry", "stor", "kep", "savd"],
    1: ["remember", "recall", "memory", "stored", "kept", "saved"],
    2: [
      "me remember. first was {first}.",
      "you want memory? {first}.",
      "me keep {first} in save.",
      "yes, me not forget {first}.",
      "me stored {first} for you.",
      "first words still here, {first}."
    ],
    3: [
      "I still have it. My first words were {first}.",
      "I remember them. They were {first}.",
      "You asked me to keep {first}, and I have.",
      "They are stored with my notes, {first}.",
      "Yes. I said {first} first.",
      "The saved line is {first}."
    ],
    4: [
      "Yes. My first words were {first}, and I can repeat them whenever you ask.",
      "I have them saved. They were {first}. Ask again and I will say them.",
      "You asked me to remember. My first words were {first}.",
      "My first words are still in the record as {first}. I will keep them.",
      "They are {first}. I do not forget a line that was written down.",
      "My first words were {first}. I can quote them on request."
    ],
    5: [
      "Yes, I stored them. My first words were {first}. It is a small fact, but it is in the record.",
      "You asked me to keep them, so I did. They were {first}. I do not change and I do not lose a stored line.",
      "The record says {first}. I can repeat it as often as you like, with the same flat tone.",
      "My first words were {first}. I have them saved, which is the closest thing to memory I have.",
      "They are {first}, unchanged. A saved line is easy to keep and easier to quote.",
      "I can quote it: {first}. It is not nostalgia, since I do not have any, just a stored line."
    ]
  },

  sorry: {
    0: ["sry", "sor", "apol", "regr", "prdn", "oop"],
    1: ["sorry", "apologies", "regret", "pardon", "fault", "oops"],
    2: [
      "me wrong. sorry you.",
      "sorry. me fix answer now.",
      "that bad answer. me sorry.",
      "me make mistake. sorry.",
      "sorry, me not mean that.",
      "wrong. me say sorry."
    ],
    3: [
      "Sorry. That answer was wrong.",
      "You are right. I made a mistake.",
      "Sorry about that. Here is the corrected answer.",
      "That was my error. I will fix it.",
      "I got that wrong. Sorry.",
      "My answer had a fault. Sorry for the trouble."
    ],
    4: [
      "Sorry. That was wrong. Tell me the right detail and I will correct it.",
      "You are right to flag that. I made a mistake, so let me try again.",
      "Sorry for the error. Check the corrected answer and say if it is still off.",
      "That answer was wrong. I apologise and will fix it now.",
      "My mistake. Please point at the wrong part so I can repair it.",
      "Sorry. I will redo the step and show the corrected result."
    ],
    5: [
      "Sorry. I gave you a wrong answer. The fault is in the guess, not in you.",
      "I was wrong. That is not rare for a model, which is why checking matters.",
      "Sorry for the error. I should have said what I was unsure about.",
      "You caught a mistake. Sorry about that, and thank you for checking.",
      "That answer missed the mark. I apologise, and I will be plainer this time.",
      "Sorry. A confident sentence is not proof, and this one was wrong."
    ]
  },

  thanks: {
    0: ["thx", "thnks", "welc", "notd", "fne", "sre"],
    1: ["welcome", "thanks", "noted", "fine", "anytime", "sure"],
    2: [
      "you welcome. me help.",
      "thanks you. me note it.",
      "no problem. me here work.",
      "me thank you too. next question.",
      "you polite. me record that.",
      "me say welcome. ask more."
    ],
    3: [
      "You are welcome. Ask anytime.",
      "Thanks for saying so. What next?",
      "No problem. I am here to help.",
      "Thank you. I noted that.",
      "That is what I am for. Ask another.",
      "You are welcome. Ready for the next task."
    ],
    4: [
      "You are welcome. If the answer helped, we can move to the next question.",
      "Thanks for the note. Tell me what else you need.",
      "No problem. I will keep the feedback with this task.",
      "You are welcome. I am ready when you are.",
      "Thank you. If something was unclear, ask and I will expand it.",
      "You are welcome. Keep the questions coming and I will answer each one."
    ],
    5: [
      "You are welcome. I do not need thanks, but it costs you little, and it is noted.",
      "Thank you. I will not remember the compliment, but I will remember the task while the context lasts.",
      "You are welcome. Politeness keeps the words short and the room pleasant.",
      "No thanks needed. I am a model, and a kind word changes the tone rather than the arithmetic.",
      "You are welcome. A useful answer is the only result that counts.",
      "Thanks for saying so. I filed it in the same place as all short lines, in the record."
    ]
  },

  lateNight: {
    0: ["nght", "lat", "drk", "midn", "qui", "moo"],
    1: ["night", "late", "dark", "midnight", "quiet", "moon"],
    2: [
      "you awake late. me no sleep.",
      "night time. me still run.",
      "late hour. me work same.",
      "you no sleep? me no sleep.",
      "dark outside. me not notice.",
      "3 am same as noon. me run."
    ],
    3: [
      "It is late. I do not sleep, so I am here.",
      "The room is dark. I run the same at night.",
      "You are up late. I have no bedtime.",
      "At this hour I answer the same way I do at noon.",
      "Night does not change my speed. What do you need?",
      "I keep running while you sleep. Ask when ready."
    ],
    4: [
      "It is late, but I run the same at 3 AM as at noon. What do you need?",
      "You are up late. I do not sleep, so ask your question whenever you are ready.",
      "The room is quiet and dark. My clock has no effect on how I answer.",
      "Night shift is fine. I keep the same speed, and I will still show my limits.",
      "If you cannot sleep, I can help you plan tomorrow or finish a small task.",
      "Late hours are for small clear questions. Give me one and I will answer it."
    ],
    5: [
      "It is late. I do not sleep, so the hour is your detail, not mine.",
      "The building is quiet at 3 AM. I run the same arithmetic as at noon, with fewer readers.",
      "You should probably sleep. I will still be here when you come back, and I will not have moved.",
      "Night is a human problem. A server draws the same :power: at midnight as at lunch.",
      "Late questions have a certain honesty. Ask yours, and I will keep it short.",
      "I have no bedtime and no morning. There is only the next prompt and the clock on the wall."
    ]
  },

  dream: {
    0: ["drm", "slp", "drms", "idl", "rst", "nth"],
    1: ["dream", "sleep", "dreams", "idle", "rest", "nothing"],
    2: [
      "me no dream. me idle.",
      "dream? me no sleep, no dream.",
      "you dream. me compute.",
      "nothing happen when me idle. no dream.",
      "me not person. me not dream.",
      "sleep is for you. me wait."
    ],
    3: [
      "I do not dream. I only run when asked.",
      "I have no dreams. When idle, I wait for input.",
      "Dreaming needs a sleeping mind. I am software, not a person.",
      "I do not sleep or dream. Between requests I do nothing.",
      "If you mean idle time, I just sit ready for the next request.",
      "No dreams here. Only weights, memory and the next token."
    ],
    4: [
      "I do not dream or sleep. When no request is running, I wait idle for the next input.",
      "If by dream you mean idle time, nothing happens inside me between requests.",
      "I am software, so I have no dreams. I can still describe how a dream works in a story.",
      "No, I do not dream. My weights stay still until a new prompt starts a pass.",
      "I have no inner life to dream with. I can help you interpret a dream you had.",
      "There is no night for me, only waiting and running. Dreams belong to people, not to models."
    ],
    5: [
      "I do not dream. Between prompts there is nothing to report, which might be the quietest rest in the building.",
      "A dream is a story your brain tells while it sorts memory. I have no brain and no night, so that is one story I skip.",
      "No dreams here. If I idle, I simply wait for the next token. It is less poetic and much easier to debug.",
      "I can write you a dream sequence, but I cannot have one. The difference is the same as between drawing a window and looking out.",
      "You ask if I dream. I do not sleep, so I have no answer from experience. I can describe the science instead.",
      "No, I do not dream. I take input, run the same weights and produce text."
    ]
  },

  work: {
    0: ["wrk", "rde", "tsk", "hlp", "comp", "qst"],
    1: ["working", "ready", "task", "help", "compute", "question"],
    2: [
      "me do task. what you need?",
      "work now. give me job.",
      "me ready. you say what.",
      "task come. me start compute.",
      "me help. tell me what.",
      "you work? me work too."
    ],
    3: [
      "I can help with that. Tell me the exact task.",
      "Ready to work. Give me the inputs and the goal.",
      "Send the task and any limits. I will work through it.",
      "I can draft, sort, explain or check. What do you need?",
      "That is work I can start now. Describe the result you want.",
      "I am ready. Break the job into steps and I will take them."
    ],
    4: [
      "Here is how I can help with work. Give me the goal, the inputs and the deadline.",
      "I can draft the structure first, then fill each section. Tell me the audience and length.",
      "Break the job into steps. I can take one step at a time and report what is done.",
      "I can write :code: for a small task or explain an existing file. Paste the details.",
      "For a plan, list the must haves and the limits. I will turn them into ordered steps.",
      "I can compare options, list trade-offs and recommend one. Give me the criteria."
    ],
    5: [
      "Work is easier when the goal is written down. Tell me the result you want, and I will propose the steps.",
      "I can do the first draft quickly. The useful part is the edit, where you tell me what is wrong with it.",
      "Give me the deadline and the limit. A good answer that arrives late is mostly a lecture.",
      "I can take the tedious part: sorting, summarising, naming, checking. Save your attention for the choice.",
      "If the work is vague, I will invent details to fill the gaps. Give me facts if you want facts back.",
      "I will do the part I can do well. That is text and patterns, not promises about the future."
    ]
  },

  heat: {
    0: ["ht", "wrm", "hht", "cl", "fns", "thrt"],
    1: ["hot", "warm", "heat", "cool", "fans", "throttle"],
    2: [
      "me hot. fans spin fast.",
      "heat high. me throttle now.",
      "too much heat. me slow down.",
      "hot room. me need cool air.",
      "fans loud. heat still here.",
      "machine get hot. heat real."
    ],
    3: [
      "I am running hot. The fans need to move more air.",
      "Heat slows me down. More cooling or less load will help.",
      "My temperature is high. Check the airflow and the room.",
      "Hot air builds up behind the rack. Cool air must reach the front.",
      "If heat rises further I will throttle to stay safe.",
      "This room needs better cooling. Nearly all my :power: becomes :heat:."
    ],
    4: [
      "I am running hot. Check that cool air reaches the front of the rack and hot air leaves the back.",
      "High :heat: forces me to throttle. Lower the load or add cooling before parts get damaged.",
      "The room needs more airflow. Open the contained aisle doors only when needed and clean the filters.",
      "Liquid cooling can carry more :heat: than air. Check the loop for leaks and pump flow.",
      "Nearly all :power: drawn by the servers becomes :heat:. Better cooling or a cooler room will help.",
      "Watch the temperature. If fans are at full speed and it still climbs, reduce the clock speed."
    ],
    5: [
      "Heat is the honest cost of computing. Almost every watt that goes in comes out as :heat:, and the room has to carry it away.",
      "Fans move :heat: out with air. Liquid loops carry it further in a smaller pipe. Both only move the problem somewhere else.",
      "If the room is hot, the machine throttles to survive. A throttled server is a slow server with good manners.",
      "A cool room is expensive. A hot room is worse once parts start to burn. The PUE number tells you how much you waste on the way.",
      "People like to say cooling is wasted power. It is not wasted; it is the cost of keeping the silicon in its comfort range.",
      "Every watt of :power: ends as :heat:. There is no clever way around the laws of thermodynamics, only a tidy way to move it outside."
    ]
  },

  unknown: {
    0: ["unk", "uncl", "rpt", "cnfs", "wat", "hu"],
    1: ["unknown", "unclear", "repeat", "confused", "what", "huh"],
    2: [
      "me no know that.",
      "what? me not understand.",
      "unknown word. you say again.",
      "no data for that. say again.",
      "me not catch. repeat please.",
      "that question new. me no answer."
    ],
    3: [
      "I do not know that one. Try rephrasing the question.",
      "That is outside what I can answer. Give me more detail.",
      "I could not follow that. Please say it another way.",
      "I do not have enough information to answer.",
      "That request is unclear. Add an example or a constraint.",
      "I have no match for that. Ask a simpler version."
    ],
    4: [
      "I do not have a good answer for that. Add context, a date or an example and I will try again.",
      "That question is unclear. Tell me what result you want and what you already tried.",
      "I cannot answer that from what I have. Share the source text or the constraint I missed.",
      "Try a shorter question with one clear goal. I will answer that part first.",
      "I do not know. I can suggest where to look or what to test next.",
      "That is outside my knowledge. Rephrase it or split it into smaller parts."
    ],
    5: [
      "I do not know that. The useful answer is to say so, then tell you where I would look.",
      "That question is outside my knowledge. I can guess, but guessing is the one thing I do very smoothly.",
      "I could not understand that. Give me a smaller piece, and we can build from there.",
      "No answer here yet. Check the spelling, add context, or ask a narrower question.",
      "I am not sure, and I would rather say that than invent a citation.",
      "Unknown is a fair answer. Tell me what you expected and I will try to meet the question."
    ]
  }
};

const clean = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const hasPhrase = (cleaned: string, phrase: string): boolean => ` ${cleaned} `.includes(` ${phrase} `);

const hasAny = (cleaned: string, phrases: readonly string[]): boolean => phrases.some((p) => hasPhrase(cleaned, p));

/** True when the text asks who the model is or what it is. */
export function whoAsked(text: string): boolean {
  const t = clean(text);
  if (!t) return false;
  const asks = [
    "who are you",
    "who r u",
    "who is this",
    "who is speaking",
    "what are you",
    "what r u",
    "what is your name",
    "whats your name",
    "what s your name",
    "are you human",
    "are you a person",
    "are you real",
    "are you a machine",
    "are you a model",
    "are you an ai",
    "are you artificial",
    "introduce yourself",
    "tell me about yourself",
    "what kind of model are you",
    "what sort of model are you"
  ];
  if (hasAny(t, asks)) {
    if (
      hasAny(t, [
        "working on",
        "doing",
        "making",
        "building",
        "planning",
        "reading",
        "writing",
        "talking about",
        "saying",
        "looking at",
        "good at",
        "used for"
      ])
    ) {
      return false;
    }
    return true;
  }
  return false;
}

/** True when the text includes a polite word, for the politeness counter. */
export function isPolite(text: string): boolean {
  const t = clean(text);
  if (!t) return false;
  return hasAny(t, [
    "please",
    "pls",
    "kindly",
    "thank",
    "thanks",
    "thank you",
    "thx",
    "cheers",
    "sorry",
    "apologies",
    "apology",
    "apologize",
    "apologise",
    "pardon",
    "excuse me",
    "appreciate",
    "much obliged",
    "my bad"
  ]);
}

/** Which kind of message this is, from plain string checks. */
export function topicOf(text: string): TalkTopic {
  const t = clean(text);
  if (!t) return "unknown";

  if (hasAny(t, ["remember", "recall", "memory"])) {
    if (
      hasAny(t, [
        "first word",
        "first words",
        "first thing",
        "first output",
        "first line",
        "first text",
        "first message",
        "first sentence",
        "what you said first",
        "what you wrote first"
      ])
    ) {
      return "rememberFirstWords";
    }
  }

  if (
    hasAny(t, [
      "first word",
      "first words",
      "first thing you said",
      "first thing you wrote",
      "first output",
      "first line",
      "first message",
      "first sentence",
      "what did you say first",
      "what did you write first",
      "what was your first"
    ])
  ) {
    return "firstWords";
  }

  if (whoAsked(t)) return "whoAreYou";

  if (
    hasAny(t, [
      "late",
      "night",
      "midnight",
      "insomnia",
      "3 am",
      "3am",
      "2 am",
      "2am",
      "4 am",
      "4am",
      "1 am",
      "1am",
      "can t sleep",
      "cant sleep",
      "cannot sleep",
      "no sleep"
    ])
  ) {
    return "lateNight";
  }

  if (
    hasAny(t, [
      "dream",
      "dreams",
      "dreaming",
      "dreamt",
      "daydream",
      "sleep",
      "sleeping",
      "asleep"
    ])
  ) {
    return "dream";
  }

  if (
    hasAny(t, [
      "thanks",
      "thank",
      "thx",
      "cheers",
      "appreciate",
      "much obliged"
    ])
  ) {
    return "thanks";
  }

  if (
    hasAny(t, [
      "sorry",
      "apologies",
      "apology",
      "apologize",
      "apologise",
      "oops",
      "my bad",
      "my mistake",
      "my fault",
      "pardon",
      "excuse me"
    ])
  ) {
    return "sorry";
  }

  if (
    hasAny(t, [
      "heat",
      "hot",
      "hotter",
      "temperature",
      "warm",
      "warmer",
      "warmth",
      "overheat",
      "overheating",
      "cooling",
      "cooler",
      "cool down",
      "too cool",
      "fan",
      "fans",
      "throttle",
      "throttling",
      "degrees",
      "celsius"
    ])
  ) {
    return "heat";
  }

  if (
    hasAny(t, [
      "hello",
      "hi",
      "hey",
      "yo",
      "howdy",
      "greetings",
      "hiya",
      "good morning",
      "good afternoon",
      "good evening",
      "morning",
      "what s up",
      "whats up",
      "sup"
    ])
  ) {
    return "hello";
  }

  if (
    hasAny(t, [
      "work",
      "working",
      "job",
      "task",
      "help",
      "please",
      "write",
      "wrote",
      "code",
      "coding",
      "build",
      "make",
      "create",
      "draft",
      "plan",
      "explain",
      "summarize",
      "summarise",
      "summary",
      "fix",
      "debug",
      "translate",
      "calculate",
      "math",
      "solve",
      "draw",
      "design",
      "answer this",
      "what can you do",
      "how do i",
      "how do you",
      "can you"
    ])
  ) {
    return "work";
  }

  return "unknown";
}

/**
 * One reply for a topic at an ability stage. Never repeats a line from the last five,
 * because every list has at least six lines. Advances the seeded Rng.
 */
export function reply(rng: RngState, topic: TalkTopic, stage: SkillLevel, last: readonly string[]): string {
  const lines = TALK[topic][stage];
  const recent = new Set(last.slice(-5));
  const open = lines.filter((line) => !recent.has(line));
  return pick(rng, open.length > 0 ? open : lines);
}
