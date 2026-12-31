# NY2027

Full-screen YouTube playlist player for a TV, with the visual effects of Dynamic Island for Windows. Static page, no build step.

- `index.html`, `tv.js`, `menu.js`, `player.js`, `ear.js`, `scene.js`: the page. `engine/`: effect modules copied from the app (`dust.js` has softer filaments here).
- `beats/`: bass hits, levels and tempo of each song (no audio), made by `nouveaux-sons.bat` (`node tools/learn.mjs`) on a PC with Edge or Chrome. Songs without one get a simulated beat.
- `?list=PLAYLIST_ID` plays another public or unlisted playlist.
- `api/search.js` searches all of YouTube. It needs a `YOUTUBE_API_KEY` environment variable in Vercel (YouTube Data API v3).
