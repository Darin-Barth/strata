// The Abyssal Plain's shallows are full of friendly life, and every crab the Ominous Hook needs lives here.
//
// Why a script and not the biomes' spawn lists: nothing made for the surface can spawn on its own in this
// dimension. Vanilla fish only spawn in the 13 blocks under sea level (here: just below the ceiling), and
// Hybrid Aquatic's reef fish and crabs test for sky, air or a depth below sea level that the shelves don't have
// (checked Dec 1: all nine hook crabs fail their own spawn rule on a shelf floor). So this script keeps a
// population around each player instead:
//   * Abyssal Shelf: schools of colourful fish in the water, and crabs and other small things on the floor.
//   * Bioluminescent Garden: a lighter mix of the same fish.
//   * Hydrothermal Field: Yeti Crabs (and Spider Crabs), Abyssal Plain: Spider Crabs.
// All nine claws of the Ominous Hook (Coconut, Yeti, Ghost, Flower, Spider, Fiddler, Vampire, Dungeness,
// Lightfoot) can be found without leaving the dimension, eight of them on the shelf.
// Everything spawned here is tagged `abyssal_life`; tagged animals far from every player are removed, so the
// numbers follow the players and nothing piles up. Nothing here is hostile.
const abyssalLifeDim = 'strata:abyssal_plain'
const abyssalLifeAABB = Java.loadClass('net.minecraft.world.phys.AABB')
const abyssalLifeHooks = Java.loadClass('net.neoforged.neoforge.event.EventHooks')
const abyssalLifeReason = Java.loadClass('net.minecraft.world.entity.MobSpawnType')
const abyssalLifeBlockPos = Java.loadClass('net.minecraft.core.BlockPos')

// [entity, weight, smallest group, largest group]
const abyssalLifeFish = [
  ['minecraft:tropical_fish', 30, 4, 8], ['hybrid_aquatic:clownfish', 10, 2, 4], ['hybrid_aquatic:damselfish', 10, 3, 6],
  ['hybrid_aquatic:parrotfish', 8, 2, 4], ['hybrid_aquatic:surgeonfish', 10, 3, 6], ['hybrid_aquatic:boxfish', 5, 1, 2], ['hybrid_aquatic:squirrelfish', 6, 2, 5], ['hybrid_aquatic:seahorse', 6, 1, 3], ['hybrid_aquatic:seadragon', 3, 1, 2], ['hybrid_aquatic:trevally', 5, 3, 6],
  ['hybrid_aquatic:nautilus', 3, 1, 2], ['hybrid_aquatic:manta_ray', 1, 1, 1],
  ['minecraft:cod', 6, 3, 6], ['minecraft:salmon', 4, 2, 4],
]
// Not here: Wrasse, Triggerfish and Cuttlefish. They hunt crustaceans and emptied the floor of crabs (Dec 1).
const abyssalLifeGardenFish = [
  ['minecraft:tropical_fish', 20, 3, 6], ['hybrid_aquatic:flashlight_fish', 14, 3, 6], ['hybrid_aquatic:seahorse', 5, 1, 2],
  ['hybrid_aquatic:nautilus', 4, 1, 2], ['hybrid_aquatic:sea_angel', 6, 2, 4],
]
const abyssalLifeShelfFloor = [
  ['hybrid_aquatic:dungeness_crab', 10, 1, 2], ['hybrid_aquatic:flower_crab', 10, 1, 2], ['hybrid_aquatic:lightfoot_crab', 10, 1, 2],
  ['hybrid_aquatic:ghost_crab', 10, 1, 2], ['hybrid_aquatic:fiddler_crab', 10, 1, 2], ['hybrid_aquatic:coconut_crab', 8, 1, 1],
  ['hybrid_aquatic:vampire_crab', 10, 1, 2], ['hybrid_aquatic:spider_crab', 6, 1, 1],
  ['hybrid_aquatic:hermit_crab', 8, 1, 2], ['hybrid_aquatic:horseshoe_crab', 5, 1, 2], ['hybrid_aquatic:decorator_crab', 5, 1, 1],
  ['hybrid_aquatic:starfish', 10, 1, 3], ['hybrid_aquatic:sea_slug', 8, 1, 2], ['hybrid_aquatic:shrimp', 8, 2, 4],
  ['hybrid_aquatic:lobster', 5, 1, 1], ['hybrid_aquatic:garden_eel', 5, 2, 4],
]
const abyssalLifeVentFloor = [['hybrid_aquatic:yeti_crab', 10, 1, 2], ['hybrid_aquatic:spider_crab', 5, 1, 1]]
const abyssalLifePlainFloor = [['hybrid_aquatic:spider_crab', 10, 1, 1]]

// Per biome: [swimmers, how many near a player, floor animals, how many near a player]
const abyssalLifeBiomes = {
  'strata:abyssal_shelf': [abyssalLifeFish, 70, abyssalLifeShelfFloor, 20],
  'strata:bioluminescent_garden': [abyssalLifeGardenFish, 30, null, 0],
  'strata:hydrothermal_field': [null, 0, abyssalLifeVentFloor, 4],
  'strata:abyssal_plain': [null, 0, abyssalLifePlainFloor, 2],
}
const abyssalLifeNear = 44      // counted within this many blocks of the player
const abyssalLifeFar = 110      // removed beyond this from every player

const abyssalLifePick = list => {
  let total = 0
  list.forEach(e => { total += e[1] })
  let roll = Math.random() * total
  for (let i = 0; i < list.length; i++) {
    roll -= list[i][1]
    if (roll <= 0) return list[i]
  }
  return list[0]
}
const abyssalLifeWater = (level, x, y, z) => String(level.getBlock(x, y, z).id) === 'minecraft:water'
// The floor under (x, z): the Y of the lowest water block above solid ground, searched downward from `top`.
const abyssalLifeFloor = (level, x, z, top) => {
  if (!abyssalLifeWater(level, x, top, z)) return null
  for (let y = top; y > top - 48; y--) {
    let below = level.getBlock(x, y - 1, z)
    if (String(below.id) === 'minecraft:water') continue
    if (below.blockState.isSolid()) return y
    // Kelp, seagrass, coral fans: keep looking under them.
    if (below.blockState.getFluidState().isEmpty()) return null
  }
  return null
}
const abyssalLifeSpawn = (player, entry, onFloor) => {
  const level = player.level
  const angle = Math.random() * Math.PI * 2, dist = 8 + Math.random() * 22
  const x = Math.floor(player.x + Math.cos(angle) * dist), z = Math.floor(player.z + Math.sin(angle) * dist)
  const floor = abyssalLifeFloor(level, x, z, Math.floor(player.y) + 10)
  if (floor === null) return 0
  let y = floor
  if (!onFloor) {
    y = floor + 1 + Math.floor(Math.random() * 7)
    if (!abyssalLifeWater(level, x, y, z)) y = floor
  }
  const count = entry[2] + Math.floor(Math.random() * (entry[3] - entry[2] + 1))
  let made = 0
  for (let i = 0; i < count; i++) {
    let e = level.createEntity(entry[0])
    if (!e) return made
    // Floor animals stay inside the one block that was checked (a wider scatter put crabs inside walls);
    // swimmers spread over neighbouring blocks that are water.
    let ox = 0, oz = 0
    if (!onFloor) {
      ox = Math.floor(Math.random() * 5) - 2
      oz = Math.floor(Math.random() * 5) - 2
      if (!abyssalLifeWater(level, x + ox, y, z + oz) || !abyssalLifeWater(level, x + ox, y + 1, z + oz)) { ox = 0; oz = 0 }
    }
    e.setPosition(x + ox + 0.5 + (Math.random() - 0.5) * 0.4, y + 0.1, z + oz + 0.5 + (Math.random() - 0.5) * 0.4)
    e.addTag('abyssal_life')
    if (onFloor) e.addTag('abyssal_floor')
    // Gives fish their random colours and sizes, as a natural spawn would.
    try { abyssalLifeHooks.finalizeMobSpawn(e, level, level.getCurrentDifficultyAt(new abyssalLifeBlockPos(x, y, z)), abyssalLifeReason.NATURAL, null) } catch (err) {}
    e.spawn()
    made++
  }
  return made
}

PlayerEvents.tick(event => {
  const player = event.player
  if (player.tickCount % 40 !== 0) return
  if (String(player.level.dimension) !== abyssalLifeDim || player.isSpectator()) return
  const plan = abyssalLifeBiomes[String(player.block.biomeId)]
  if (!plan) return
  let swimmers = 0, crawlers = 0
  const box = abyssalLifeAABB.ofSize(player.position(), abyssalLifeNear * 2, 96, abyssalLifeNear * 2)
  player.level.getEntitiesWithin(box).forEach(e => {
    if (!e.tags.contains('abyssal_life')) return
    if (e.tags.contains('abyssal_floor')) crawlers++
    else swimmers++
  })
  // Two groups a cycle at most, so an empty area fills over about a minute instead of in one tick.
  if (plan[0] && swimmers < plan[1]) abyssalLifeSpawn(player, abyssalLifePick(plan[0]), false)
  if (plan[2] && crawlers < plan[3]) abyssalLifeSpawn(player, abyssalLifePick(plan[2]), true)
})

// Every 20 s: tagged animals with no player within reach are removed (crabs never despawn on their own).
ServerEvents.tick(event => {
  const server = event.server
  if (server.tickCount % 400 !== 0) return
  server.allLevels.forEach(level => {
    if (String(level.dimension) !== abyssalLifeDim) return
    const players = level.players
    level.getEntities().forEach(e => {
      if (!e.tags.contains('abyssal_life')) return
      let near = false
      players.forEach(p => {
        let dx = e.x - p.x, dz = e.z - p.z
        if (dx * dx + dz * dz < abyssalLifeFar * abyssalLifeFar) near = true
      })
      if (!near && !e.hasCustomName()) e.discard()
    })
  })
})
