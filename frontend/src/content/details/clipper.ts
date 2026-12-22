import type { Detail } from '../detailTypes';
import { node, link } from '../diagramBuilders';

export const clipper: Detail = {
  slug: 'clipper',
  kind: 'project',
  name: 'Clipper', // CL-01
  summary:
    'An automation pipeline that turns YouTube and Twitch clips into captioned, upload-ready YouTube Shorts. One command runs every step, from fetching clips to uploading.', // CL-02
  stack: 'TypeScript, Node.js, FFmpeg, yt-dlp, faster-whisper, YouTube Data API, Twitch Helix API', // CL-03
  links: [{ label: 'Watch the channel', href: 'https://www.youtube.com/@TheCliper-er' }], // CL-04
  notice: 'The code is private.', // CL-05
  media: {
    kind: 'reveal',
    src: '/media/clipper-run.mp4',
    poster: '/media/clipper-run-poster.webp',
    label:
      'Animation of the Clipper pipeline: a long stream narrows to its best moment, the stages from fetch to upload run, a 9:16 Short builds with a facecam split and captions, then Shorts queue into the 15:00 and 21:00 slots',
    caption: 'Long streams in, Shorts out',
  },
  diagram: {
    nodes: [
      node({
        id: 'run',
        label: 'Daily run script',
        sub: 'No schedule calls it yet',
        col: 1,
        y: 0,
        planned: true,
      }),
      node({ id: 'yt', label: 'YouTube channel', sub: 'Top videos', col: 0, y: 130 }),
      node({ id: 'tw', label: 'Twitch channel', sub: 'Top clips', col: 0, y: 234 }),
      node({ id: 'fetch', label: 'Fetch', sub: 'Candidate clips', col: 1, y: 182 }),
      node({ id: 'dl', label: 'Download', sub: 'yt-dlp', col: 2, y: 182 }),
      node({ id: 'an', label: 'Analyze', sub: 'Best engagement window', col: 3, y: 182 }),
      node({ id: 'fmt', label: 'Format', sub: 'FFmpeg, 1080x1920', col: 4, y: 182 }),
      node({ id: 'cap', label: 'Captions', sub: 'faster-whisper', col: 4, y: 340 }),
      node({ id: 'up', label: 'Upload', sub: 'YouTube API', col: 3, y: 340 }),
      node({ id: 'sh', label: 'Shorts channel', sub: '', col: 2, y: 340 }),
    ],
    edges: [
      link({
        from: 'yt',
        fromSide: 'r',
        to: 'fetch',
        toSide: 'l',
        text: 'YouTube channel and Twitch channel to Fetch: top videos and top clips.',
      }),
      link({ from: 'tw', fromSide: 'r', to: 'fetch', toSide: 'l', text: null }),
      link({
        from: 'fetch',
        fromSide: 'r',
        to: 'dl',
        toSide: 'l',
        text: 'Fetch to Download, yt-dlp.',
      }),
      link({
        from: 'dl',
        fromSide: 'r',
        to: 'an',
        toSide: 'l',
        text: 'Download to Analyze: finds the best engagement window.',
      }),
      link({
        from: 'an',
        fromSide: 'r',
        to: 'fmt',
        toSide: 'l',
        text: 'Analyze to Format, FFmpeg: 1080x1920, blurred background.',
      }),
      link({
        from: 'fmt',
        fromSide: 'b',
        to: 'cap',
        toSide: 't',
        text: 'Format to Captions, faster-whisper: optional, burned in.',
      }),
      link({
        from: 'cap',
        fromSide: 'l',
        to: 'up',
        toSide: 'r',
        text: 'Captions to Upload, YouTube API: OAuth2.',
      }),
      link({ from: 'up', fromSide: 'l', to: 'sh', toSide: 'r', text: 'Upload to Shorts channel.' }),
      link({
        from: 'run',
        fromSide: 'b',
        to: 'fetch',
        toSide: 't',
        text: 'Daily run script to Fetch: starts the run. The script exists, and no schedule calls it yet.',
        fromAt: 0.5,
        toAt: 0.5,
        planned: true,
      }),
    ],
    alt: 'A daily run script starts the pipeline. It fetches top videos from a YouTube channel and top clips from a Twitch channel, downloads them with yt-dlp, and finds the best engagement window. FFmpeg reformats the clip to 1080x1920 with a blurred background. Captions from faster-whisper are optional and burned in. The upload step publishes the Short to a YouTube channel through the YouTube API with OAuth2.',
  },
  built: [
    'A clips channel is repetitive work: find a clip, download it, find the best moment, crop it to vertical, caption it, upload it. Every step is mechanical, so I built the pipeline instead.', // CL-06
    'It fetches candidate clips from a source channel, downloads them with yt-dlp, finds the best engagement window, reformats to 1080x1920 with FFmpeg, burns in captions from faster-whisper and uploads through the YouTube Data API.', // CL-07
    'Facecam detection splits real webcams from IRL streams by crowd density. IRL footage runs 3.7 to 10.2 face detections per frame, against 0.6 to 2.6 for a genuine facecam.', // CL-08
  ],
  stats: [
    {
      figure: '3.0',
      label:
        'face detections per frame is the line between a webcam and an IRL stream. It passes all 5 true facecams and rejects all 5 IRL clips, calibrated on 15 real clips.', // CL-09
    },
    {
      figure: '387',
      label: 'tests pass.', // CL-11
    },
    {
      figure: '8 of 8',
      label:
        'real clips scored right by the caption detector. Five of the 8 came from repost accounts that had already burned in captions, and Clipper now skips its own burn on those.', // CL-11a
    },
  ],
};
