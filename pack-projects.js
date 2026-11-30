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
  }
];

export const packCards = [...projects, ...Array(9 - projects.length).fill(null)];
