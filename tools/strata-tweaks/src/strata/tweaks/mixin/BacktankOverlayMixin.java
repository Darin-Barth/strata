package strata.tweaks.mixin;

import net.minecraft.client.player.LocalPlayer;
import net.minecraft.world.item.ItemStack;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;
import strata.tweaks.DivingSuit;

/** No remaining-air display for a tank the helmet may not breathe from (see BacktankBreatheMixin). */
@Mixin(targets = "com.simibubi.create.content.equipment.armor.RemainingAirOverlay", remap = false)
public abstract class BacktankOverlayMixin {
    @Inject(method = "getDisplayedBacktank", at = @At("HEAD"), cancellable = true, remap = false)
    private static void strata_tweaks$fullSuitOnly(LocalPlayer player, CallbackInfoReturnable<ItemStack> cir) {
        if (!DivingSuit.mayBreatheFromTank(player)) cir.setReturnValue(ItemStack.EMPTY);
    }
}
