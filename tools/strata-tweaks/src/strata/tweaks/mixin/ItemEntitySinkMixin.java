package strata.tweaks.mixin;

import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import strata.tweaks.StrataTweaks;

/**
 * Dropped items sink in the Abyssal Plain (Darin, Dec 2). In water an item drifts upward, and there the water
 * goes up to a stone ceiling: everything dropped, mined or looted rose out of reach, up to 480 blocks. Here an
 * item settles down to the sea floor instead (about two blocks a second). Lava is untouched. Runs on clients
 * too, so the item is drawn where the server has it.
 */
@Mixin(ItemEntity.class)
public abstract class ItemEntitySinkMixin {
    private static final ResourceKey<Level> STRATA_ABYSSAL_PLAIN =
            ResourceKey.create(Registries.DIMENSION, ResourceLocation.fromNamespaceAndPath("strata", "abyssal_plain"));

    @Inject(method = "setUnderwaterMovement", at = @At("HEAD"), cancellable = true)
    private void strata_tweaks$sinkInTheAbyss(CallbackInfo ci) {
        ItemEntity self = (ItemEntity) (Object) this;
        if (self.level().dimension() != STRATA_ABYSSAL_PLAIN || !StrataTweaks.abyssalItemsSink()) return;
        Vec3 motion = self.getDeltaMovement();
        self.setDeltaMovement(motion.x * 0.99, Math.max(motion.y - 0.02, -0.12), motion.z * 0.99);
        ci.cancel();
    }
}
