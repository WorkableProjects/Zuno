/**
 * The in-game codex: real ideas about computers, data centres and AI, one per entry.
 * Plain words, short sentences, no brands and no people. Era 10 entries say which parts are fiction.
 */
import type { CodexDef } from "../types";

export const CODEX: readonly CodexDef[] = [
  // ── Era 1: Desk ──
  {
    id: "codex-01",
    title: "Predicting the next letter",
    era: 1,
    body:
      "A small language model guesses the next letter or word from the text that came before it. " +
      "It does not look up a fixed answer. " +
      "It scores many possible next pieces and picks one. " +
      "The numbers, prices and model sizes in this game are invented for play."
  },
  {
    id: "codex-02",
    title: "Parts of a computer",
    era: 1,
    body:
      "A processor does the arithmetic, memory holds what is being worked on now, and storage keeps files when the power is off. " +
      "Memory is fast but small, while storage is slower and much larger. " +
      "A computer needs all three to run a program. " +
      "This is a simplified picture of a real machine."
  },
  {
    id: "codex-03",
    title: "Power supplies and heat",
    era: 1,
    body:
      "A power supply turns wall electricity into the low voltages the parts need. " +
      "The rating tells you how much of the drawn power reaches the parts and how much is lost as heat. " +
      "Almost all the power that reaches a computer ends up as heat, which must leave the room."
  },
  {
    id: "codex-04",
    title: "Boot and the power-on check",
    era: 1,
    body:
      "When a computer powers on, a small built-in program checks the main parts and finds something to start the operating system from. " +
      "If a part is missing or does not match, the boot stops before the screen comes up. " +
      "The error codes in this game are simplified and written to point at one fault at a time."
  },
  {
    id: "codex-05",
    title: "Bits and bytes",
    era: 1,
    body:
      "Computers store everything as bits, each one a zero or a one. " +
      "Eight bits make a byte, and a byte can hold one simple character or part of a number. " +
      "Memory and storage are measured in bytes because they hold those bits. " +
      "This is how a text file, a photo and a model all become numbers."
  },

  // ── Era 2: Garage ──
  {
    id: "codex-06",
    title: "Tokens",
    era: 2,
    body:
      "A language model does not read whole sentences at once. " +
      "Text is split into tokens, which are small pieces such as whole words or parts of words. " +
      "The model produces one token at a time until it chooses a stop token. " +
      "In this game tokens are counted simply, but real tokenizers split text in many uneven ways."
  },
  {
    id: "codex-07",
    title: "Token ids",
    era: 2,
    body:
      "Each token in a model's vocabulary has a number called an id. " +
      "The same word can become different tokens depending on spacing and context. " +
      "The model works with those numbers and turns them back into text at the end."
  },
  {
    id: "codex-08",
    title: "Training and inference",
    era: 2,
    body:
      "Training is the one-time job that adjusts a model's weights using examples. " +
      "Inference is using those fixed weights to answer each prompt. " +
      "Training can take a long time and needs far more computing power than a single answer. " +
      "The game keeps that difference in two separate steps."
  },
  {
    id: "codex-09",
    title: "Requests and throughput",
    era: 2,
    body:
      "A server can handle many requests, but each one needs computing time. " +
      "Throughput counts how many requests or tokens are finished each second, and latency measures how long one reply takes. " +
      "More hardware raises throughput, while queueing happens when requests arrive faster than they are served."
  },
  {
    id: "codex-10",
    title: "Price per token",
    era: 2,
    body:
      "Serving a model costs money for hardware, power and cooling. " +
      "A provider charges per token or per million tokens to cover those costs and make a profit. " +
      "If the price is too high, fewer customers ask; if it is too low, the queue grows and the bills do not. " +
      "The prices in this game are invented for play."
  },

  // ── Era 3: Server Closet ──
  {
    id: "codex-11",
    title: "Training changes weights",
    era: 3,
    body:
      "A model is a large set of numbers called weights. " +
      "During training, the model makes guesses and a loss value measures how wrong they are. " +
      "The training process nudges the weights a little to lower that loss. " +
      "Once training ends, the weights are fixed and inference uses them as they are."
  },
  {
    id: "codex-12",
    title: "Loss and learning",
    era: 3,
    body:
      "A loss curve shows how wrong the model is across training examples. " +
      "A falling curve means the model fits those examples better. " +
      "It does not prove the model will do well on new data, so a separate test set is needed. " +
      "The curves in this game are simplified for play."
  },
  {
    id: "codex-13",
    title: "Parameters and memory",
    era: 3,
    body:
      "The parameters of a model are the weights and other numbers it learns. " +
      "Each parameter takes space, so a bigger model needs more memory. " +
      "At 16 bits a parameter takes about two bytes, which means one million parameters take about two megabytes before any working memory. " +
      "Training also stores extra values, so it needs several times more memory than inference."
  },
  {
    id: "codex-14",
    title: "Overfitting and early stopping",
    era: 3,
    body:
      "A model overfits when it memorizes the training examples instead of learning the pattern. " +
      "It then does well on practice data and badly on new data. " +
      "Watching a separate validation set helps show when to stop training. " +
      "The game shows this as a best stop time, which is a simplification of real model tuning."
  },
  {
    id: "codex-15",
    title: "Air cooling",
    era: 3,
    body:
      "Servers pull cool air in through the front and push hot air out the back. " +
      "Fans and air conditioners move that heat away, and the fans themselves use power. " +
      "Nearly all the electricity a server draws becomes heat, so cooling is a large part of a data centre bill. " +
      "This game shows airflow with simple fans and racks."
  },

  // ── Era 4: Server Room ──
  {
    id: "codex-16",
    title: "Attention",
    era: 4,
    body:
      "Attention lets a language model decide which earlier tokens matter most for the next one. " +
      "It compares each token with the others and mixes their information. " +
      "This helps the model connect words that are far apart in a sentence. " +
      "The lines between words in this game are a simplified picture of that idea."
  },
  {
    id: "codex-17",
    title: "Context window",
    era: 4,
    body:
      "The context window is the stretch of recent text a model can look at while answering. " +
      "Everything outside that window is not available unless it is added again. " +
      "A longer context costs more memory and computing time for each request. " +
      "The context bar in this game is a simplified measure."
  },
  {
    id: "codex-18",
    title: "Memory and storage",
    era: 4,
    body:
      "Memory keeps the data a computer is using right now and is very fast, but it loses its contents when the power goes off. " +
      "Storage keeps files and model weights for later and is larger but slower. " +
      "A server needs memory to run a model and storage to keep its data and checkpoints. " +
      "This is a simplification, since real systems have several layers of both."
  },
  {
    id: "codex-19",
    title: "Cleaning data",
    era: 4,
    body:
      "Training data is often messy, with duplicates, broken text and unhelpful pages. " +
      "Cleaning removes junk, filters low quality text and protects private details. " +
      "A smaller clean set can train a better model than a larger dirty one. " +
      "The game reduces cleaning to a quality score, which is a simplification."
  },
  {
    id: "codex-20",
    title: "Low precision numbers",
    era: 4,
    body:
      "Weights are stored in low precision formats to save memory and speed up arithmetic. " +
      "A 16-bit number takes half the space of a 32-bit number, and an 8-bit number takes a quarter. " +
      "Smaller numbers can cost a little accuracy, so the trade must be tested. " +
      "The quantization steps in this game are simplified."
  },

  // ── Era 5: Cage ──
  {
    id: "codex-21",
    title: "Diffusion images",
    era: 5,
    body:
      "An image model starts with random noise instead of a blank page. " +
      "A diffusion process removes a little noise at each step, guided by the text prompt, until a picture appears. " +
      "The model has learned what noise patterns point toward real images. " +
      "The denoising demo in this game is a small stand-in, not a real image model."
  },
  {
    id: "codex-22",
    title: "Pictures as numbers",
    era: 5,
    body:
      "A digital picture is a grid of pixels, and each pixel is a set of numbers for color and brightness. " +
      "An image model works on those numbers and updates the grid repeatedly. " +
      "Early steps look like blurry noise and later steps gain edges and detail."
  },
  {
    id: "codex-23",
    title: "Graphics chips",
    era: 5,
    body:
      "Graphics chips, or accelerators, can do many multiplications in parallel. " +
      "Neural networks are built from huge numbers of multiplications and additions, so this fits well. " +
      "Each accelerator also needs its own fast memory to keep the math fed. " +
      "The compute numbers in this game are invented for play."
  },
  {
    id: "codex-24",
    title: "Bandwidth and bottlenecks",
    era: 5,
    body:
      "A fast chip still waits when the data it needs arrives too slowly. " +
      "Bandwidth measures how much data can move each second, while latency measures the delay before it starts arriving. " +
      "A good machine balances computing, memory, storage and network so no single part starves the rest. " +
      "The game calls the tightest one a limit."
  },
  {
    id: "codex-25",
    title: "Batching",
    era: 5,
    body:
      "Serving one request at a time leaves much of a chip idle. " +
      "Batching groups several requests so the accelerator can process them together and use its capacity better. " +
      "Bigger batches raise throughput but need more memory and can add a small delay to each request. " +
      "The batching bonus in this game is simplified."
  },

  // ── Era 6: Data Hall ──
  {
    id: "codex-26",
    title: "Sound as waves",
    era: 6,
    body:
      "A microphone turns sound into a stream of numbers called samples, many times each second. " +
      "Speech models learn patterns in those samples and match them to words. " +
      "When the model speaks, the numbers are turned back into a vibrating signal. " +
      "The waveforms in this game stand in for that process."
  },
  {
    id: "codex-27",
    title: "Video as frames",
    era: 6,
    body:
      "A video is a series of still pictures shown quickly enough to look like motion. " +
      "Each frame adds a lot of data, so video takes far more storage and bandwidth than text. " +
      "A video model must keep people and objects looking consistent from one frame to the next. " +
      "This game shows short clips and treats the hard consistency problem very simply."
  },
  {
    id: "codex-28",
    title: "Hot and cold aisles",
    era: 6,
    body:
      "Racks pull cool air in at the front and blow hot air out at the back. " +
      "If rows are arranged front to front and back to back, the cold and hot air streams do not mix. " +
      "Sealing the ends of an aisle with doors or curtains stops hot air from looping back. " +
      "This is a common real design, and the game shows one simple version."
  },
  {
    id: "codex-29",
    title: "PUE",
    era: 6,
    body:
      "Power Usage Effectiveness is total facility power divided by the power used by computing equipment. " +
      "A score of one is ideal, and any score above one means energy is spent on cooling, lighting or losses. " +
      "Lower is better, but a number close to one still has to be measured honestly. " +
      "The PUE values in this game are simplified for play."
  },
  {
    id: "codex-30",
    title: "Fibre and switches",
    era: 6,
    body:
      "Fibre cables carry data as short pulses of light, which can travel long distances at high speed. " +
      "Switches connect many machines so they can send data to one another. " +
      "Fast links matter when many servers train one model together, because they must share updates constantly. " +
      "The game reduces this network to a single bandwidth limit."
  },

  // ── Era 7: Liquid Campus ──
  {
    id: "codex-31",
    title: "Reasoning tokens",
    era: 7,
    body:
      "Some models write extra working text before giving a final answer, and those steps are called reasoning tokens. " +
      "They give the model more chances to break a problem into parts. " +
      "They also cost more compute and time, and a longer chain can still go wrong. " +
      "The thinking trail in this game is a simplified view of that process."
  },
  {
    id: "codex-32",
    title: "Limits of reasoning",
    era: 7,
    body:
      "A model can produce a reasonable looking chain of steps and still reach a wrong answer. " +
      "Confident text is not proof, because a model is predicting likely tokens rather than checking truth. " +
      "Asking it to show work can help, but the result still needs a check. " +
      "This game shows reasoning as extra compute that can be wasted."
  },
  {
    id: "codex-33",
    title: "Liquid cooling",
    era: 7,
    body:
      "Liquid cooling carries heat away from chips through pipes to a radiator or chiller. " +
      "Water or a special fluid can hold more heat than air and fits dense racks that air cannot cool well. " +
      "A leak is a serious risk, so loops are sealed and checked. " +
      "The liquid loops in this game are a simplification."
  },
  {
    id: "codex-34",
    title: "Distillation",
    era: 7,
    body:
      "Distillation trains a smaller model to copy the outputs of a larger one. " +
      "The small model is cheaper and faster to run, and it can keep much of the larger model's ability. " +
      "Some accuracy or rare skills may be lost in the trade. " +
      "The game's distillation step is simplified."
  },
  {
    id: "codex-35",
    title: "Power for data centres",
    era: 7,
    body:
      "A data centre needs power for its servers and for the cooling that removes their heat. " +
      "Electricity can come from solar panels, wind turbines, batteries or fossil fuel plants, and the mix changes through the day. " +
      "Matching supply to demand is hard because computing load can rise quickly. " +
      "The costs and numbers in this game are invented for play."
  },

  // ── Era 8: Power Plant ──
  {
    id: "codex-36",
    title: "Tools and agents",
    era: 8,
    body:
      "A tool lets a model call something outside itself, such as a calculator, a search or a small program. " +
      "An agent plans steps, calls tools, reads the results and decides what to do next. " +
      "This makes it more useful, but a wrong step can send the whole run off track. " +
      "The agents in this game are simplified and follow clear scripts."
  },
  {
    id: "codex-37",
    title: "Making electricity",
    era: 8,
    body:
      "Most power plants turn heat or falling water into motion that spins a generator. " +
      "Solar panels turn sunlight directly into electricity, and wind turbines use moving air. " +
      "Batteries store energy by moving charged particles, then release it later as electricity. " +
      "This is a simplified view, since real grids mix many sources at once."
  },
  {
    id: "codex-38",
    title: "Keeping the grid steady",
    era: 8,
    body:
      "The power grid must match supply and demand at every moment. " +
      "If demand rises or a plant trips off, voltage and frequency can fall unless other sources pick up the load. " +
      "Batteries can respond quickly, while large plants take longer to change output. " +
      "The outages in this game are simplified events."
  },
  {
    id: "codex-39",
    title: "Robots sense and act",
    era: 8,
    body:
      "A robot works in a loop of sensing, deciding and moving. " +
      "Cameras, distance sensors and encoders tell it where things are, and motors move it. " +
      "Real robots do well in narrow, planned tasks and poorly in messy places. " +
      "The errand drones in this game are a simplified picture of that work."
  },
  {
    id: "codex-40",
    title: "Safety testing",
    era: 8,
    body:
      "Before a model is released, teams test it on sets of prompts chosen to find failures. " +
      "Some tests look for wrong facts, harmful advice or ways to break the rules. " +
      "No test set covers everything, so safety work continues after launch. " +
      "The safety score in this game is simplified."
  },

  // ── Era 9: World Grid ──
  {
    id: "codex-41",
    title: "World models",
    era: 9,
    body:
      "A world model learns to predict what happens next in an environment when an action is taken. " +
      "It can be used to train robots or test plans without trying them in the real world. " +
      "Small errors can grow over time, so a world model must be checked against reality. " +
      "The tiny simulated town in this game is a simplified illustration."
  },
  {
    id: "codex-42",
    title: "The gap between simulation and reality",
    era: 9,
    body:
      "A simulation is always a simpler version of the real world, so it misses some details. " +
      "A model that works in simulation may fail when it meets dust, rain or a surprise. " +
      "Engineers add random changes during training and test on real hardware to narrow the gap. " +
      "The game shows this gap as a simple accuracy number."
  },
  {
    id: "codex-43",
    title: "Distributed training",
    era: 9,
    body:
      "A very large model may not fit on one machine, so training is split across many devices. " +
      "The work is divided by data or by parts of the model, and the devices share updates. " +
      "Communication can become the bottleneck, because every device must wait for the others. " +
      "The game reduces this to a bandwidth limit and a training speed."
  },
  {
    id: "codex-44",
    title: "Speed of light and distance",
    era: 9,
    body:
      "Data in fibre travels at about two thirds of the speed of light in vacuum, which is fast but not instant. " +
      "A round trip across an ocean takes tens of milliseconds before any server work begins. " +
      "This is why some systems keep copies of data closer to the people who use them. " +
      "The game's instant links between campuses are a simplification."
  },
  {
    id: "codex-45",
    title: "Privacy and trust",
    era: 9,
    body:
      "A data centre holds data that belongs to people, such as messages, photos and account details. " +
      "Good practice keeps personal data out of training sets, limits who can read it and encrypts it in storage and in transit. " +
      "A single leak or careless answer can break trust for a long time. " +
      "The trust score in this game is a simplified measure."
  },

  // ── Era 10: Orbit and beyond (fiction from here) ──
  {
    id: "codex-46",
    title: "Orbital racks",
    era: 10,
    body:
      "Orbital racks and the space data centres in this game are fiction. " +
      "Real satellites do carry computers into orbit and use solar panels for power. " +
      "In space there is no air, so heat must leave by radiation rather than fans. " +
      "Launch costs, repairs and debris are hard problems that the game skips."
  },
  {
    id: "codex-47",
    title: "Moon halls",
    era: 10,
    body:
      "Moon halls are fiction in this game. " +
      "The Moon has no air, so a real base would need sealed air, cooling that works in vacuum and power through fourteen Earth days of night at a site. " +
      "Radio signals to Earth take over a second each way, and building a hall there is far beyond current engineering."
  },
  {
    id: "codex-48",
    title: "The sun ring",
    era: 10,
    body:
      "The sun ring is fiction in this game. " +
      "A real structure close to the Sun would face extreme heat and radiation, and no material or ship can build such a ring today. " +
      "Solar power near the Sun is plentiful, but keeping hardware cool and sending the energy back is a huge problem. " +
      "The game includes the ring as a reward for reaching the end of the tree."
  },
  {
    id: "codex-49",
    title: "Cooling in vacuum",
    era: 10,
    body:
      "In vacuum there is no air to carry heat away, so fans do nothing. " +
      "A real spacecraft sheds heat by radiating infrared light from its surface, which is slow and needs large radiators. " +
      "The orbital cooling in this game is fiction that keeps the numbers simple. " +
      "Real cooling systems also use heat pipes and pumps to move heat to those radiators."
  },
  {
    id: "codex-50",
    title: "Light lag",
    era: 10,
    body:
      "Signals travel at the speed of light, so distance always adds delay. " +
      "A message to the Moon takes over a second each way, and a signal from Earth to a probe near Mars can take several minutes. " +
      "The instant links to orbital and Moon campuses in this game are fiction. " +
      "Real remote operations must plan around this lag."
  }
];
