// The Hollow's presence (Darin, Nov 21: "dark and empty, not scary"). One hidden number per player, dread
// (0-100), rises while they are out in the dark and falls in real light, near a lit Pale Beacon or beside
// another player. Everything here reads it:
//   sound      wind, crows, snapping branches, knocks, far bells and cries, closer and more often as dread rises
//   echo       footsteps that follow where you just walked and stop when you stop; they break off if you turn
//   lights     the held light flickers when the Follower is near; placed torches gutter out for good (a stick
//              drops); lanterns, campfires and the Pale Beacon hold
//   Follower   a tall figure that watches from the fog, then stands behind you, then creeps up while unseen;
//              looking at it sends it away. Left alone at full dread it stops hiding: a real Cave Dweller hunts
//   scenes     small things to find, placed ahead of you in the fog: a cold camp, a grave with your name,
//              a ring of candles that goes out, a lantern on a post, a scarecrow that turns to face you
//   stakes     low sanity makes dread climb up to 2.5 times as fast and torches die sooner
// Nothing here deals damage; the hunt's Cave Dweller is the mod's own mob under the Hollow's 40% damage cap.
// Never in creative or spectator, never inside a lit Pale Beacon's range.
// KubeJS server scripts share one scope: every top-level name here starts with "hollowPresence". Helpers
// from hollow_dread.js (hollowDreadYaw, hollowDreadLook, hollowDreadRand, hollowDreadPick, hollowDreadOk,
// hollowDreadSound, hollowDreadAngle) and hollow_beacon.js (hollowBeaconNear, hollowBeaconCovers) are used.
const hollowPresenceDim = 'strata:hollow'
const hollowPresenceState = {}
const hollowPresenceBaseGain = 0.13            // dread per second, alone in the dark at full sanity
const hollowPresenceFollower = 'cave_dweller:cave_dweller'
const hollowPresenceTorches = ['minecraft:torch', 'minecraft:wall_torch', 'minecraft:soul_torch', 'minecraft:soul_wall_torch']
const hollowPresenceAABB = Java.loadClass('net.minecraft.world.phys.AABB')

// [sound, least stage, weight, nearest, farthest, volume, lowest pitch, highest pitch]
const hollowPresenceFar = [
  ['minecraft:block.wood.break', 0, 4, 6, 11, 0.8, 0.5, 0.7],
  ['minecraft:block.azalea_leaves.break', 0, 3, 5, 9, 0.9, 0.6, 0.8],
  ['graveyard:entity.crow.ambient', 0, 3, 10, 20, 1.2, 0.7, 1.0],
  ['grim_and_bleak:church_bell', 0, 1, 40, 56, 4.0, 0.7, 0.8],
  ['graveyard:entity.crow.alarm', 1, 2, 12, 22, 1.4, 0.8, 1.0],
  ['grim_and_bleak:scary_sounds', 1, 3, 8, 16, 1.2, 0.9, 1.0],
  ['weeping_angels:knock', 1, 2, 5, 9, 1.0, 0.8, 1.0],
  ['minecraft:entity.fox.screech', 1, 1, 14, 22, 1.4, 0.6, 0.8],
  ['cave_dweller:cavenoise_1', 1, 1, 14, 24, 1.6, 0.9, 1.0],
  ['cave_dweller:cavenoise_2', 1, 1, 14, 24, 1.6, 0.9, 1.0],
  ['cave_dweller:cavenoise_3', 1, 1, 14, 24, 1.6, 0.9, 1.0],
  ['cave_dweller:cavenoise_4', 1, 1, 14, 24, 1.6, 0.9, 1.0],
  ['grim_and_bleak:howler_live', 2, 2, 20, 30, 2.0, 0.9, 1.0],
  ['grim_and_bleak:banshee_cry', 2, 1, 24, 34, 2.2, 0.9, 1.0],
  ['whispering_spirits:whisperone', 2, 1, 3, 5, 0.5, 1.0, 1.0],
  ['grim_and_bleak:death_wistle', 3, 2, 16, 24, 1.8, 0.9, 1.0],
  ['grim_and_bleak:skinwalker.scream', 3, 1, 18, 26, 1.8, 0.9, 1.0],
]
// Seconds between far sounds, by stage: [least, most].
const hollowPresenceFarGap = [[40, 60], [28, 44], [18, 30], [10, 18], [8, 14]]

const hollowPresenceStage = dread => dread < 25 ? 0 : dread < 50 ? 1 : dread < 75 ? 2 : dread < 95 ? 3 : 4
const hollowPresenceCmd = (server, cmd) => server.runCommandSilent(`execute in ${hollowPresenceDim} run ${cmd}`)
const hollowPresenceSay = (player, text) => player.displayClientMessage(Text.of(text).color(0x8A8F99).italic(), true)

const hollowPresenceGet = player => {
  let st = hollowPresenceState[player.username]
  if (!st) {
    st = hollowPresenceState[player.username] = {
      dread: Number(player.persistentData.getDouble('strata_hollow_dread')) || 0,
      nextFar: 0, nextBed: 0, nextBeat: 0, nextStalk: 0, nextTorch: 0, nextScene: 0, nextSave: 0,
      echoUntil: 0, echoNext: 0, echoLate: 0, echoQuiet: 0, trail: [], lastX: player.x, lastZ: player.z, moving: false,
      stalker: null, hunt: null, huntAfter: 0, since: Date.now(),
    }
  }
  return st
}
// Used by hollow_dread.js to pace its own events: 1 at no dread down to 0.5 at full.
const hollowPresencePace = player => {
  const st = hollowPresenceState[player.username]
  return st ? 1 - 0.5 * st.dread / 100 : 1
}

// Insanity from 0 (sane) to 1, as Sanity: Renewed stores it.
const hollowPresenceInsanity = player => {
  try {
    let v = Number(player['sanity_renewed$getSanity']().getSanity())
    return isNaN(v) ? 0 : Math.max(0, Math.min(1, v))
  } catch (e) {
    return 0
  }
}
const hollowPresenceAddInsanity = (player, amount) => {
  try {
    let s = player['sanity_renewed$getSanity']()
    s.setSanity(Math.max(0, Math.min(1, s.getSanity() + amount)))
  } catch (e) {}
}

// Feet height of open ground at x, z, the nearest to height y (within 8 blocks), or null. Leaves and logs
// don't count as ground: under a forest canopy the first open spot from above is a treetop.
const hollowPresenceGroundAt = (level, x, yy, z) => {
  const ground = level.getBlock(x, yy - 1, z)
  const gid = String(ground.id)
  if (gid === 'minecraft:air' || ground.blockState.canBeReplaced() || gid.indexOf('leaves') >= 0 || gid.indexOf('log') >= 0) return false
  const feet = level.getBlock(x, yy, z)
  // Moss carpets cover much of the Pale Garden's floor: something can stand on those.
  if (!(feet.blockState.canBeReplaced() || String(feet.id).indexOf('carpet') >= 0) || !feet.blockState.getFluidState().isEmpty()) return false
  return level.getBlock(x, yy + 1, z).blockState.canBeReplaced() && level.getBlock(x, yy + 2, z).blockState.canBeReplaced()
}
const hollowPresenceGround = (level, x, z, y) => {
  const base = Math.floor(y)
  for (let d = 0; d <= 8; d++) {
    if (hollowPresenceGroundAt(level, x, base - d, z)) return base - d
    if (d > 0 && hollowPresenceGroundAt(level, x, base + d, z)) return base + d
  }
  return null
}
// A point `dist` blocks from the player, `off` degrees round from where they face (180 = straight behind).
const hollowPresencePoint = (player, off, dist) => {
  const yaw = (hollowDreadYaw(player) + off) * Math.PI / 180
  return [player.x - Math.sin(yaw) * dist, player.z + Math.cos(yaw) * dist]
}
// Cosine of the angle between where the player looks and a point.
const hollowPresenceLooksAt = (player, x, y, z) => {
  const look = hollowDreadLook(player)
  const vx = x - player.x, vy = y - (player.y + 1.62), vz = z - player.z
  const len = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1
  return (vx * look[0] + vy * look[1] + vz * look[2]) / len
}
const hollowPresenceFlicker = (player, ms, depth) => {
  try {
    player.sendData('hollow_flicker', { ms: ms, depth: depth })
  } catch (e) {}
  hollowDreadSound(player, 'minecraft:block.candle.extinguish', player.x, player.y + 1, player.z, 0.5, 0.7)
}

// --- Sound ---------------------------------------------------------------------------------------------------
const hollowPresenceFarSound = (player, stage) => {
  let total = 0
  hollowPresenceFar.forEach(s => { if (s[1] <= stage) total += s[2] })
  let roll = Math.random() * total, pick = hollowPresenceFar[0]
  for (let i = 0; i < hollowPresenceFar.length; i++) {
    let s = hollowPresenceFar[i]
    if (s[1] > stage) continue
    roll -= s[2]
    if (roll < 0) { pick = s; break }
  }
  // Mostly from the sides and behind: a sound you have to turn towards.
  const off = Math.random() < 0.75 ? hollowDreadRand(70, 290) : hollowDreadRand(-70, 70)
  const p = hollowPresencePoint(player, off, hollowDreadRand(pick[3], pick[4]))
  hollowDreadSound(player, pick[0], p[0], player.y + hollowDreadRand(0, 3), p[1], pick[5], hollowDreadRand(pick[6], pick[7]))
  if (pick[0] === 'weeping_angels:knock') {
    player.server.scheduleInTicks(50, () => { if (hollowDreadOk(player)) hollowDreadSound(player, pick[0], p[0], player.y + 1, p[1], pick[5], 0.8) })
  }
}

// Footsteps that walk where the player walked a moment ago. Runs every 4 ticks while an episode is on.
const hollowPresenceEcho = (player, st, now) => {
  const trail = st.trail
  trail.push([player.x, player.y, player.z])
  if (trail.length > 50) trail.shift()
  if (now > st.echoUntil) return
  let at = null
  for (let i = trail.length - 1; i >= 0; i--) {
    let dx = trail[i][0] - player.x, dz = trail[i][2] - player.z
    if (dx * dx + dz * dz >= 36) { at = trail[i]; break }
  }
  if (at === null) return
  if (hollowPresenceLooksAt(player, at[0], at[1] + 1, at[2]) > 0.64) {   // turned to look: it breaks off
    st.echoUntil = 0
    st.echoQuiet = now + 60000
    if (hollowPresenceStage(st.dread) >= 2 && Math.random() < 0.5) {
      hollowDreadSound(player, Math.random() < 0.5 ? 'cave_dweller:flee_1' : 'cave_dweller:flee_2', at[0], at[1], at[2], 0.6, 1.0)
    }
    return
  }
  if (now < st.echoNext) return
  if (st.moving) st.echoLate = 2
  else if (st.echoLate-- <= 0) return     // two more steps after you stop, then nothing
  st.echoNext = now + 380 + Math.random() * 90
  hollowDreadSound(player, 'minecraft:block.grass.step', at[0], at[1], at[2], 0.9, 0.7)
  if (Math.random() < 0.2) hollowDreadSound(player, 'minecraft:block.azalea_leaves.step', at[0], at[1], at[2], 0.7, 0.8)
}

// --- The Follower ----------------------------------------------------------------------------------------------
const hollowPresenceVanish = (player, st, sound) => {
  const s = st.stalker
  if (!s) return
  st.stalker = null
  let e = s.entity
  if (e.isAlive()) {
    hollowPresenceCmd(player.server, `particle minecraft:large_smoke ${e.x} ${e.y + 1.5} ${e.z} 0.3 1 0.3 0.01 30 force ${player.username}`)
    if (sound) hollowDreadSound(player, sound, e.x, e.y + 1, e.z, 0.5, 1.0)
    e.discard()
  }
}
const hollowPresenceFace = (e, player) => {
  const face = (Math.atan2(player.z - e.z, player.x - e.x) * 180 / Math.PI) - 90
  e.setRotation(face, 0)
  e.setYHeadRot(face)
}
const hollowPresenceManifest = (player, st, stage, now) => {
  // Stage 1: far, at the edge of view. Stage 2: closer, behind. Stage 3: close behind.
  let x = 0, y = null, z = 0
  for (let tries = 0; tries < 6 && y === null; tries++) {
    let off = stage <= 1 ? (Math.random() < 0.5 ? -1 : 1) * hollowDreadRand(55, 75) : hollowDreadRand(130, 230)
    let dist = stage <= 1 ? hollowDreadRand(18, 26) : stage === 2 ? hollowDreadRand(11, 16) : hollowDreadRand(7, 10)
    let p = hollowPresencePoint(player, off, dist)
    x = Math.floor(p[0])
    z = Math.floor(p[1])
    y = hollowPresenceGround(player.level, x, z, player.y)
  }
  if (y === null) return false
  let e = player.level.createEntity(hollowPresenceFollower)
  e.setPosition(x + 0.5, y, z + 0.5)
  e.setNoAi(true)
  e.setSilent(true)
  e.setInvulnerable(true)
  e.addTag('hollow_follower')
  hollowPresenceFace(e, player)
  e.spawn()
  st.stalker = { entity: e, until: now + 20000, stage: stage, seenAt: 0, nextStep: now + 6000 }
  return true
}
// Every 4 ticks while a Follower stands.
const hollowPresenceFollowerTick = (player, st, now) => {
  const s = st.stalker
  let e = s.entity
  if (!e.isAlive() || !hollowDreadOk(player) || now > s.until) { hollowPresenceVanish(player, st, null); return }
  const seen = hollowPresenceLooksAt(player, e.x, e.y + 2.0, e.z) > 0.94
  if (seen) {
    if (s.stage <= 1) { hollowPresenceVanish(player, st, 'minecraft:entity.enderman.teleport'); return }
    if (s.seenAt === 0) {               // it holds your eye for a moment before it goes
      s.seenAt = now
      hollowDreadSound(player, 'grim_and_bleak:predator_mark', e.x, e.y + 1, e.z, 0.8, 1.0)
      hollowPresenceFlicker(player, 1500, 0.9)
    } else if (now - s.seenAt > 700) {
      hollowPresenceVanish(player, st, 'cave_dweller:flee_1')
      st.dread = Math.min(100, st.dread + 4)
    }
    return
  }
  if (s.seenAt !== 0) { hollowPresenceVanish(player, st, 'cave_dweller:flee_2'); return }
  if (s.stage < 2 || now < s.nextStep) return
  // Unseen, it comes closer.
  s.nextStep = now + 2600
  const dx = player.x - e.x, dz = player.z - e.z
  const dist = Math.sqrt(dx * dx + dz * dz)
  if (dist <= 4.5) {
    // It reached you. No damage: a breath on your neck, the light fails, your nerve goes.
    hollowDreadSound(player, 'graveyard:entity.nameless_hanged.breath', player.x, player.y + 1.5, player.z, 1.0, 1.0)
    hollowPresenceFlicker(player, 4000, 1.0)
    player.server.runCommandSilent(`effect give ${player.username} minecraft:darkness 4 0 true`)
    hollowPresenceAddInsanity(player, 0.08)
    st.dread = Math.min(100, st.dread + 10)
    hollowPresenceVanish(player, st, null)
    return
  }
  const nx = e.x + dx / dist * 3, nz = e.z + dz / dist * 3
  const y = hollowPresenceGround(player.level, Math.floor(nx), Math.floor(nz), player.y)
  if (y === null) return
  e.setPosition(Math.floor(nx) + 0.5, y, Math.floor(nz) + 0.5)
  hollowPresenceFace(e, player)
  hollowDreadSound(player, 'minecraft:block.grass.step', e.x, e.y, e.z, 1.0, 0.6)
  if (dist < 9) hollowPresenceFlicker(player, 900, 0.5)
}

// Full dread: it stops hiding. A warning first, then a real Cave Dweller behind you.
const hollowPresenceHunt = (player, st, now) => {
  hollowPresenceVanish(player, st, null)
  st.hunt = { entity: null, until: now + 130000, started: false }
  const server = player.server
  server.runCommandSilent(`stopsound ${player.username}`)
  hollowDreadSound(player, 'grim_and_bleak:riser', player.x, player.y + 1, player.z, 1.0, 0.8)
  hollowPresenceFlicker(player, 5000, 1.0)
  // The emergency broadcast (Strata Tweaks, Broadcast) takes over the screen for 14 s: black until its third
  // line, then the world shows through. The Dweller arrives on its last line, "Do not look behind you".
  server.scheduleInTicks(30, () => {
    if (!hollowDreadOk(player)) return
    server.runCommandSilent(`hollowbroadcast ${player.username}`)
  })
  server.scheduleInTicks(262, () => {
    if (!hollowDreadOk(player) || !st.hunt || hollowBeaconNear(player)) { st.hunt = null; return }
    for (let tries = 0; tries < 8; tries++) {
      let p = hollowPresencePoint(player, hollowDreadRand(120, 240), hollowDreadRand(14, 18))
      let x = Math.floor(p[0]), z = Math.floor(p[1])
      let y = hollowPresenceGround(player.level, x, z, player.y)
      if (y === null) continue
      let e = player.level.createEntity(hollowPresenceFollower)
      e.setPosition(x + 0.5, y, z + 0.5)
      e.addTag('hollow_hunt')
      e.spawn()
      st.hunt.entity = e
      st.hunt.started = true
      hollowDreadSound(player, 'cave_dweller:chase_1', x, y + 1, z, 2.0, 1.0)
      return
    }
    st.hunt = null       // nowhere to stand: try again later
    st.dread = 90
  })
}
const hollowPresenceHuntSecond = (player, st, now) => {
  const h = st.hunt
  if (!h.started) { if (now > h.until) st.hunt = null; return }
  let e = h.entity
  const over = !e.isAlive() || now > h.until || hollowBeaconNear(player)
  if (!over) return
  if (e.isAlive()) {
    hollowDreadSound(player, 'cave_dweller:disappear', e.x, e.y + 1, e.z, 1.0, 1.0)
    e.discard()
  }
  st.hunt = null
  st.dread = 35
  st.huntAfter = now + 10 * 60000
}

// --- Torches -----------------------------------------------------------------------------------------------------
const hollowPresenceTorch = (player, st, insanity) => {
  const level = player.level
  const px = Math.floor(player.x), py = Math.floor(player.y), pz = Math.floor(player.z)
  const found = []
  for (let dx = -9; dx <= 9; dx++) for (let dy = -3; dy <= 4; dy++) for (let dz = -9; dz <= 9; dz++) {
    let b = level.getBlock(px + dx, py + dy, pz + dz)
    if (hollowPresenceTorches.indexOf(String(b.id)) >= 0) found.push(b)
  }
  if (found.length === 0) return
  const b = hollowDreadPick(found)
  if (hollowBeaconCovers(player.server, b.x, b.y, b.z)) return
  const soul = String(b.id).indexOf('soul') >= 0
  // One torch near the player is tried every 6 s: about 3 minutes for a lone torch when calm, under a
  // minute at full dread and no sanity. A row of torches lasts longer, since only one is tried at a time.
  let chance = 0.03 + 0.2 * st.dread / 100 + 0.15 * insanity
  if (soul) chance *= 0.4
  if (Math.random() > chance) return
  const x = b.x, y = b.y, z = b.z
  b.set('minecraft:air')
  hollowPresenceCmd(player.server, `summon minecraft:item ${x + 0.5} ${y + 0.2} ${z + 0.5} {Item:{id:"minecraft:stick",count:1}}`)
  hollowPresenceCmd(player.server, `particle minecraft:smoke ${x + 0.5} ${y + 0.6} ${z + 0.5} 0.05 0.2 0.05 0.01 12`)
  hollowPresenceCmd(player.server, `playsound minecraft:block.fire.extinguish block @a ${x + 0.5} ${y + 0.5} ${z + 0.5} 0.5 1.5`)
  if (!player.persistentData.getBoolean('strata_hollow_torch_tip')) {
    player.persistentData.putBoolean('strata_hollow_torch_tip', true)
    hollowPresenceSay(player, 'The dark eats the flame. Torches do not last here; lanterns and campfires do.')
  }
}

// --- Scenes ------------------------------------------------------------------------------------------------------
// Things to find, placed ahead of a walking player, out of sight in the fog. They stay in the world.
let hollowPresenceScenes = null
const hollowPresenceScenesLoad = server => {
  if (hollowPresenceScenes === null) {
    try {
      hollowPresenceScenes = JSON.parse(String(server.persistentData.getString('strata_hollow_scenes')) || '[]')
    } catch (e) {
      hollowPresenceScenes = []
    }
  }
  return hollowPresenceScenes
}
const hollowPresenceScenesSave = server => {
  while (hollowPresenceScenes.length > 300) hollowPresenceScenes.shift()
  server.persistentData.putString('strata_hollow_scenes', JSON.stringify(hollowPresenceScenes))
}
// True if the 5x5 patch around x, y, z is level natural ground with room above.
const hollowPresenceFlat = (level, x, y, z) => {
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
    let ground = level.getBlock(x + dx, y - 1, z + dz)
    if (ground.id === 'minecraft:air' || ground.blockState.canBeReplaced()) return false
    for (let dy = 0; dy <= 2; dy++) {
      let b = level.getBlock(x + dx, y + dy, z + dz)
      if (!b.blockState.canBeReplaced() || !b.blockState.getFluidState().isEmpty()) return false
    }
  }
  return true
}
const hollowPresenceSet = (server, x, y, z, block) => hollowPresenceCmd(server, `setblock ${x} ${y} ${z} ${block}`)
const hollowPresenceFacing = (fromX, fromZ, toX, toZ) => {
  const dx = toX - fromX, dz = toZ - fromZ
  return Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'east' : 'west') : (dz > 0 ? 'south' : 'north')
}
const hollowPresenceRing = [[2, 0], [1, 2], [-1, 2], [-2, 0], [-1, -2], [1, -2]]
const hollowPresenceBuild = {
  camp: (server, player, x, y, z) => {
    hollowPresenceSet(server, x, y, z, 'minecraft:campfire[lit=false]')
    hollowPresenceSet(server, x + 2, y, z, 'minecraft:spruce_log[axis=z]')
    hollowPresenceSet(server, x - 1, y, z + 2, 'minecraft:skeleton_skull[rotation=6]')
    hollowPresenceSet(server, x - 2, y, z - 1, 'minecraft:barrel[facing=up]{LootTable:"strata:hollow/camp"}')
    hollowPresenceSet(server, x, y, z - 2, 'minecraft:brown_carpet')
    hollowPresenceSet(server, x + 1, y, z - 2, 'minecraft:brown_carpet')
  },
  grave: (server, player, x, y, z) => {
    const face = hollowPresenceFacing(x, z, player.x, player.z)
    const rot = { south: 0, west: 4, north: 8, east: 12 }[face]
    hollowPresenceSet(server, x, y - 1, z, 'minecraft:coarse_dirt')
    hollowPresenceSet(server, x + (face === 'east' ? 1 : face === 'west' ? -1 : 0), y - 1, z + (face === 'south' ? 1 : face === 'north' ? -1 : 0), 'minecraft:coarse_dirt')
    hollowPresenceSet(server, x, y, z, `minecraft:dark_oak_sign[rotation=${rot}]{front_text:{messages:['{"text":""}','{"text":"${player.username}","color":"black"}','{"text":""}','{"text":"soon","italic":true,"color":"dark_gray"}']}}`)
    hollowPresenceSet(server, x + (face === 'east' ? 1 : face === 'west' ? -1 : 0), y, z + (face === 'south' ? 1 : face === 'north' ? -1 : 0), 'minecraft:wither_rose')
  },
  candles: (server, player, x, y, z) => {
    hollowPresenceSet(server, x, y, z, 'minecraft:skeleton_skull[rotation=0]')
    hollowPresenceRing.forEach(o => hollowPresenceSet(server, x + o[0], y, z + o[1], 'minecraft:black_candle[candles=1,lit=true]'))
  },
  lantern: (server, player, x, y, z) => {
    hollowPresenceSet(server, x, y, z, 'minecraft:dark_oak_fence')
    hollowPresenceSet(server, x, y + 1, z, 'minecraft:dark_oak_fence')
    hollowPresenceSet(server, x, y + 2, z, 'minecraft:lantern[hanging=false]')
  },
  scarecrow: (server, player, x, y, z) => {
    hollowPresenceSet(server, x, y, z, 'minecraft:dark_oak_fence')
    hollowPresenceSet(server, x, y + 1, z, 'minecraft:hay_block')
    hollowPresenceSet(server, x, y + 2, z, `minecraft:carved_pumpkin[facing=${hollowPresenceFacing(x, z, player.x, player.z)}]`)
  },
}
const hollowPresenceSceneKinds = ['camp', 'grave', 'candles', 'lantern', 'scarecrow']
const hollowPresencePlaceScene = (player, st) => {
  const server = player.server, level = player.level
  const scenes = hollowPresenceScenesLoad(server)
  // Ahead of where they are heading, beyond the fog.
  const p = hollowPresencePoint(player, hollowDreadRand(-25, 25), hollowDreadRand(34, 44))
  const x = Math.floor(p[0]), z = Math.floor(p[1])
  const y = hollowPresenceGround(level, x, z, player.y)
  if (y === null || !hollowPresenceFlat(level, x, y, z) || hollowBeaconCovers(server, x, y, z)) return false
  if (scenes.some(s => (s.x - x) * (s.x - x) + (s.z - z) * (s.z - z) < 40 * 40)) return false
  let near = false
  level.players.forEach(o => { if ((o.x - x) * (o.x - x) + (o.z - z) * (o.z - z) < 28 * 28) near = true })
  if (near) return false
  const kind = hollowDreadPick(hollowPresenceSceneKinds)
  hollowPresenceBuild[kind](server, player, x, y, z)
  scenes.push({ k: kind, x: x, y: y, z: z, done: false })
  hollowPresenceScenesSave(server)
  return true
}
// Scenes that react when someone comes close. Once a second per player.
const hollowPresenceSceneSecond = (player, st) => {
  const server = player.server
  const scenes = hollowPresenceScenesLoad(server)
  for (let i = 0; i < scenes.length; i++) {
    let s = scenes[i]
    let dx = s.x + 0.5 - player.x, dz = s.z + 0.5 - player.z
    let d2 = dx * dx + dz * dz
    if (d2 > 26 * 26 || Math.abs(s.y - player.y) > 12) continue
    if (s.k === 'candles' && !s.done && d2 < 5 * 5) {
      s.done = true
      hollowPresenceRing.forEach(o => {
        if (String(player.level.getBlock(s.x + o[0], s.y, s.z + o[1]).id) === 'minecraft:black_candle') {
          hollowPresenceSet(server, s.x + o[0], s.y, s.z + o[1], 'minecraft:black_candle[candles=1,lit=false]')
        }
      })
      hollowPresenceCmd(server, `playsound minecraft:block.candle.extinguish block @a ${s.x} ${s.y} ${s.z} 1 0.6`)
      hollowDreadSound(player, 'whispering_spirits:whispertwo', s.x + 0.5, s.y + 1, s.z + 0.5, 0.6, 1.0)
      hollowPresenceFlicker(player, 2500, 0.8)
      st.dread = Math.min(100, st.dread + 5)
      hollowPresenceScenesSave(server)
    } else if (s.k === 'lantern' && !s.done && d2 < 6 * 6) {
      s.done = true
      if (String(player.level.getBlock(s.x, s.y + 2, s.z).id) === 'minecraft:lantern') {
        hollowPresenceSet(server, s.x, s.y + 2, s.z, 'minecraft:air')
        hollowPresenceCmd(server, `summon minecraft:item ${s.x + 0.5} ${s.y + 1.2} ${s.z + 0.5} {Item:{id:"minecraft:lantern",count:1}}`)
        hollowPresenceCmd(server, `playsound minecraft:block.lantern.break block @a ${s.x} ${s.y + 2} ${s.z} 1 0.7`)
        hollowPresenceFlicker(player, 2000, 0.7)
      }
      hollowPresenceScenesSave(server)
    } else if (s.k === 'scarecrow' && d2 > 3 * 3) {
      // It turns to face you whenever you are not looking at it.
      if (hollowPresenceLooksAt(player, s.x + 0.5, s.y + 2.5, s.z + 0.5) < 0.5 &&
          String(player.level.getBlock(s.x, s.y + 2, s.z).id) === 'minecraft:carved_pumpkin') {
        let face = hollowPresenceFacing(s.x, s.z, player.x, player.z)
        if (s.f !== face) {
          s.f = face
          hollowPresenceSet(server, s.x, s.y + 2, s.z, `minecraft:carved_pumpkin[facing=${face}]`)
        }
      }
    }
  }
}

// --- The director ------------------------------------------------------------------------------------------------
const hollowPresenceSecond = (player, st, now) => {
  const server = player.server
  const moved = Math.sqrt((player.x - st.lastX) * (player.x - st.lastX) + (player.z - st.lastZ) * (player.z - st.lastZ))
  st.moving = moved > 1.2
  st.lastX = player.x
  st.lastZ = player.z
  if (now > st.nextSave) {
    st.nextSave = now + 10000
    player.persistentData.putDouble('strata_hollow_dread', st.dread)
  }
  hollowPresenceSceneSecond(player, st)
  if (hollowBeaconNear(player)) {       // sanctuary
    st.dread = Math.max(0, st.dread - 2)
    hollowPresenceVanish(player, st, null)
    if (st.hunt) hollowPresenceHuntSecond(player, st, now)
    return
  }
  if (st.hunt) { hollowPresenceHuntSecond(player, st, now); return }

  const insanity = hollowPresenceInsanity(player)
  const light = player.level.getMaxLocalRawBrightness(player.blockPosition())
  if (light >= 10) {
    st.dread = Math.max(0, st.dread - 0.4)
  } else {
    let gain = hollowPresenceBaseGain * (1 + 1.5 * insanity)
    if (hollowIsHeldLight(player.getMainHandItem()) || hollowIsHeldLight(player.getOffhandItem())) gain *= 0.75
    let company = false
    player.level.players.forEach(o => {
      if (o !== player && o.isAlive() && o.distanceToSqr(player.x, player.y, player.z) < 16 * 16) company = true
    })
    if (company) gain *= 0.5
    st.dread = Math.min(100, st.dread + gain)
  }
  const stage = Math.max(hollowPresenceStage(st.dread), insanity >= 0.75 && st.dread >= 25 ? 2 : 0)

  // Sound: wind as a bed, far sounds by stage, a heartbeat when it is close to the end.
  if (now > st.nextBed) {
    st.nextBed = now + hollowDreadRand(20000, 38000)
    hollowDreadSound(player, 'grim_and_bleak:wind_sound', player.x, player.y + 6, player.z, 0.45, hollowDreadRand(0.7, 1.0))
  }
  if (now > st.nextFar) {
    let gap = hollowPresenceFarGap[stage]
    st.nextFar = now + hollowDreadRand(gap[0], gap[1]) * 1000
    if (now - st.since > 20000) hollowPresenceFarSound(player, stage)
  }
  if (stage >= 3 && now > st.nextBeat) {
    st.nextBeat = now + 5600
    hollowDreadSound(player, 'sanity_renewed:heartbeat', player.x, player.y + 1, player.z, 0.5 + 0.4 * (st.dread - 75) / 25, 1.0)
  }
  // Echo steps: start now and then while walking.
  if (stage >= 1 && st.moving && now > st.echoUntil && now > st.echoQuiet && Math.random() < 0.012 * stage) {
    st.echoUntil = now + hollowDreadRand(15000, 30000)
    st.echoQuiet = st.echoUntil + 45000
    st.echoLate = 2
  }
  // The Follower.
  if (stage >= 4 && now > st.huntAfter) { hollowPresenceHunt(player, st, now); return }
  if (stage >= 1 && !st.stalker && now > st.nextStalk) {
    st.nextStalk = now + hollowDreadRand(70, 120) * 1000 / (stage >= 3 ? 2 : 1)
    hollowPresenceManifest(player, st, Math.min(stage, 3), now)
  }
  // Torches.
  if (now > st.nextTorch) {
    st.nextTorch = now + 6000
    hollowPresenceTorch(player, st, insanity)
  }
  // Scenes: one about every five minutes of walking.
  if (st.nextScene === 0) st.nextScene = now + hollowDreadRand(90, 180) * 1000
  if (st.moving && now > st.nextScene) {
    st.nextScene = now + (hollowPresencePlaceScene(player, st) ? hollowDreadRand(240, 420) * 1000 : 15000)
  }
}

PlayerEvents.tick(event => {
  const player = event.player
  if (player.tickCount % 4 !== 0) return
  const known = hollowPresenceState[player.username]
  if (!hollowDreadOk(player) || player.isCreative() || player.isSpectator()) {
    if (known) {
      hollowPresenceVanish(player, known, null)
      if (known.hunt && known.hunt.entity && known.hunt.entity.isAlive()) known.hunt.entity.discard()
      // Leaving, or dying, lets go of it.
      player.persistentData.putDouble('strata_hollow_dread', player.isAlive() ? known.dread * 0.5 : 0)
      delete hollowPresenceState[player.username]
    }
    return
  }
  try {
    let st = hollowPresenceGet(player)
    let now = Date.now()
    hollowPresenceEcho(player, st, now)
    if (st.stalker) hollowPresenceFollowerTick(player, st, now)
    if (player.tickCount % 20 === 0) hollowPresenceSecond(player, st, now)
  } catch (e) {
    console.error(`Hollow presence: ${e}`)
  }
})

// Leftovers from a restart.
ServerEvents.loaded(event => {
  event.server.runCommandSilent(`execute in ${hollowPresenceDim} run kill @e[tag=hollow_follower]`)
  event.server.runCommandSilent(`execute in ${hollowPresenceDim} run kill @e[tag=hollow_hunt]`)
})

// /hollowdread [value]: ops only, reads or sets your own dread (for testing).
ServerEvents.commandRegistry(event => {
  const { commands: Commands, arguments: Arguments } = event
  event.register(Commands.literal('hollowdread').requires(s => s.hasPermission(2))
    .executes(ctx => {
      ctx.source.server.players.forEach(p => {
        let st = hollowPresenceState[p.username]
        ctx.source.sendSystemMessage(Text.of(`${p.username}: ${st ? 'dread ' + st.dread.toFixed(1) + ', stage ' + hollowPresenceStage(st.dread) + (st.hunt ? ', hunted' : '') + (st.stalker ? ', watched' : '') : 'not in the Hollow'}`))
      })
      return 1
    })
    .then(Commands.argument('value', Arguments.INTEGER.create(event)).executes(ctx => {
      const v = Arguments.INTEGER.getResult(ctx, 'value')
      ctx.source.server.players.forEach(p => {
        let st = hollowPresenceState[p.username]
        if (st) { st.dread = Math.max(0, Math.min(100, v)); st.nextStalk = 0; st.nextFar = 0; st.nextScene = 1; st.huntAfter = 0 }
      })
      return 1
    })))
})
