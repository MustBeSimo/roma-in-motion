const plain = (s) =>
  s
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#\d+;/g, (t) => String.fromCharCode(Number(t.slice(2, -1))))
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
export async function getNotices(roads) {
  const url = new URL('https://romamobilita.it/wp-json/wp/v2/infomobilita')
  url.searchParams.set('per_page', 60)
  url.searchParams.set('_fields', 'title,link,date_gmt,content')
  const r = await fetch(url, { signal: AbortSignal.timeout(13000) })
  if (!r.ok) throw Error('RSM HTTP ' + r.status)
  const news = []
  for (const item of await r.json()) {
    const date = Date.parse(item.date_gmt + 'Z'),
      href = item.link,
      title = plain(item.title.rendered)
    if (!href.startsWith('https://romamobilita.it/') || Date.now() - date > 72 * 36e5) continue
    const content = (title + ' ' + plain(item.content.rendered)).toLowerCase()
    const matches = [...roads].filter((n) => content.includes(n.toLowerCase()))
    if (matches.length) news.push({ date, href, title, roads: matches })
  }
  return news
}
