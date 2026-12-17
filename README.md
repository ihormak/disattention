# disattention

One page. It opens under heavy cloud and says nothing. Wait about two minutes, or
wave at it for about ten seconds, and the sky clears. Only then do the words appear.

One cloud is a little darker than the rest. Pressing it plays the Aria from Bach's
Goldberg Variations; pressing it again pauses. The small pixel cloud in the corner
plays Bach's Prelude in C as 8-bit music instead.

## Files

Everything served is in `site/`:

- `index.html`: the words and the contact link
- `style.css`: the clear sky, the type, and the timing of the words
- `sky.js`: the clouds (a WebGL fragment shader), the clearing, and both kinds of music
- `aria.mp3`: the Aria, fetched only when the storm cloud is pressed

No build step, no dependencies, no tracking. Open `site/index.html` in a browser to run it.

Hosted on Cloudflare as static files: `npx wrangler deploy` uploads `site/`.

Without WebGL, without JavaScript, or with reduced motion turned on, there are no clouds
and the words are shown straight away.

## Music

J.S. Bach, Goldberg Variations BWV 988, Aria. Played by Kimiko Ishizaka for the
Open Goldberg Variations and released into the public domain (CC0). Re-encoded
here at 96 kbps from the copy on Wikimedia Commons.

The 8-bit Prelude in C (BWV 846) is not a recording: `sky.js` holds the notes and
plays them on a triangle wave.
