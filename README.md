# NY2027

Full-screen YouTube playlist player for a TV, with the visual effects of Dynamic Island for Windows. Static page, no build step.

- `index.html`, `tv.js`, `menu.js`, `player.js`, `ear.js`, `scene.js`: the page. `engine/`: effect modules copied from the app (`dust.js` has softer filaments here).
- `?list=PLAYLIST_ID` plays another public or unlisted playlist.
- `api/search.js` searches all of YouTube. It needs a `YOUTUBE_API_KEY` environment variable in Vercel (YouTube Data API v3).
