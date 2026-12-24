# Strata Tweaks

Strata's own small NeoForge mod (`mods/strata-tweaks-<version>.jar`, shipped as a plain file in the pack, so it lands in
both the `.mrpack` and the CurseForge zip's overrides). Config: `config/strata_tweaks-common.toml`.

## What it does
- **Iron's Spells: Crystal Chronicles' missing school (1.3.4).** Crystal Chronicles 0.0.9 gives its Prismatic Portal spell the
  school `crystal_chronicles:prismatic` but never registers it, so Iron's Spells 3.16.4 marks its spell config as failed and the
  server tells every joining player "Errors present in world spell config!". `IronsSchoolFallbackMixin` answers
  `SchoolRegistry.getSchool` with Evocation for that one ID (the school Iron's falls back to anyway). Only applied when both
  mods are loaded; drop it once Crystal Chronicles registers the school. Re-check after an update of either mod.
- **Whispering Spirits' look check is cheap (1.1.0).** `WhisperingSpiritsMixin` cancels the mod's per-player tick handler
  outside `strata:hollow` and on nine ticks out of ten, and shortens its ray-trace from 100 to 32 blocks. Test server,
  one player: 1.5% of the server thread at every 5th tick and 100 blocks, 0.13% now.
- **Soul Elytra boost in the elytra slot (1.1.0).** `ElytraSlotBoostMixin` / `ElytraSlotTickMixin` redirect Elytra Slot's
  read of `DeeperDarkerConfig.soulElytraCooldown` (a static int until Deeper and Darker 1.4) to `ElytraCompat`, which
  reads the config value. Verified by setting the cooldown to 123 on a test server.
- **The Hollow's fog reaches the screen (1.1.0, Nov 15; clients only).** `kubejs/startup_scripts/hollow_fog.js` hands
  `ClientFog` a fog distance and colour from the game's fog events; `FogRendererMixin` applies them at the very end of
  `FogRenderer.setupFog` / `setupColor` (mixin priority 2000). Distant Horizons, Sodium Extra and Atmospherics all
  rewrite the fog after those events, so the script alone drew nothing. `RenderSystem` is called through method handles
  because the mod is compiled against the server jar. Re-check after an update of one of those three mods.
- **Structure templates read faster (Nov 14).** Steam 'n' Rails (`DataFixesInternalsImpl.updateWithAllFixers`) and
  Brewin' and Chewin' (`BnCDataFixer.updateWithFixers`) each run their own full data-fixer pass over everything vanilla
  upgrades. For structure templates (saved building pieces, `DataFixTypes.STRUCTURE`) that pass is skipped
  (`skipModStructureFixers`). Templates are read on the main thread when mob spawning looks up a structure in a chunk
  that isn't loaded yet; the live server froze for 2-30 s at a time while players explored (spark, Nov 14).
  Tested on a test server with 300 Dungeons and Taverns / When Dungeons Arise / CTOV templates: 8.2-8.9 s with the
  passes, 3.9-5.4 s without, and the resulting templates were identical. Only an old template that contains one of
  those two mods' renamed blocks would lose the rename.
- **Hostile mob cap x0.8 (Nov 14).** `monsterCapScale` scales the natural monster cap (vanilla 70, now 56): fewer spawn
  attempts and fewer mobs to tick. Animals and other categories are unchanged.

- **The Obsessed lives in the Hollow (1.3.1, Nov 22).** The mod has no dimension setting: its stalking loop sits behind
  a comparison with `Level.OVERWORLD`. `ObsessedHollowMixin` makes that constant read as `strata:hollow` in
  `PlayerTickProcedure`, `PlaceBlockProcedure` and `IdkStalkerNaturalEntitySpawningConditionProcedure`, so it stalks
  there and does nothing in the Overworld (`PlayerTick2Procedure`, its trip home out of the lair, is left alone).
  `ObsessedSleepMixin` and `ObsessedBreakMixin` hold the bedside and broken-block scares, which had no dimension check,
  to the Hollow (and the lair). `ObsessedAbductMixin` makes an abduction's "put the player at their respawn point"
  ending read the place they were picked up instead (`ObsessedRules.onMount` remembers it; outside the Overworld that
  ending used the world spawn's coordinates in the current dimension), lifted to the first clear spot if the stalker
  built there. The mod's lair dimension is behind its own test switch (`/obsessed wip lair`, off); if it is ever on,
  `ObsessedRules.onTravel` / `onPlayerTick` send a player who leaves the lair back to where they were taken from, after
  the mod's own trip to the Overworld has finished. Tested on a test server: stalkers and spider forms appear in the
  Hollow only; 2,000 block breaks and 12 sleeps by a targeted player in the Overworld did nothing; the lair return
  works with the switch on. The respawn-point ending was checked in the exported class (all 72 lookups go through the
  hooks), not seen in play. Re-check all four mixins after an update of The Obsessed: they fail loudly at start-up.
- **Eyes in the Darkness spawns on a dedicated server (1.3.1, Nov 22).** The mod attaches its spawner in a level-load
  handler subscribed with `Dist.CLIENT`, so on a dedicated server it is never attached and no eyes appear on their own.
  `EyesCompat` calls that handler on a dedicated server (single player already works). Where they spawn is the mod's own
  `DimensionRules` in `config/eyesinthedarkness-server.toml`. Drop this once the mod fixes the subscription.
- **Backtank on the back (1.3.1, Dec 1, Darin).** `data/curios/tags/item/back.json` lets every backtank
  (`#create:pressurized_air_sources`) into the Curios Back slot, and `DivingSuit.carriedBacktanks` also returns tanks
  worn in a Curios slot (through reflection: Curios is not on the class path), so the chest slot is free for the suit's
  chestplate. A carried or back-worn tank now gives air only with the full suit on (all four pieces; before, the
  chestplate alone was enough). A diving helmet with just a tank in the chest slot no longer breathes either
  (`BacktankBreatheMixin` redirects the helmet's own `getAllWithAir` lookup in `DivingHelmetItem.breatheUnderwater`
  through `DivingSuit.mayBreatheFromTank`; `BacktankOverlayMixin` hides the air bar to match). The one exception is
  Create's four-piece lava set (netherite diving helmet, netherite backtank on the chest, netherite leggings,
  netherite diving boots), which has no chestplate and keeps working. Extendo Grip and Potato Cannon still find a
  tank anywhere. Tested: helmet + chest tank alone did not drain the tank; the netherite set did; the full copper suit
  drained a tank on the back, and a helmet-only player ran out of breath in 15 s with the tank untouched. Any other
  mod's air source registered with `BacktankUtil.addBacktankSupplier` follows the same rule: Apprentice Codex's
  Magi-Compressor Gadget (a belt curio) feeds the helmet with the full suit on and not without it (tested). A vampire
  test player never drowns, so check its faction before a breathing test. Re-check both mixins after a Create update.
  Tested on a test server: the tag accepts the tank, a tank on the back drained about 1 air a second under water with
  the full copper suit, and was not seen by the suit with the leggings off. Not checked: the air bar on the client; the
  tank is not drawn on the player's back. Built with a JDK 25 compiler (`--release 21`), which works as well as 21.
- **Diving boots: weighted or free (1.3.3, Dec 2).** `DivingBootsMixin` cancels Create's
  `DivingBootsItem.affects` (and clears its "HeavyBoots" mark) for a wearer who switched the weight off, so they move
  as if wearing no boots. Our tier boots are subclasses of that item, so one patch covers copper, netherite, Carapace
  and Abyssal. `DivingBoots` holds the choice: on the server in the player's persisted data (`strata_boots_free`, kept
  through death), sent to the client at login; `DivingBootsClient` registers the key (default `;`) and sends the
  `strata_tweaks:boots_weight` payload, which the server answers with an action-bar line. `DivingSuit` does not look
  at it: free boots still count for the suit tier. Tested on a test server and a Mac test client with all four boots
  (toggled through the client class, not the physical key). Re-check after a Create update.
- **Items sink in the Abyssal Plain (1.3.3, Dec 2).** `ItemEntitySinkMixin` replaces `ItemEntity.setUnderwaterMovement`
  in `strata:abyssal_plain` (config `abyssalItemsSink`, read on both sides): items sink at up to 0.12 blocks a tick
  instead of rising to the ceiling. Tested: a stack dropped at Y 495 came to rest on the floor; one dropped in an
  Overworld tank still floated.
- **Air timer with a tank in the Back slot (1.3.3, Dec 2).** A tank worn there was listed twice by
  `BacktankUtil.getAllWithAir`: once by Create's own Curios supplier and once by Deep Seas' carried-tank supplier
  (`DivingSuit.carriedBacktanks` includes the Back slot). The helmet sums the air of every entry, so the timer showed
  30 minutes for a 15-minute tank and dropped two seconds a second; the real air was always right. `BacktankUtilMixin`
  now keeps each stack once. Seen on a Mac test client: 14:52, then 14:25 after 27 seconds.
- **Depth line clear of the money box (1.3.3, Dec 2).** Deep Seas draws its depth line ("262 m / 280 m", near a suit's
  limit) in the bottom right corner at the height of CobbleDollars' money box, and the two ran together.
  `DiverHudMixin` (client) raises the line 16 pixels so it sits above the box. Seen on a Mac test client. Re-check
  after a Deep Seas update.
- **A backtank on the back is drawn (1.3.2, Dec 1).** Create's `BacktankArmorLayer` only draws a tank found in the chest
  slot (`BacktankItem.getWornBy`). `BacktankLayerMixin` (client) falls back to the tank in a Curios slot
  (`DivingSuit.wornOnBack`), so it shows on the player's back over the chestplate, like a backpack does. Seen on a Mac
  test client in third person with a copper tank over the copper Diving Chestplate. Re-check after a Create update.
- **Deep Seas' chestplate and leggings take armor enchantments (1.3.1, Dec 1).** Deep Seas ships no item tags, so its
  Diving Chestplate and Diving Leggings were in no `minecraft:*_armor` tag and only enchantments that accept any item
  (Soulbound) went on. They are now in `minecraft:chest_armor` and `minecraft:leg_armor` (this mod's tag files,
  `required: false`). Tested with `/enchant` on a test server: Protection, Unbreaking, Mending and Thorns go on both,
  and on all eight Carapace and Abyssal pieces (plus Respiration, Swift Sneak and Depth Strider on the matching
  pieces); enchanting-table value 9 for Deep Seas' two, 12 for ours. Drop the two entries if Deep Seas adds the tags.
- **Wild Pokémon only in the Pokémon world (1.3.1, Nov 22).** Cobblemon 1.8.2 reads its `worldSpawningBlocklist` in the
  per-player spawner only (`ServerPlayerMixin`). A Poké Snack block (`PokeSnackBlockEntity.randomTick` / `attemptSpawn`)
  and a Poké Rod (`PokeRodFishingBobberEntity.getPokemonSpawnChance`) run their own spawners. `CobblemonSnackMixin`
  cancels the first two and `CobblemonFishingMixin` returns a chance of 0 unless the dimension is `pokeworld:pokeworld`
  (`PokeworldRules`). Tested: a snack in the Overworld did nothing, one in the Pokémon world was eaten; fishing not
  tried. Re-check after a Cobblemon update (the mixins fail loudly at start-up), and look for new spawner types.
- **The Hollow's emergency broadcast (1.3.1, Nov 22, Darin's idea).** `/hollowbroadcast <players>` (ops; the hunt in
  `hollow_presence.js` runs it) sends an empty, optional payload (`Broadcast`), and `client/BroadcastClient` takes the
  screen over for 14 s with a HUD layer above everything: black with static, a red "EMERGENCY ALERT" header while an
  alert tone plays, then four lines as a voice reads them. The screen is black until "It has stopped hiding"; after that
  the world shows through at half strength, because the next lines tell the player to move. The player keeps control
  throughout, it only runs in the Hollow, and the static is dim and slow (no bright full-screen flashing). The sound
  (`sounds/broadcast.ogg`) and the static tile are built by `art/make_broadcast.py <dir with line0..4.wav>` (needs
  numpy and soundfile): tone, static and hum are generated; the voice lines are 22.05 kHz mono WAV files from the
  Windows speech synthesizer (Microsoft David, rate -3: "This is an emergency alert." / "This is not a test." / "It has
  stopped hiding." / "Reach a lit Pale Beacon." / "Do not look behind you."), which the script slows, narrows to a
  radio band and overdrives. The script prints when each line starts; those times are `CUES` in `BroadcastClient` and
  the Dweller's delay in `hollow_presence.js` (262 ticks). Seen on a Mac test client; the sound has not been heard.

Each mod-specific mixin only applies when that mod is installed (`mixin/Plugin.java`).

## Building
No Gradle. With a JDK 21 and an installed NeoForge 21.1 server's `libraries/` folder:

    python -I tools/strata-tweaks/build.py <JDK 21 home> <server>/libraries <server>/mods/create-1.21.1-<version>.jar <launcher>/libraries

Bump `version` in `resources/META-INF/neoforge.mods.toml` for every change (the build replaces the old jar), then
`packwiz refresh`. Re-check after a Steam 'n' Rails or Brewin' and Chewin' update: a renamed method makes the mixin
fail at startup (`defaultRequire: 1`), which is deliberate.

## Added Nov 16
- `LevelSeaLevelMixin`: `Level.getSeaLevel()` returns 568 in `strata:abyssal_plain` (hard-coded 63 in 1.21.1; mob spawn rules compare against it).
- `NightVisionMixin` (client): `GameRenderer.getNightVisionScale` returns 0 in `strata:hollow`, after every other mod's patch (priority 2000).
- `AbyssalAir` (server): in `strata:abyssal_plain`, the dry space a player stands in must hold a Create: Deep Seas Oxygen Diffuser with oxygen, or it floods after a ten-second warning (docs/abyssal-plain-design.md, Rules). Config: `abyssalRoomsNeedOxygen`.
- `AbyssalAir` also pushes the water out of a closed room that holds a Diffuser with oxygen (top layer first, 1 mB per 20 cells; nothing in a space open to the sea), and checks a big room that was fine less often. `-Dstrata.tweaks.airTiming=true` logs how long each check took.
- `ShoulderSurfingPickMixin` (client): caps the entity search distance of Shoulder Surfing's crosshair pick when it is absurd (a Sable ship block's hit position is in storage coordinates), which stopped an error with a stack trace every frame.
- **Diving suit tiers (1.2.0, Nov 17).** `DivingSuit` registers the Carapace and Abyssal chestplates, leggings and platings (and, through `SuitGear`, helmets and boots that are subclasses of Create's `DivingHelmetItem` and `DivingBootsItem`, which is why the build needs Create's jar and the mod requires Create) and answers Deep Seas' questions: `DiverPressureMixin` replaces its suit test and its 280 m with the tier's depth (`divingSuitDepthCarapace`, `divingSuitDepthAbyssal`, 0 = no limit), `DeepSeasBacktanksMixin` its list of backtanks carried in the inventory (any suit chestplate, copper and netherite tanks). `TierTanks` registers the Carapace and Abyssal backtanks, copper and netherite: instances of Create's `BacktankBlock` and `BacktankItem` (with the hidden placeable block item Create uses), added to Create's backtank block entity type and given Create's stress cost. `BacktankUtilMixin` and `BacktankBlockEntityMixin` multiply their capacity by the tier (2 or 3), as an item and placed; `BacktankRendererMixin` (client) gives the ones made from a netherite tank Create's netherite cogs and shaft. Their models use Create's backtank models as parents and swap the one texture, which `art/make_art.py --create <Create jar>` paints onto the faces of Create's model (it reads only the model's layout). Recipes (`resources/data`), names and textures (`resources/assets`) ship in the jar. The textures are drawn by `art/make_art.py` (three looks per tier; `python tools/strata-tweaks/art/make_art.py carapace=c abyssal=c`, `--preview <dir>` for a contact sheet), from scratch, because Create's and Deep Seas' assets are All Rights Reserved. Tested on a test server with a player at each tier's limit.
- **Leviathan laser (1.2.0).** `DivingSuit.onIncomingDamage` scales `cataclysm:deathlaser` damage by `abyssalSuitLaserScale` (0.25) for a player in the full Abyssal suit. Test server: 10 a hit became 2.5.
- **Loot Pet chat line (1.2.0).** Inventory Pets keeps the Loot Pet's mining bonus off while FTB Ultimine is installed and said so in chat on every ore broken. `LootPetMessageMixin` drops that one line (`item.loot.ftbultimine`) in `HarvestHandler.notifyHarvest`; the bonus stays off. Re-check after an Inventory Pets update.
- **No pressure right after arriving (1.2.0).** `DivingSuit.onChangedDimension` stamps the time and `DiverPressureMixin` cancels Deep Seas' pressure tick for five seconds after it: the Abyssal Plain's portal spot is far below the crush depth and the pressure could act before the Lifepod arrival moved the player.
- **Start-up crash "Duplicate client extensions registration" (1.2.0, clients).** `ClientExtensionsMixin` makes NeoForge's `ClientExtensionsManager.register` ignore (and log) a second registration of the same extension class for the same target, which killed about one launch in ten at `create:belt`; a different class for a taken target is still an error. The mixin applying was checked by launching; the rare duplicate itself can't be forced.
- **Integrated Dynamics teleport packet (1.2.1, Nov 17).** `IntegratedDynamicsTeleportMixin` makes the server ignore `PlayerTeleportPacket` from anyone who is not an op: its handler moved the sender to any dimension and position the client named, with no check. Server-side; clients on 1.2.0 can still join.
- **Waystone waypoints only for players who activated the waystone (1.2.2, Nov 17).** Xaero's Minimap & World Map - Waystones Compatibility 2.1.0 sends its "add a waypoint" packet to the player who activates a waystone, and also to every player online whenever any waystone is renamed or edited, without looking at the dimension. `WaystoneWaypointMixin` stops `W2w2Mod.sendWaypointPacket` unless the receiver has activated that waystone and is in its dimension (Waystones is reached by reflection). Server-side; clients on an older build can still join. Waypoints already on a player's map stay until that player deletes them. The mixin applying was checked by a test server boot; not yet tried with two players.
- **Repair Talisman leaves Inventory Pets alone (1.2.2, Nov 17).** Forsaken Relics' Repair Talisman mends anything with a durability bar, and an Inventory Pet's bar is its hunger, so it fed every pet for free. `RepairTalismanMixin` makes `RepairTalismanItem.repairable` (the one test all five of its repair paths use) answer no for `inventorypets:*` items and for the item tag `strata_tweaks:repair_talisman_skips` (empty; add items there from `kubejs/data` if another case turns up). Server-side. Tested on a test server: after 90 s with the talisman in the inventory a damaged pickaxe and chestplate were repaired and two damaged pets were not.
- **The Omnistrata (1.3.0, Nov 19, Darin's idea).** One hotbar slot for six tools (`Omnistrata`, `client/OmnistrataClient`, `mixin/ToolBreakMixin`). The slot always holds a real item: put away it is the Omnistrata item with the tools in its `strata_tweaks:omnistrata_kit` component; with a tool out it is that tool itself, carrying the other five in the same component, so enchantments, durability and every mod's own test for its wrench or wand work untouched. Hold the Omnistrata key (V) for a wheel around the crosshair and let go over a tool; a quick tap goes back to the last tool; the scroll wheel steps through; letting go in the middle puts the tool away. Right-click with it in hand (put away) to open its six slots as a screen (`OmnistrataMenu`, `client/OmnistrataScreen`: every change is written straight to the held stack, and that hotbar slot is locked while the screen is open); tools also go in and out like a bundle (right-click in the inventory while it is put away). What may go in is the item tag `strata_tweaks:omnistrata_tools` (pickaxes, axes, shovels, hoes, shears, brush, flint and steel, wrenches, building wands and gadgets; no weapons), one-per-stack items only; add to it from `kubejs/data`. A tool that breaks while out hands the rest back as the Omnistrata (the mixin sits in NeoForge's `ItemStack.hurtAndBreak(int, ServerLevel, LivingEntity, Consumer)`). The wheel is the mod's first compiled client code, so the build now also needs a launcher's `libraries/` folder (the game's client classes). The icon (a steel tool case, Darin's pick) and the 5x5 mark in the top left corner that a tool wears while it is out (an item decorator on every one-per-stack item, drawing only on a stack that carries the kit) are drawn by `art/make_omnistrata.py`. Tested on a test server without a client: the swap logic, the accept list, a tool breaking, the recipe. Not yet tested: the key, the wheel and the inventory clicks (no test client was free). Known limit: a tool that is out IS the kit, so anything that destroys or consumes that tool (a recipe that uses it up, salvaging) takes the stowed tools with it.
- **Vampirism: fewer vampires, bites rarely infect (1.3.0, Nov 20).** Vampires spawn in Vampirism's own mob category (`vampirism:vampire`, 30 per player area, apart from the hostile cap); `MobCategoryMixin` scales it (`vampireCapScale`, 0.4 = 12). `VampireInfectMixin` sits at the head of `VampirePlayer.tryInfect`: a bite from a mob only infects with `vampireBiteInfectChance` (0.15; the mod infects on every bite from a vampire the player isn't looking at), while a vampire player's Infect action (a player, not a mob) is untouched. Tested on a test server: the cap reads 12 and the class loads with the hook; not tested with a real bite. Re-check after a Vampirism update (the mixin fails loudly when the class loads).
- **Repair Talisman mends tools stowed in an Omnistrata (Nov 21).** `RepairTalismanMixin` also wraps the talisman's `repair(Collection, int, int, boolean)`: at the head, mutable copies of the tools stowed in any kit-carrying stack in the list (`Omnistrata.stowedCopies`) are added to it; at the return, a kit whose copies changed is written back (`Omnistrata.writeStowed`). Seen on a test server: a stowed pickaxe mended at the same rate as a loose axe. Re-check after a Forsaken Relics update.
- **Part-strength Darkness for the Hollow's shader fog (1.3.1, Nov 21).** `DarknessBlendMixin` scales `MobEffectInstance.getBlendFactor` for an ambient Darkness effect by `ClientFog.setDarknessScale` (set each tick by `hollow_fog.js`): the game's fog, its world darkening and Iris' `darknessFactor` uniform all read that method. Loads on a test client; not yet looked at with a shader pack on.
