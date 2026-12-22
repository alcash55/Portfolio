import type { Detail } from '../detailTypes';
import { node, link } from '../diagramBuilders';

export const golemMiners: Detail = {
  slug: 'golem-miners',
  kind: 'project',
  name: 'Golem Miners', // GM-01
  summary:
    'Dig deep, get rich, and try not to wake the golems. A co-op mining game for Steam, for one to eight players. Shafted & Sons Mining Co. drops your crew in Scree Hollow with a contract and nothing else. Dig through ground that breaks block by block, fight the stone golems that guard the deep lairs, and haul your gems back to camp to sell.', // GM-02
  status: {
    role: 'Prototype.',
    text: "Solo play covers digging, crafting, trading, roulette and the golem fights. The Chain, the blast that cracks Golem Prime's armor, is next. Co-op sessions connect, but client digging is off and host edits do not replicate yet.", // GM-03
  },
  stack: 'Unity 6, C#, Unity Test Framework', // GM-04
  // GM-05a. The build is served from /play/, which the deploy fills in.
  links: [{ label: 'Play in your browser', href: '/play/golem-miners/', desktopOnly: true }],
  playNote:
    'Single-player, about 62 MB, for a computer with a keyboard and mouse. Steam co-op does not run in a browser.',
  notice: 'The code is private.', // GM-05
  media: {
    kind: 'gallery', // GM-11
    slides: [
      {
        src: '/media/golem-gameplay.mp4',
        poster: '/media/golem-gameplay-poster.webp',
        caption: 'Camp',
        description:
          'Walk out of the forest, chop a tree for logs and enter the camp through its gate.',
        label:
          'Recording of Golem Miners in the browser build: walk into the forest, chop a tree for logs, enter the camp through its gate, then pan across the campfire and district signs',
      },
    ],
  },
  diagram: {
    nodes: [
      node({ id: 'input', label: 'Player input', sub: '', col: 0, y: 0 }),
      node({ id: 'hot', label: 'Hotbar, held item', sub: '', col: 1, y: 0 }),
      node({ id: 'dig', label: 'Digger, tool tier', sub: '', col: 2, y: 0 }),
      node({ id: 'sb', label: 'VoxelWorld.SetBlock', sub: '', col: 3, y: 0 }),
      node({ id: 'chunk', label: 'Chunk', sub: '', col: 4, y: 0 }),
      node({ id: 'mesh', label: 'Chunk mesh builder', sub: '', col: 4, y: 150 }),
      node({ id: 'screen', label: 'Screen', sub: '', col: 4, y: 300 }),
      node({ id: 'fish', label: 'FishNet', sub: 'Sessions only', col: 2, y: 150, planned: true }),
    ],
    edges: [
      link({
        from: 'input',
        fromSide: 'r',
        to: 'hot',
        toSide: 'l',
        text: 'Player input to Hotbar, held item.',
      }),
      link({
        from: 'hot',
        fromSide: 'r',
        to: 'dig',
        toSide: 'l',
        text: 'Hotbar to Digger, tool tier: reads what is in hand.',
      }),
      link({
        from: 'dig',
        fromSide: 'r',
        to: 'sb',
        toSide: 'l',
        text: 'Digger to VoxelWorld.SetBlock: every block change goes through it.',
      }),
      link({
        from: 'sb',
        fromSide: 'r',
        to: 'chunk',
        toSide: 'l',
        text: 'VoxelWorld.SetBlock to Chunk: updates the block.',
      }),
      link({
        from: 'chunk',
        fromSide: 'b',
        to: 'mesh',
        toSide: 't',
        text: 'Chunk to Chunk mesh builder: remeshes.',
      }),
      link({
        from: 'mesh',
        fromSide: 'b',
        to: 'screen',
        toSide: 't',
        text: 'Chunk mesh builder to Screen.',
      }),
      link({
        from: 'sb',
        fromSide: 'b',
        to: 'fish',
        toSide: 't',
        text: 'VoxelWorld.SetBlock to FishNet: replicated block edits are planned, dashed.',
        fromAt: 0.2,
        toAt: 0.8,
        planned: true,
      }),
    ],
    alt: 'Player input selects a hotbar slot, and the held item sets the tool tier that a dig reads. The dig calls VoxelWorld.SetBlock, the single method every block change goes through. It updates a chunk, the chunk mesh builder remeshes it, and the result reaches the screen. A dashed link shows the planned connection from SetBlock to FishNet for replicated block edits. FishNet already handles sessions, but block edits do not replicate yet.',
  },
  built: [
    'You arrive with nothing. Bare hands chop trees but cannot break stone, however long you swing. Wood and loose flint make a flint pickaxe at the camp workbench, and each better pickaxe opens harder rock, down to iron and gem veins. The tier comes from the item in your active hotbar slot, not from what is in your pack.', // GM-06
    'Golems sleep in lairs on the way down, their gem eyes dark until something wakes them. Awake, they throw rock and aim ahead of a running miner. The Demi fights with smaller golems at its side, so you duck behind the calcite spars of its lair. Its floor stays sealed while it lives. Kill it and the floor opens onto the stair down to Golem Prime, who hears the whole lair and never forgets a miner. Prime takes a tenth of every hit until the Chain blast cracks its armor. Golems drop rough gems, and their health is set by the size of your crew when they wake.', // GM-06a
    'Gemma Weigh buys rough gems at camp for 120 gold each. Then Roland Dyce makes his pitch: a 100% chance to double your money at his roulette table, which he runs from a hideout off the contract route. The wheel is a fair European one. Red or black pays even money, and the green zero takes every outside bet. Stakes run from 1 to 1,000 gold.', // GM-06b
    'Each session picks a new seed. Mountains change place and height, and the dig site and its tunnels rotate around camp. The camp itself stays put: a company gateway, a campfire plaza and six districts whose NPCs buy and sell. More of their stock unlocks as your contract level rises.', // GM-07
    'Every block change goes through one method, `VoxelWorld.SetBlock`. That choke point is what makes co-op workable. A dig can travel as a block position and type, about 13 bytes, instead of a mesh to sync. FishNet sessions already run, and replicated digs are the next milestone.', // GM-08
    "The game's one scene is assembled in code, because a scene file invites merge conflicts and does not review as a diff.", // GM-08b
  ],
  stats: [
    {
      figure: '1,815',
      label: 'EditMode tests, 0 failing. One manual timing test is skipped.', // GM-09
    },
    {
      figure: '7 GB to 198 MB',
      label:
        'of heap while building the world in the browser build. Each vertex read the mesh normals, and each read copied the whole array. Reading them once also brought world generation to under a second.', // GM-09a
    },
  ],
};
