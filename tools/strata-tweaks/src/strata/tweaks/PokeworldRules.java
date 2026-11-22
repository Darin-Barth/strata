package strata.tweaks;

import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.level.Level;

/**
 * Wild Pokémon belong to the Pokémon world only. Cobblemon checks its dimension blocklist (filled by
 * kubejs/server_scripts/pokeworld_spawns.js) for the per-player spawner alone: a Poké Snack block and a Poké Rod
 * each run their own spawner and brought wild Pokémon into other dimensions (a Taillow in the Overworld, Nov 22).
 * CobblemonSnackMixin and CobblemonFishingMixin ask here.
 */
public final class PokeworldRules {
    private static final ResourceLocation POKEWORLD = ResourceLocation.fromNamespaceAndPath("pokeworld", "pokeworld");

    private PokeworldRules() {}

    public static boolean wildAllowed(Level level) {
        return level != null && level.dimension().location().equals(POKEWORLD);
    }
}
