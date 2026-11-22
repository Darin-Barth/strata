package strata.tweaks.mixin;

import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.LivingEntity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;
import strata.tweaks.ClientFog;

/**
 * With a shader pack on, the Hollow's fog is a client-only Darkness effect (shader packs never read the
 * game's fog distance; kubejs/startup_scripts/hollow_fog.js). That effect is all or nothing, so a held light
 * used to switch it off altogether and the Hollow was a clear, dim forest (Darin, Nov 21). The game's fog,
 * its world darkening and Iris' darknessFactor uniform all read the effect's strength from this one method,
 * so the script's ambient Darkness can be shown at part strength: weaker while a light is held, and pulsing
 * when the light flickers. A real Darkness from the server (not ambient) is left alone.
 */
@Mixin(MobEffectInstance.class)
public abstract class DarknessBlendMixin {
    @Inject(method = "getBlendFactor", at = @At("RETURN"), cancellable = true)
    private void strata_tweaks$partDarkness(LivingEntity entity, float partialTick, CallbackInfoReturnable<Float> cir) {
        float scale = ClientFog.darknessScale();
        if (scale >= 1f) return;
        MobEffectInstance self = (MobEffectInstance) (Object) this;
        if (self.isAmbient() && self.is(MobEffects.DARKNESS)) cir.setReturnValue(cir.getReturnValue() * scale);
    }
}
