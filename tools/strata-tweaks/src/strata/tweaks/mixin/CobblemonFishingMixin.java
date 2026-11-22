package strata.tweaks.mixin;

import net.minecraft.world.entity.Entity;
import net.minecraft.world.item.ItemStack;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;
import strata.tweaks.PokeworldRules;

/** Outside the Pokémon world a Poké Rod hooks items only, never a Pokémon (see PokeworldRules). */
@Mixin(targets = "com.cobblemon.mod.common.entity.fishing.PokeRodFishingBobberEntity", remap = false)
public abstract class CobblemonFishingMixin {
    @Inject(method = "getPokemonSpawnChance", at = @At("HEAD"), cancellable = true, remap = false)
    private void strata_tweaks$itemsOnly(ItemStack bait, CallbackInfoReturnable<Integer> cir) {
        if (!PokeworldRules.wildAllowed(((Entity) (Object) this).level())) cir.setReturnValue(0);
    }
}
