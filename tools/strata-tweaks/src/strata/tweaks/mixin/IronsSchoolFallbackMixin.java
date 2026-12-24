package strata.tweaks.mixin;

import net.minecraft.resources.ResourceLocation;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

/**
 * Crystal Chronicles 0.0.9 creates a spell school, {@code crystal_chronicles:prismatic}, for its Prismatic Portal
 * spell but never registers it. Iron's Spells 3.16.4 looks every spell's school up when it builds the spell config,
 * finds none, falls back to Evocation, counts that as a config error and tells every player who joins that the
 * world spell config has errors. Here a lookup of that one school asks for Evocation directly: the same outcome,
 * without the error. Drop this once Crystal Chronicles registers its school.
 */
@Mixin(targets = "io.redspace.ironsspellbooks.api.registry.SchoolRegistry", remap = false)
public abstract class IronsSchoolFallbackMixin {
    private static final ResourceLocation STRATA_TWEAKS$PRISMATIC =
            ResourceLocation.fromNamespaceAndPath("crystal_chronicles", "prismatic");
    private static final ResourceLocation STRATA_TWEAKS$EVOCATION =
            ResourceLocation.fromNamespaceAndPath("irons_spellbooks", "evocation");

    @ModifyVariable(method = "getSchool", at = @At("HEAD"), argsOnly = true, remap = false)
    private static ResourceLocation strata_tweaks$prismaticIsEvocation(ResourceLocation id) {
        return STRATA_TWEAKS$PRISMATIC.equals(id) ? STRATA_TWEAKS$EVOCATION : id;
    }
}
