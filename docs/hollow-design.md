# The Hollow

**Status: built.**

> Progression design (quest chapter, boss ladder, the Pale Beacon, fixes): `docs/hollow-progression.md`. What Hollow Ember gates across the pack: `docs/gate-map.md`.

A separate, opt-in horror dimension, `strata:hollow`. It leans mostly on dread and atmosphere, with some combat, and has unique loot that makes the trip worth it. Horror mobs exist only here.

## 1. Getting there
- **Frame:** a nether-portal-shaped frame of **resin bricks** (Vanilla Backport). Resin only comes from Overworld Pale Gardens (`resin_loot` and `pale_trades` are already off).
- **Lighter: the Pale Lantern** = Creaking Heart + soul lantern + resin clumps.
  - The Creaking Heart needs **Silk Touch** (Vanilla Backport's loot table matches vanilla). Without it the heart breaks into 1–3 resin clumps. Taking the heart also ends that garden's resin supply, which is a deliberate choice for the player.
  - The soul lantern means a Nether trip (soul sand/soil), so the Hollow is mid-game.
  - Reusable, like the Johto Bell. Lighting the portal plays a heartbeat or creak sound.
- Same portal setup as the Pokémon world (BBL Portals, one more entry in `kubejs/startup_scripts/pokeworld_portal.js`). It links 1:1 and returns to the Overworld.
- **Look and sound:** "Dead Signal", grey TV static that freezes now and then and once drops to black, in BBL Portals' "nether" texture slot; ash-grey dust. Near it the Nether whoosh becomes whispers, creaking, a slow heartbeat and cave noises, with long stretches of silence; ash, pale petals and smoke drift off it (`startup_scripts/portal_ambience.js`). The texture is stored in each portal block when it is lit; breaking and relighting a portal refreshes it.

## 2. The world
- **Dimension type:** permanent night (`fixed_time` 18000), `ambient_light` 0, monsters spawn at light 0–7. Beds don't let you sleep ("Something is watching you." via KubeJS), and respawn anchors don't work.
- **Terrain:** our own noise settings, built like the Pokémon world (a copy of vanilla, so Tectonic doesn't touch it). Mostly dense forest, swamp and cave country.
- **Biomes**, all copied under `strata:` and tagged only `#strata:hollow_biomes`, never `is_overworld` (otherwise Overworld mobs like Vampirism leak in and Hollow mobs leak out):
  - Hollow Pale Garden (copy of Vanilla Backport's; keeps Creaking Hearts and Creakings)
  - Hollow dark forest, Hollow swamp/mangrove, Hollow taiga (vanilla copies)
  - Dark palettes copied from Regions Unexplored (ashen woodland, blackwood taiga, fungal fen)
  - Grim & Bleak's 8 biomes (eerie forest, grim taiga, bleak plains, grimstone mountains, ...): they only exist in its own dimension, so we use them directly
  - Caves: deep dark style plus dripstone
- **Fog:** heavy fog that makes the Hollow hard to navigate: about 12 blocks of sight at full sanity down to 6 at none, and 30 down to 16 while holding a light (any lantern or torch, the Pale Lantern, glowstone, froglights, sea lanterns, glow sticks) in either hand, easing between the two. Client-side `startup_scripts/hollow_fog.js`, applied through Strata Tweaks so other mods' fog changes can't undo it; Distant Horizons' far terrain is off in the Hollow. With a shader pack on, the game's fog isn't drawn at all, so the script gives the player a client-only Darkness effect instead (shader packs draw that one): no light means near-black, a held light clears it.
- **Atmosphere** (biome effects, no extra mods): dark fog and black sky, ash/spore particles, cave mood sounds, quiet ambient loops, Deep Dark style music. AmbientSounds (in the pack) adds Hollow-only soundscapes such as whispers and distant knocks. A KubeJS script adds short Darkness pulses now and then while in the Hollow.

## 3. Mobs (6 new mods)
| Role | Mod | How it's kept in the Hollow |
|---|---|---|
| Dread | Cave Dweller ReEvolved (beta) | `dimension_whitelist = [strata:hollow]` |
| Dread | Weeping Angels | spawn tag → Hollow biomes; no interdimensional teleport, no snow angels |
| Dread | Sanity: Renewed | sanity meter and hallucinations in the Hollow only (per-dimension config); recovers outside |
| Combat + loot | Grim & Bleak | its biomes, mobs, structures and darksteel/red amber gear live in the Hollow; its own portal and Overworld ruins removed |
| Combat + loot | The Graveyard 4.0 | structure tags → Hollow biomes; its mobs through the Hollow's own spawn files, because the mod only adds its spawns to `is_overworld` biomes; hordes off (needs new dependency villagertradingplus) |
| Mini-bosses | Mutant Monsters | config spawns 0; our own Hollow spawn file |

Also in the Hollow: Creakings (Pale Garden copy). Every horror mod in the pack keeps its scares inside the Hollow and does not grief bases.

**Whispering Spirits** is back (1.4.4): its spirits spawn on the Hollow's surface, and Strata Tweaks limits its look-at check to the Hollow, twice a second over 32 blocks.

**Removed for lag:** Whispering Spirits (1.2.1 to 1.4.3; it raycast 100 blocks along every player's view every tick) and The Ravenous (after 1.2.1; it searched 70 blocks around every entity every tick). Both ran in every dimension, not just the Hollow. Before adding a horror mod, check what its tick handlers do.

**Spawn lists:** in the copied biomes the Graveyard's ghouls, revenants, skeleton creepers, nightmares and reapers make up about a third of monster spawns beside the vanilla ones; Grim & Bleak's biomes have its own mobs plus a few Graveyard ones. Quark's Stoneling and Toretoise, Alex's Mobs' Farseer and Mowzie's Grottol are removed from every Hollow biome: they sit in every monster list but can't spawn on the surface, and their weight left the Grim & Bleak biomes almost empty.

**Safety net:** an In Control! rule denies every horror mod's mobs outside `strata:hollow`, so a mod update can't leak them.

### Added Nov 22: The Obsessed and Eyes in the Darkness
- **The Obsessed** (stalker): picks players in the Hollow as targets and stalks them there in many forms, spider forms included; it watches, flees, follows close, builds and copies builds, opens doors, swaps torches for redstone torches, and can carry a player off and drop them nearby or back where it picked them up. It never acts in another dimension: a targeted player who goes home is left alone and is stalked again on the next visit. Item and horse stealing are off. Its bedside scare can't happen (no sleeping in the Hollow). Its own lair dimension is switched off in the mod. Settings: `config/obsessed_configurations.toml`; the Hollow-only part is in Strata Tweaks.
- **Eyes in the Darkness**: pairs of eyes that appear in the dark around a player, creep closer while unwatched and jump-scare (a short poison). Hollow only (`DimensionRules` in `config/eyesinthedarkness-server.toml`); one spawn attempt per player a minute.

## 3a. Scary but fair
No mob kills a player without a chance to survive. The Hollow should be scary and still fun.
- **Every threat has a warning and a counter.**
  - Cave Dweller: cave noises and a chase phase before an attack. You can run, block it off, or fight it.
  - Weeping Angels: they only move when unseen, so watching them and keeping lights up works.
  - Mutants: big, visible mini-bosses with readable attacks.
  - Sanity: hallucinations mostly just scare you, but below 25% sanity some become real mobs that attack (Rotting Stalker, Sneaking Terror; capped like every horror mob). Light, campfires, nearby players and resting outside the Hollow recover sanity. This is intentional.
- **No one-shots:** a KubeJS damage cap so a single hit from any Hollow horror mob can take at most ~40% of a player's max health (bosses excluded, since they keep designed stats). This also covers mod updates that buff damage.
- **Tuned in testing:** Cave Dweller damage, speed and spawn timers; Weeping Angel teleport range (short, same dimension only), with theft and light breaking off; Sanity's drain rate.
- **Breathing room:** a short grace period after arriving, safe-ish zones around the portal (light-based spawn rules), and Corail Tombstone keeps items safe on death.
- Spawn rates start low; we raise them after playtests rather than the other way round.

## 3b. Dread events
`kubejs/server_scripts/hollow_dread.js`. Only for players in the Hollow, never harmful, sounds played to the one player they target. After a 30 s quiet start, about one event every 45–75 seconds:
- **Footsteps:** steps come up behind you and stop the moment you turn around.
- **Whisper:** your own name (always the player hearing it), plus a whisper sound.
- **Phantom sounds:** a creeper hiss, door, chest, heartbeat, Enderman stare... with nothing there.
- **Torch flicker:** a nearby torch goes out and relights 2–4 s later.
- **Watcher:** a dark figure (a frozen, silent, invulnerable Enderman) at the edge of your view; it vanishes in smoke when you look at it, or after 15 s.
- **Fog:** 5 s of Darkness with a heartbeat.
- **Compasses and clocks spin:** the dimension type isn't "natural" (vanilla behaviour, like the Nether).

## 4. Loot and reward
- Hollow structures: Grim & Bleak chapels/ruins, Graveyard crypts and lich prison (Corrupted Champion boss), all Lootr per-player.
- Unique materials from the mods: darksteel and red amber (Grim & Bleak), Graveyard boss drops, mutant drops (Mutant skulls/armor, Endersoul Hand = earned short teleport).
- **Our own:** "Hollow Ember", dropped by Hollow mobs and found in Hollow chests, used as a gate ingredient for strong late-game items (full list in `docs/gate-map.md`).

## 4a. Implementation
- `tools/build_hollow.py` writes the dimension, biome copies, layout, tags and every mod override (re-run after a mod update). Terrain: the Pokémon world's vanilla router + Grim & Bleak's grimstone materials. Vanilla ores don't generate in grimstone: the Hollow is for loot, its ore is darksteel.
- Pale Lantern: animated texture (a dark iron cage around a pulsing Creaking Heart "eye", resin roots dripping), no enchantment shimmer. Hollow Ember: dark ember with a violet glow.
- Configs: Cave Dweller (`dimensionWhitelist = strata:hollow`, surface too, 1 at a time, 200 health, no shield disabling), Weeping Angels (spawn tag + dimension blacklist, groups ≤2, 48-block same-dimension teleports at 25%, no light breaking or theft, no snow angels), Mutant Monsters (config spawns 0; Hollow spawn file; Endersoul Hand range 64), The Graveyard (hordes off, smaller ghoul packs), Sanity: Renewed (drains ~0 outside the Hollow with slow recovery; `dimension/hollow.toml` turns them on, light/campfires/lanterns comfort, nearby players count more), In Control! `spawn.json` (horror mods: default in `strata:hollow`, denied everywhere else, for natural spawns and anything joining the world).
- Damage cap and grace: `startup_scripts/hollow_damage_cap.js`. Rules (recipe, no sleeping, Grim & Bleak's Compass of pain can't open Limbo, Hollow Ember drops): `server_scripts/hollow_rules.js`.
- Hollow Ember in chests: NeoForge loot modifiers on Grim & Bleak, Graveyard and catacomb chests (10–75%). Drops: horror mobs 15%, mutants 50% (1–2), bosses 3–5.
- Test server: boots clean (4/4 startup, 9/9 server scripts). `/locate`: Hollow biomes and Graveyard, Grim & Bleak and catacomb structures found in the Hollow, none in the Overworld; Grim & Bleak's Overworld portal ruins generate nowhere. Not yet tested with a client: portal, spawns, Sanity HUD, dread events.

## 5. Build steps
1. Add the 8 mods (Modrinth), plus villagertradingplus for The Graveyard.
2. `tools/build_hollow.py` (based on `build_pokeworld.py`): dimension, noise, biome copies with Hollow effects, biome tag, spawn and structure overrides.
3. Configs: Cave Dweller whitelist, Weeping Angels, Sanity per-dimension files, Mutant Monsters weights, Graveyard hordes off, In Control! deny rule.
4. KubeJS: portal entry, Pale Lantern recipe, bed message, Darkness pulses, Grim & Bleak portal removal, Hollow Ember.
5. Test server: `/locate` leak check (no Hollow mobs/structures elsewhere, no Overworld mobs in the Hollow), spawn counts in both, then an in-game test with a client (portal, Sanity HUD, Cave Dweller).
6. Pregenerate the Hollow on the server with Chunky.

## 6. Open items
- Sanity meter (section 3a): the strongest dread piece; its HUD still needs a client test.
- The Graveyard 4.0 is a recent release and needs VillagersTradingPlus.
- What Hollow Ember gates: `docs/gate-map.md` and `docs/hollow-progression.md`.
- Difficulty: the Hollow's mobs keep their designed stats, like bosses.

- **Held lights and sanity (Nov 21):** a light in either hand (the same list the fog uses) counts as standing in light for Sanity: Renewed, which otherwise only reads the block light where the player stands (`hollow_rules.js`). Panascraft's Skeleton Wolf is kept out of the Hollow (it never despawns and filled the dimension).

## 3c. The presence (Nov 21)
Darin after a visit: "dark and empty, not scary". `kubejs/server_scripts/hollow_presence.js` adds one hidden number per player, **dread** (0-100), and everything below reads it. It rises about 0.13 a second alone in the dark (up to 2.5 times as fast at no sanity, three quarters with a light in hand, half beside another player), falls in real light (block light 10+) and quickly inside a lit Pale Beacon's range, halves on leaving and resets on death. Stages at 25, 50, 75 and 95. Never in creative or spectator; nothing in it deals damage.
- **Sound:** wind as a bed, then placed sounds from the sides and behind, more often and nastier by stage: snapping branches, crows, a far church bell, knocks, cave noises, howls, a banshee, whispers, a death whistle (the horror mods' own sound files). A heartbeat from stage 3.
- **Echo steps:** now and then, while walking, footsteps follow exactly where you walked a moment ago, take two more steps after you stop, and break off if you turn to look.
- **Lights:** the held light flickers when the Follower is close or a scene triggers (server sends `hollow_flicker`; `client_scripts/hollow_flicker.js` hands it to the fog script, which pulls the fog in, or deepens the darkness under shaders). **Placed torches gutter out for good** and drop a stick (one torch near each player is tried every 6 s; soul torches last longer; never inside a beacon's range). Lanterns, campfires and the Pale Beacon hold.
- **The Follower:** a still, silent Cave Dweller. Stage 1: far off at the edge of view, gone when looked at. Stage 2: 11-16 blocks behind you; unseen, it steps 3 blocks closer every 2.6 s. Looked at, it holds your eye for a moment (a sting, the light flickers) and is gone. If it reaches you: a breath on your neck, 4 s of Darkness, some sanity lost, dread +10, no damage. Stage 3: it starts 7-10 blocks away and comes twice as often.
- **The hunt** (dread 95; low sanity only gets you there sooner; at most once every 10 minutes): all sound stops, a riser, then an **emergency broadcast** takes over the screen for 14 seconds (Nov 22, Strata Tweaks `Broadcast`: static, a red "EMERGENCY ALERT", an alert tone and a voice: "This is not a test. It has stopped hiding. Reach a lit Pale Beacon. Do not look behind you."; black at first, see-through from the third line so the player can run), and on its last line a real Cave Dweller appears 14-18 blocks behind and the mod's own chase runs (40% damage cap as always). It ends when the Dweller dies, after 130 s, or at a lit Pale Beacon; dread drops to 35.
- **Scenes** (things to find): about every 4-7 minutes of walking one is placed 34-44 blocks ahead on flat natural ground, at least 40 blocks from any other, and stays in the world: a cold camp (barrel with `strata:hollow/camp` loot), a grave with your name on it, a ring of black candles that all go out when you step in, a lantern on a post that falls as you reach it (you keep the lantern), a scarecrow whose head turns to face you whenever you look away.
- **Fog under shaders:** with Strata Tweaks 1.3.1 the client-only Darkness stays on while a light is held, at 40% strength (it used to switch off, leaving a clear view), and pulses to full on a flicker.
- The old dread events stay (footsteps, whisper, phantom sounds, fog pulse) and come up to twice as often at high dread; their torch flicker and Watcher are replaced by the above. `/hollowdread [value]` (ops) reads or sets dread.
