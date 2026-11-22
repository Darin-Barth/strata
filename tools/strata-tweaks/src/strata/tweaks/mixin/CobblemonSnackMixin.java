package strata.tweaks.mixin;

import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.block.entity.BlockEntity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import strata.tweaks.PokeworldRules;

/** Outside the Pokémon world a Poké Snack attracts nothing (see PokeworldRules). */
@Mixin(targets = "com.cobblemon.mod.common.block.entity.PokeSnackBlockEntity", remap = false)
public abstract class CobblemonSnackMixin {
    @Inject(method = "randomTick", at = @At("HEAD"), cancellable = true, remap = false)
    private void strata_tweaks$noRandomSpawn(CallbackInfo ci) {
        if (!PokeworldRules.wildAllowed(((BlockEntity) (Object) this).getLevel())) ci.cancel();
    }

    @Inject(method = "attemptSpawn", at = @At("HEAD"), cancellable = true, remap = false)
    private void strata_tweaks$noSpawn(Player player, CallbackInfo ci) {
        if (!PokeworldRules.wildAllowed(((BlockEntity) (Object) this).getLevel())) ci.cancel();
    }
}
