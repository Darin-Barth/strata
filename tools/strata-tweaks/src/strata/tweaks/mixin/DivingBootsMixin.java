package strata.tweaks.mixin;

import net.minecraft.world.entity.LivingEntity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;
import strata.tweaks.DivingBoots;

/**
 * Create's diving boots: {@code affects} decides whether the wearer is pulled down and kept from swimming, and
 * marks them "HeavyBoots" for Create's other movement patches. A wearer who switched the weight off
 * ({@link DivingBoots}) is not affected and loses the mark. Our Carapace and Abyssal boots are subclasses of the
 * same item, so this covers every tier. Re-check after a Create update (it fails loudly at start-up).
 */
@Mixin(targets = "com.simibubi.create.content.equipment.armor.DivingBootsItem", remap = false)
public abstract class DivingBootsMixin {
    @Inject(method = "affects", at = @At("HEAD"), cancellable = true, remap = false)
    private static void strata_tweaks$freeBoots(LivingEntity entity, CallbackInfoReturnable<Boolean> cir) {
        if (!DivingBoots.free(entity)) return;
        entity.getPersistentData().remove("HeavyBoots");
        cir.setReturnValue(false);
    }
}
