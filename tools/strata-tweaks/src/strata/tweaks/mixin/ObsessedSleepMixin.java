package strata.tweaks.mixin;

import net.neoforged.neoforge.event.entity.player.CanPlayerSleepEvent;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import strata.tweaks.ObsessedRules;

/** The Obsessed's bedside visit has no dimension check of its own: outside the Hollow it never happens. */
@Mixin(targets = "net.theobsessed.procedures.PlayerSleepProcedure", remap = false)
public abstract class ObsessedSleepMixin {
    @Inject(method = "onPlayerInBed", at = @At("HEAD"), cancellable = true, remap = false)
    private static void strata_tweaks$hollowOnly(CanPlayerSleepEvent event, CallbackInfo ci) {
        if (!ObsessedRules.inHollow(event.getEntity().level())) ci.cancel();
    }
}
