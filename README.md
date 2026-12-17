# disattention

One page. It opens under heavy cloud and says nothing. Wait about two minutes, or
wave at it for about ten seconds, and the sky clears. Only then do the words appear.

The small pixel cloud in the corner plays Bach's Prelude in C as 8-bit music, and
rains while it does. Pressing it again stops both.

## Files

Everything served is in `site/`:

- `index.html`: the words and the contact link
- `style.css`: the clear sky, the type, and the timing of the words
- `sky.js`: the clouds (a WebGL fragment shader), the clearing, and the music

No build step, no dependencies, no tracking. Open `site/index.html` in a browser to run it.

Hosted on Cloudflare as static files: `npx wrangler deploy` uploads `site/`.

Without WebGL, without JavaScript, or with reduced motion turned on, there are no clouds
and the words are shown straight away.

## Music

The Prelude in C (BWV 846) is not a recording: `sky.js` holds the notes and plays
them on a triangle wave, so there is no audio file.
