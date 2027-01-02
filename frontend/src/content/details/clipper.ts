import type { Detail } from '../detailTypes';
import { clipperRun } from './clipperRun';

export const clipper: Detail = {
  slug: 'clipper',
  kind: 'project',
  name: 'Clipper',
  summary:
    'An automation pipeline that turns Twitch clips into captioned YouTube Shorts. It runs every day on a schedule, from finding clips to publishing them.',
  stack: 'TypeScript, Node.js, FFmpeg, yt-dlp, faster-whisper, YouTube Data API, Twitch Helix API',
  links: [{ label: 'Watch the channel', href: 'https://www.youtube.com/@TheCliper-er' }],
  notice: 'The code is private.',
  media: {
    kind: 'reveal',
    src: '/media/clipper-run.mp4',
    poster: '/media/clipper-run-poster.webp',
    label:
      'Animation of the Clipper pipeline: a long stream narrows to its best moment, the stages from fetch to upload run, a 9:16 Short builds with a facecam split and captions, then Shorts queue into two daily slots',
    caption: 'Long streams in, Shorts out',
  },
  run: clipperRun,
  built: [
    'A clips channel is repetitive work: find a clip, download it, find the best moment, crop it to vertical, caption it, upload it. Every step is mechanical, so I built the pipeline instead.',
    'Each day it searches Twitch for candidate clips, downloads them with yt-dlp, transcribes them with faster-whisper and has a language model score them. FFmpeg turns the best ones into 1080x1920 Shorts with burned-in captions, and the YouTube Data API schedules them.',
    'Facecam detection splits real webcams from IRL streams by crowd density. IRL footage runs 3.7 to 10.2 face detections per frame, against 0.6 to 2.6 for a genuine facecam.',
  ],
  stats: [
    {
      figure: '3.0',
      label:
        'face detections per frame is the line between a webcam and an IRL stream. I set it by measuring real clips of both kinds.',
    },
    {
      figure: '31 of 31',
      label:
        'real clips scored right by the caption detector: 20 with captions already burned in and 11 without. Clipper skips its own captions on a clip that has them.',
    },
  ],
};
