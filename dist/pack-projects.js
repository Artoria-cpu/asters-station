const projects = [
  {
    name: 'A Day on an Island',
    url: 'https://zwang65.itch.io/a-day-on-an-island',
    cover: './assets/cards/a-day-on-an-island.webp',
    description: [
      'The sheriff calls you to an island to reconstruct a murder victim. You control the detective’s two hands independently, and each can reach a different part of the table.',
      'Fit the pieces back together and try another reconstruction. Each attempt can uncover a clue that changes your reading of the murder. Five arrangements lead to five different endings.'
    ],
    controls: 'Left and right mouse buttons control the corresponding hands. Hold and drag to assemble.',
    jam: 'Spring 2026 ArtCenter Game Jam · February 13, 2026',
    role: 'Lead 2D artist and narrative designer.',
    notes: [
      'I worked with the team to set the art direction, reviewed every asset, and drew the UI and some of the textures. I also designed the story the player uncovers through repeated reconstructions.',
      'Reviewing the art while writing the story taught me how to divide work across the team and keep both on schedule.'
    ]
  },
  {
    name: 'Just Another Mushroom Poisoning Case',
    url: 'https://cyberfish-07.itch.io/high-on-mushroom',
    cover: './assets/cards/mushroom-poisoning-case.webp',
    description: [
      'After eating a poisonous mushroom on the way home, an office worker starts hallucinating. The street no longer fits together, but they can switch between a 3D world and a flat 2D platformer.',
      'Use boxes and trash cans to make a path to the exit. Switching dimensions changes the speed and pitch of the sound as well as the contrast of the scene.'
    ],
    controls: 'WASD in 3D, A and D in 2D. Press Space to jump.',
    jam: 'Spring 2025 ArtCenter Game Jam · March 21, 2025',
    role: 'Game designer, level designer and lead 2D artist.',
    notes: [
      'I proposed several of the mechanics, led the visual design, and finished the level layouts. I also worked on programming, story and pixel art.',
      'The jam gave me practice iterating on prototypes under pressure. Letting the player change dimensions made the hallucination something they could use to solve a level.'
    ]
  },
  {
    name: 'Serial Deminer',
    url: 'https://drcharless-scp.itch.io/serial-deminer',
    cover: './assets/cards/serial-deminer.webp',
    description: [
      'You play a miner trying to blast a route from start to finish across eight levels. Listen to the detector and mark buried charges with beacons as you search.',
      'Each level gives you a limited supply of bombs. Work out where to set off a chain reaction that reaches every charge.'
    ],
    controls: 'WASD to move, mouse to look, Q to switch tools.',
    jam: 'Fall 2024 ArtCenter Game Jam · October 31, 2024',
    role: 'Game designer, level designer and lead 3D artist.',
    notes: [
      'I worked on the game and level design and led the 3D art. I followed the project from our first brainstorm through dividing up the work and building a playable game.',
      'The deadline gave me practice developing ideas quickly with teammates. During judging, reviewers singled out the visual style and the chain-reaction mechanic.'
    ]
  },
  {
    name: 'Everything is Alive',
    url: 'https://zwang65.itch.io/everything-is-alive',
    cover: './assets/cards/everything-is-alive.webp',
    description: [
      'You are a virus trying to steal data from a computer. The desktop becomes a platforming course while the user tries to click you out of existence.',
      'Use a second jump and a dash to weave past pop-ups. A black hole advances from the left, so waiting for a clear route can be as risky as jumping.'
    ],
    controls: 'A and D to move, Space to double-jump, Shift to dash.'
  },
  {
    name: 'Praziquantel',
    url: 'https://boom-guy.itch.io/praziquantel',
    cover: './assets/cards/praziquantel.webp',
    description: [
      'Two players share one body. As the human, collect medicine, bandages and food to heal and drive out the parasite. As the parasite, damage limbs to slow the host and use timed inputs to spread the infection.',
      'The human wins at full health. The parasite wins at full infection. If the host’s health hits zero, both players lose. Sometimes repairing the limb you just damaged is what keeps you in the game.'
    ],
    controls: 'As the human, move with A/D and pick up items with Q/E. As the parasite, move with the left and right arrows, left-click to infect, and right-click to damage or repair a limb.',
    jam: 'Fall 2025 ArtCenter Game Jam · October 17, 2025',
    role: 'Lead 2D artist and gameplay programmer.',
    notes: [
      'I led the team in setting the visual style, drew many of the textures, and programmed parts of the core gameplay in Unity.',
      'Splitting my time between art and code taught me to plan a short project, coordinate with teammates in other roles, and take an idea through to a working feature.'
    ]
  },
  {
    name: 'Voices',
    slug: 'voices',
    cover: './assets/cards/voices.webp',
    description: [
      'Voices is a time-loop game played through Twitch chat. On her way home, a girl starts hearing voices in her head. The voices are the viewers, who were once possessed themselves, while red fake comments from a fake tutorial player try to lead her to a possession mirror.',
      'There is no controller. Viewers type in chat and a keyword system turns their words into actions. At each danger the game slows to 0.2x and chat has 15 seconds to vote, and she does whatever gets the most votes. When she dies the scene resets. She forgets, but the viewers remember.'
    ],
    controls: 'Type in Twitch chat during each 15-second slow-motion window, for example “wave at the driver” or “run to the bucket”. The most-voted action wins.',
    course: 'ArtCenter course project · Game Design Challenges · Twine / Time',
    role: 'Game designer, AI art and AI programming adjustments, in a team of two.',
    notes: [
      'Each event has its own keyword list, including common misspellings, and priority rules settle conflicts: at the fire barrel, “bucket” beats “water”. Outside the votes she repeats viewers’ words about 40% of the time and answers words like help, calm and thanks, so viewers can see they were heard.',
      'In playtests with 15 players, slow-motion voting was the most memorable part and the biggest problem was not knowing what to type. We made her respond to people’s names and say when she can’t understand a message, reworked the levels, and added endings chosen by keyword. How many words the game understands decides whether players feel understood.'
    ]
  },
  {
    name: 'Data Deforestation',
    slug: 'data-deforestation',
    cover: './assets/cards/data-deforestation.webp',
    description: [
      'Cut down as many trees as you can to clear space for a data center. Keep your chainsaw’s battery revved, saw through the trunks, and shake off the animals trying to stop you.',
      'The game is played with a cardboard chainsaw we built. Pull its starter cord to rev the engine in the game, and move and shake the controller to saw down trees and throw off animals.'
    ],
    controls: 'Pull the cord to rev the engine. Move and shake the chainsaw to saw and to shake off animals.',
    course: 'ArtCenter course project · Alt Ctrl · Challenge 01: Cardboard · Fall 2026',
    role: 'Main cardboard engineer: designed and built the controller hardware, in a team of three.',
    notes: [
      'Inspired by the rubber-band resistance of the Nintendo Labo fishing rod, the controller uses a spool wound with string and rubber bands. The input wire runs through the spool’s hollow core so it can spin without tangling, and an exposed end of the wire touches ground as it turns, which triggers the rev. The blade was laser-cut from cardboard in five parts.',
      'A controller is not finished when it first works. Anything that can shift will eventually shift, so we stress-tested early, raised the sensitivity of sawing and shaking, added a handle to the cord, visual indicators and a tutorial, and gave the controller a chainsaw shell, because how it looks tells players how to use it.'
    ]
  },
  {
    name: 'Warehouse Skateboard',
    slug: 'warehouse-skateboard',
    cover: './assets/cards/warehouse-skateboard.webp',
    description: [
      'You are a skateboard cruising through a warehouse skatepark. Land tricks to rack up points before time runs out.',
      'There is no controller to hold. A Leap Motion sensor reads your right hand: hold it flat to cruise, move it left and right to steer, and switch between hand gestures to pull off an ollie, a pop shove-it, a kickflip or a grind.'
    ],
    controls: 'Right hand flat, palm down, to cruise; move it sideways to steer. Raise hand and arm for an ollie, make a V sign for a pop shove-it, flip to palm up for a kickflip, and make a fist to grind a rail.',
    course: 'ArtCenter course project · Alt Ctrl · Challenge 03: Leap Motion · Fall 2026',
    role: 'Map and level design, in a team of four.',
    notes: [
      'I built the map and levels. After the first playtest, players said they needed a better reason to move around the map, so I redesigned the level as the warehouse skatepark it is now.',
      'Playtesters found the gestures hard to read and did not know which ones to make, and one wrote that their arm hurt. We changed the gesture set, added a tutorial and camera movement, and focused the game on tricks and how they feel. Lessons we took away: teach the controls, work with what players expect, and don’t ask a controller to do something it can’t.'
    ]
  }
];

export const packCards = [...projects];
