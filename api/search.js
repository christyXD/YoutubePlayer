// Recherche dans tout YouTube, par l'API officielle. Sans la clé YOUTUBE_API_KEY dans Vercel, elle répond 501 et la page ne montre que la playlist.
module.exports = async (request, response) => {
  const key = process.env.YOUTUBE_API_KEY, words = String(request.query.q ?? '').trim().slice(0, 100);
  if (!key) return response.status(501).json({ error: 'no key' });
  if (!words) return response.status(200).json([]);
  const ask = new URLSearchParams({ part: 'snippet', type: 'video', videoEmbeddable: 'true', videoCategoryId: '10', maxResults: '12', q: words, key });
  const answer = await fetch(`https://www.googleapis.com/youtube/v3/search?${ask}`);
  if (!answer.ok) return response.status(502).json({ error: 'youtube' });
  const plain = text => text.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const { items = [] } = await answer.json();
  response.setHeader('Cache-Control', 's-maxage=86400');
  response.status(200).json(items.map(({ id, snippet }) => ({ id: id.videoId, title: plain(snippet.title), author: plain(snippet.channelTitle) })));
};
