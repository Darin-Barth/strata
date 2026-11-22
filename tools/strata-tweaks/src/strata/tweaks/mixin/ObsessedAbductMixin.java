package strata.tweaks.mixin;

import net.minecraft.core.BlockPos;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.level.Level;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;
import strata.tweaks.ObsessedRules;

/**
 * The Obsessed's abduction ends, half the time, with the player moved to their respawn point if it is in the
 * dimension they are in, and otherwise to the world spawn's coordinates in that dimension. In the Hollow that
 * second case is a random spot, possibly inside rock. Here the abduction reads the place the player was grabbed
 * (ObsessedRules remembers it when they are picked up) as their respawn point, so they are put back there.
 */
@Mixin(targets = "net.theobsessed.procedures.IdkStalkerAbductTickProcedure", remap = false)
public abstract class ObsessedAbductMixin {
    @Redirect(method = "*", remap = false,
            at = @At(value = "INVOKE", target = "Lnet/minecraft/server/level/ServerPlayer;getRespawnDimension()Lnet/minecraft/resources/ResourceKey;"))
    private static ResourceKey<Level> strata_tweaks$grabbedHere(ServerPlayer player) {
        return ObsessedRules.grabPoint(player) != null ? player.level().dimension() : player.getRespawnDimension();
    }

    @Redirect(method = "*", remap = false,
            at = @At(value = "INVOKE", target = "Lnet/minecraft/server/level/ServerPlayer;getRespawnPosition()Lnet/minecraft/core/BlockPos;"))
    private static BlockPos strata_tweaks$grabPoint(ServerPlayer player) {
        BlockPos grabbed = ObsessedRules.grabPoint(player);
        return grabbed != null ? grabbed : player.getRespawnPosition();
    }
}
