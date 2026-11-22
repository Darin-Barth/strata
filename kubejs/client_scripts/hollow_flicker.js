// The Hollow: the server says when a held light should flicker (kubejs/server_scripts/hollow_presence.js).
// The fog script (startup_scripts/hollow_fog.js) owns global.hollowFlicker, reads it and pulls the fog in, or with a
// shader pack on, deepens the darkness, for as long as it lasts.
NetworkEvents.dataReceived('hollow_flicker', event => {
  let ms = Number(event.data.getInt('ms')), depth = Number(event.data.getDouble('depth'))
  if (isNaN(ms) || ms <= 0) return
  const f = global.hollowFlicker
  if (!f) return
  f.until = Date.now() + Math.min(ms, 8000)
  f.depth = Math.max(0, Math.min(1, isNaN(depth) ? 0.6 : depth))
})
