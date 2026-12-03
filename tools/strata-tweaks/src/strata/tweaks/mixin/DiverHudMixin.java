package strata.tweaks.mixin;

import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyArg;

/**
 * Deep Seas draws its depth line ("270 m / 280 m", shown near a suit's limit) in the bottom right corner, 14 pixels
 * up: exactly where CobbleDollars draws its money box (54 x 14 in the same corner), so the two ran into each other
 * (Darin, Dec 2). The line moves up to sit above the box. Re-check after a Deep Seas update (it fails loudly at
 * start-up if the draw call moved).
 */
@Mixin(targets = "com.maxenonyme.createsubmarine.submarine.client.DiverHud", remap = false)
public abstract class DiverHudMixin {
    private static final int STRATA_RAISE = 16;

    @ModifyArg(method = "onRenderGui", remap = false, index = 3,
            at = @At(value = "INVOKE",
                    target = "Lnet/minecraft/client/gui/GuiGraphics;drawString(Lnet/minecraft/client/gui/Font;Ljava/lang/String;IIIZ)I"))
    private static int strata_tweaks$depthLineAboveMoney(int y) {
        return y - STRATA_RAISE;
    }
}
