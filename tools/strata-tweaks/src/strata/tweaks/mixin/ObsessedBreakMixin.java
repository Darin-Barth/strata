package strata.tweaks.mixin;

import net.neoforged.neoforge.event.level.BlockEvent;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import strata.tweaks.ObsessedRules;

/** The Obsessed's jump scare behind a broken block has no dimension check: it stays in the Hollow and the lair. */
@Mixin(targets = "net.theobsessed.procedures.BlockBrokenProcedure", remap = false)
public abstract class ObsessedBreakMixin {
    @Inject(method = "onBlockBreak", at = @At("HEAD"), cancellable = true, remap = false)
    private static void strata_tweaks$hollowOnly(BlockEvent.BreakEvent event, CallbackInfo ci) {
        if (!ObsessedRules.inHollowOrLair(event.getLevel())) ci.cancel();
    }
}
