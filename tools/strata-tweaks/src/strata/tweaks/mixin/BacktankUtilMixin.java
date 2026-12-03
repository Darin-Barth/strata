package strata.tweaks.mixin;

import java.util.List;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.item.ItemStack;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;
import strata.tweaks.DivingSuit;

/** A Carapace or Abyssal backtank (TierTanks) holds two or three times the air. */
@Mixin(targets = "com.simibubi.create.content.equipment.armor.BacktankUtil", remap = false)
public abstract class BacktankUtilMixin {
    @Inject(method = "maxAir(Lnet/minecraft/world/item/ItemStack;)I", at = @At("RETURN"), cancellable = true, remap = false)
    private static void strata_tweaks$upgradedTank(ItemStack stack, CallbackInfoReturnable<Integer> cir) {
        int times = DivingSuit.tankMultiplier(stack);
        if (times > 1) cir.setReturnValue(cir.getReturnValue() * times);
    }

    /**
     * A tank in the Curios Back slot is reported twice: by Create (its Curios supplier) and by Deep Seas (its carried
     * tanks, which DivingSuit.carriedBacktanks answers with the Back slot included). The helmet adds up the air of
     * every entry, so the air timer showed double and ran at two seconds a second (Darin, Dec 2). Each stack counts once.
     */
    @Inject(method = "getAllWithAir", at = @At("RETURN"), remap = false)
    private static void strata_tweaks$eachTankOnce(LivingEntity entity, CallbackInfoReturnable<List<ItemStack>> cir) {
        List<ItemStack> tanks = cir.getReturnValue();
        for (int i = tanks.size() - 1; i > 0; i--) {
            ItemStack stack = tanks.get(i);
            for (int j = 0; j < i; j++) {
                if (tanks.get(j) == stack) { tanks.remove(i); break; }
            }
        }
    }
}
