package strata.tweaks.mixin;

import net.minecraft.resources.ResourceKey;
import net.minecraft.world.level.Level;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;
import strata.tweaks.ObsessedRules;

/**
 * The Obsessed has no dimension setting: its whole stalking loop (choosing a target, every stalker it places,
 * the building it copies) sits behind "is this level the Overworld", written as a comparison with
 * {@code Level.OVERWORLD}. Horror mobs live in the Hollow only, so in these three procedures that constant reads
 * as the Hollow: the mod then stalks players there and does nothing in the Overworld. The procedure that sends a
 * player home out of the lair (PlayerTick2) is left alone, so that still means the real Overworld.
 */
@Mixin(targets = {
        "net.theobsessed.procedures.PlayerTickProcedure",
        "net.theobsessed.procedures.PlaceBlockProcedure",
        "net.theobsessed.procedures.IdkStalkerNaturalEntitySpawningConditionProcedure"}, remap = false)
public abstract class ObsessedHollowMixin {
    @Redirect(method = "execute*", remap = false,
            at = @At(value = "FIELD", target = "Lnet/minecraft/world/level/Level;OVERWORLD:Lnet/minecraft/resources/ResourceKey;"))
    private static ResourceKey<Level> strata_tweaks$hollowIsHome() {
        return ObsessedRules.HOLLOW;
    }
}
