// The Hollow (strata:hollow), the horror dimension: recipe, arrival tracking, beds, Grim & Bleak's
// own realm portal, and Hollow Ember drops. Design: docs/hollow-design.md.
// KubeJS server scripts share one scope: every top-level name here starts with "hollow".
// Facing: `yaw`/`pitch` are KubeJS's names on a dedicated server, where the game's own getYRot()/getXRot() are
// hidden; in single player a client mod shadows `yaw` (it reads as undefined) and only the getters work.
const hollowRulesYaw = e => { const v = e.yaw; return typeof v === 'number' ? v : e.getYRot() }
const hollowDimensionId = 'strata:hollow'
const hollowHorrorNamespaces = ['cave_dweller', 'weeping_angels', 'whispering_spirits',
  'grim_and_bleak', 'graveyard', 'mutantmonsters', 'sanity_renewed']
const hollowBosses = ['graveyard:lich', 'grim_and_bleak:gate_guardian']
const hollowDimensionOf = entity => { const d = entity.level.dimension; return String(d && d.location ? d.location() : d) }
const hollowIn = entity => hollowDimensionOf(entity) === hollowDimensionId
const hollowDirection = Java.loadClass('net.minecraft.core.Direction')

ServerEvents.recipes(event => {
  // The Pale Lantern lights a resin-brick portal frame. The Creaking Heart needs Silk Touch and
  // ends that Pale Garden's resin supply; the soul lantern means a Nether trip first.
  event.shaped('strata:pale_lantern', [
    ' R ',
    'RHR',
    ' L ',
  ], {
    R: 'minecraft:resin_clump',
    H: 'minecraft:creaking_heart',
    L: 'minecraft:soul_lantern',
  }).id('strata:pale_lantern')
})

// Arrival time (for the damage-cap grace period, startup_scripts/hollow_damage_cap.js) and
// the dread events' quiet start (hollow_dread.js). Cleared on leaving.
PlayerEvents.tick(event => {
  const player = event.player
  if (player.tickCount % 10 !== 0) return
  const data = player.persistentData
  if (hollowIn(player)) {
    if (!data.getBoolean('strata_hollow_inside')) {
      data.putBoolean('strata_hollow_inside', true)
      data.putLong('strata_hollow_arrived', Date.now())
    }
  } else if (data.getBoolean('strata_hollow_inside')) {
    data.putBoolean('strata_hollow_inside', false)
    data.putLong('strata_hollow_arrived', 0)
  }
})

BlockEvents.rightClicked(event => {
  const player = event.player
  if (!player) return
  // No sleeping in the Hollow (it's always night there anyway). In a lit Pale Beacon's light
  // (hollow_beacon.js) a bed sets your respawn point instead: the game itself refuses sleep in a
  // dimension that isn't "natural" (the Hollow isn't, so compasses spin), so this sets it directly.
  if (hollowIn(player) && event.block.id.endsWith('_bed')) {
    if (hollowBeaconNear(player)) {
      let pos = event.block.pos
      let props = event.block.properties
      if (String(props.get('part')) === 'foot') pos = pos.relative(hollowDirection.valueOf(String(props.get('facing')).toUpperCase()))
      player.setRespawnPosition(player.level.dimension, pos, hollowRulesYaw(player), false, false)
      player.displayClientMessage(Text.of('The beacon watches over you. Respawn point set.').color(0xC9D6E3).italic(), true)
    } else {
      player.displayClientMessage(Text.darkGray("You can't sleep here. Something is watching you.").italic(), true)
    }
    event.cancel()
    return
  }
  // Grim & Bleak's Soulsrealm biomes live in the Hollow now; its own chiseled-deepslate portal
  // (lit with the Compass of pain) stays closed.
  if (player.mainHandItem.id === 'grim_and_bleak:soulsrealm' || player.offHandItem.id === 'grim_and_bleak:soulsrealm') {
    player.displayClientMessage(Text.darkGray('The compass points nowhere. Limbo has been swallowed by the Hollow.').italic(), true)
    event.cancel()
  }
})

// TorchMaster's Mega Torch stops every natural spawn in a 64-block radius, which would switch the
// Hollow off around a base. The Pale Beacon is the Hollow's own safe zone (hollow_beacon.js).
BlockEvents.placed('torchmaster:megatorch', event => {
  if (!event.player || !hollowIn(event.player)) return
  event.player.displayClientMessage(Text.darkGray('The flame gutters out. Light alone won\'t hold the Hollow back.').italic(), true)
  event.cancel()
})

// Hollow Ember: dropped by horror mobs killed by a player in the Hollow (and found in its chests,
// kubejs/data/strata/loot_modifiers/hollow_ember).
EntityEvents.death(event => {
  const entity = event.entity
  const player = event.source.player
  if (!player || !hollowIn(entity)) return
  const id = String(entity.type)
  if (hollowHorrorNamespaces.indexOf(id.split(':')[0]) < 0) return
  let count = 0
  if (hollowBosses.indexOf(id) >= 0) count = 3 + Math.floor(Math.random() * 3)
  else if (id.startsWith('mutantmonsters:')) count = Math.random() < 0.5 ? 1 + Math.floor(Math.random() * 2) : 0
  else count = Math.random() < 0.15 ? 1 : 0
  if (count <= 0) return
  event.server.runCommandSilent(`execute in ${hollowDimensionId} run summon minecraft:item ${entity.x} ${entity.y + 0.5} ${entity.z} {Item:{id:"strata:hollow_ember",count:${count}}}`)
})

// Panascraft's Skeleton Wolf is added to every biome and never despawns (it is a tameable animal that
// marks itself persistent), so in the Hollow they piled up until they were a third of everything alive
// there and little else could spawn (Darin, Nov 21). Their spawn entry is removed from the Hollow's
// biomes (hollow_no_filler.json); this clears the ones already there as their chunks load. Tamed ones stay.
EntityEvents.spawned('panascraftrpgmod:skeleton_wolf', event => {
  let wolf = event.entity
  if (!hollowIn(wolf)) return
  let tame = false
  try { tame = wolf.isTame() } catch (e) {}
  if (!tame) event.cancel()
})

// A light in the hand counts as standing in light for sanity (Darin, Nov 21). Sanity: Renewed only reads
// the light level of the block the player stands in, and a held lantern lights nothing on the server, so
// walking with one drained sanity as if in the dark. Once a second in the Hollow, a held light gives back
// the mod's darkness drain (0.15% a second at light 4 or less) and adds its "in the light" gain (0.08%,
// below light 10). The mod stores insanity from 0 (sane) to 1.
const hollowHeldLights = ['strata:pale_lantern', 'minecraft:glowstone', 'minecraft:sea_lantern', 'minecraft:end_rod',
  'minecraft:shroomlight', 'minecraft:ochre_froglight', 'minecraft:verdant_froglight', 'minecraft:pearlescent_froglight',
  'minecraft:glow_berries', 'minecraft:jack_o_lantern', 'minecraft:magma_block']
const hollowIsHeldLight = stack => {
  if (stack.isEmpty()) return false
  const s = String(stack.id)
  return hollowHeldLights.indexOf(s) >= 0 || s.indexOf('lantern') >= 0 || s.indexOf('torch') >= 0 || s.indexOf('glow_stick') >= 0
}
const hollowHeldLightGain = player => {
  if (!hollowIsHeldLight(player.getMainHandItem()) && !hollowIsHeldLight(player.getOffhandItem())) return 0
  const light = player.level.getMaxLocalRawBrightness(player.blockPosition())
  if (light >= 10) return 0
  return light <= 4 ? 0.0023 : 0.0008
}
PlayerEvents.tick(event => {
  const player = event.player
  if (player.tickCount % 20 !== 0 || !hollowIn(player)) return
  try {
    let gain = hollowHeldLightGain(player)
    if (gain <= 0) return
    let s = player['sanity_renewed$getSanity']()
    if (s.getSanity() > 0) s.setSanity(Math.max(0, s.getSanity() - gain))
  } catch (e) {}
})
