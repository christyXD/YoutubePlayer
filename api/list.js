// Les morceaux de la playlist, relus pendant que le site tourne. Cinquante secondes de mémoire : même clé que la recherche, très peu de quota.
module.exports = async (request, response) => {
  const key = process.env.YOUTUBE_API_KEY, list = String(request.query.list ?? '');
  if (!key) return response.status(501).json({ error: 'no key' });
  if (!/^[\w-]{10,64}$/.test(list)) return response.status(400).json({ error: 'list' });
  const songs = [];
  let page = '';
  for (let i = 0; i < 10; i++) {
    const ask = new URLSearchParams({ part: 'snippet', maxResults: '50', playlistId: list, key });
    if (page) ask.set('pageToken', page);
    const answer = await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?${ask}`);
    if (!answer.ok) return response.status(502).json({ error: 'youtube' });
    const { items = [], nextPageToken } = await answer.json();
    // Sans chaîne : retiré ou privé.
    for (const { snippet } of items) if (snippet.videoOwnerChannelTitle) songs.push({ id: snippet.resourceId.videoId, title: snippet.title, author: snippet.videoOwnerChannelTitle, since: snippet.publishedAt });
    if (!(page = nextPageToken)) break;
  }
  response.setHeader('Cache-Control', 's-maxage=50');
  response.status(200).json(songs);
};
