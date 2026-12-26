import type { RunDiagram } from '../detailTypes';

export const clipperRun: RunDiagram = {
  phases: [
    {
      name: 'Find clips',
      steps: [
        {
          id: 'start',
          name: 'Start the run',
          tools: 'Daily schedule',
          says: 'A schedule starts the run every day.',
          more: 'Nobody has to press a button. One run carries clips through every step below.',
        },
        {
          id: 'history',
          name: 'Load the history',
          tools: 'Saved state',
          says: 'Clipper loads what it has already posted.',
          more: 'The history holds past clips, past uploads and the queue, so the same moment is not posted twice.',
        },
        {
          id: 'queue',
          name: 'Check the queue',
          tools: 'Clips I picked by hand',
          says: 'The queue is empty, so Clipper looks for clips itself.',
          more: 'I can add a clip to the queue at any time. Queued clips go before anything Clipper finds.',
        },
        {
          id: 'find',
          name: 'Search Twitch',
          tools: 'Twitch API',
          says: 'It searches Twitch for popular clips from many creators.',
          more: 'At least half of the candidates are recent. The rest can be older clips that drew a lot of views.',
        },
      ],
    },
    {
      name: 'Pick the best',
      steps: [
        {
          id: 'download',
          name: 'Download',
          tools: 'yt-dlp',
          says: 'It downloads the candidates.',
          more: 'A clip has to be at least 720p.',
        },
        {
          id: 'transcribe',
          name: 'Transcribe',
          tools: 'faster-whisper',
          says: 'Speech recognition writes down what is said in each clip.',
          more: 'The later checks and the scoring read this transcript.',
        },
        {
          id: 'filter',
          name: 'Filter',
          tools: 'Length, repeats, safety',
          says: 'Clips that are repeats, too long or not brand safe drop out.',
          more: 'A clip runs from 10 seconds to 3 minutes. The safety check reads both the title and the transcript.',
        },
        {
          id: 'score',
          name: 'Score',
          tools: 'Language model',
          says: 'A language model scores how clear and entertaining each clip is.',
          more: 'Its score is 70% of the ranking. Views and age are part of the rest. It also suggests an opening line, and a second model takes over if the first one fails.',
        },
      ],
    },
    {
      name: 'Make and publish',
      steps: [
        {
          id: 'edit',
          name: 'Edit the Short',
          tools: 'FFmpeg, vision model',
          says: 'FFmpeg turns the clip into a vertical video with captions.',
          more: 'The clip sits over a blurred background. When Clipper finds a webcam, it goes in a strip at the top. A vision model checks which game is on screen.',
        },
        {
          id: 'check',
          name: 'Check the text',
          tools: 'Title and description',
          says: 'The title and description get one last safety check.',
          more: 'This text is written during the run, so it is checked again before it goes public.',
        },
        {
          id: 'publish',
          name: 'Schedule',
          tools: 'YouTube Data API',
          says: 'The Short is uploaded to YouTube and takes the next open slot.',
          more: 'There are two slots a day, at 3:00 PM and 7:00 PM Eastern.',
        },
        {
          id: 'save',
          name: 'Save and report',
          tools: 'Discord',
          says: 'Clipper saves the history and sends me the result.',
          more: 'The next run starts from this history. It is saved even when a run fails partway.',
        },
      ],
    },
  ],
  routes: [
    {
      id: 'auto',
      label: 'Automatic pick',
      note: 'Clipper finds and ranks the clips on its own.',
      skips: [],
      says: {},
    },
    {
      id: 'queue',
      label: 'My queue',
      note: 'A clip I picked by hand skips the search and the scoring.',
      skips: ['find', 'score'],
      says: {
        queue: 'A clip I picked is waiting, so it goes first.',
        download: 'It downloads the clip I picked.',
        transcribe: 'Speech recognition writes down what is said in the clip.',
        filter: 'A clip I picked still has to pass the safety check.',
      },
    },
    {
      id: 'fallback',
      label: 'Nothing good',
      note: 'No clip scores well enough, so Clipper falls back to the best safe one.',
      skips: [],
      says: {
        find: 'Too few new clips turn up, so the search looks further back.',
        score: 'No clip scores high enough, so the best safe one goes on.',
      },
    },
  ],
  alt: 'A schedule starts Clipper every day. It loads the history of past posts and checks the queue of clips I picked by hand. If the queue is empty, it searches Twitch. It downloads the candidates with yt-dlp, transcribes them with faster-whisper, and drops repeats, clips of the wrong length and clips that are not brand safe. A language model scores the rest. FFmpeg turns the pick into a vertical Short with captions, the title and description get a safety check, and the YouTube Data API schedules it. Clipper then saves the history and reports to me on Discord. A clip from my queue skips the search and the scoring. When no clip scores well enough, the best one that passed the safety check is used.',
};
