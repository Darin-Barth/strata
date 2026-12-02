package strata.tweaks.mixin;

import com.simibubi.create.content.equipment.armor.BacktankUtil;
import java.util.List;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.item.ItemStack;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;
import strata.tweaks.DivingSuit;

/**
 * A diving helmet breathes from a backtank only with the whole suit on (DivingSuit.mayBreatheFromTank). Only the
 * helmet's own lookup is changed: tools that run on backtank air (Extendo Grip, Potato Cannon) still find the tank.
 */
@Mixin(targets = "com.simibubi.create.content.equipment.armor.DivingHelmetItem", remap = false)
public abstract class BacktankBreatheMixin {
    @Redirect(method = "breatheUnderwater", remap = false, at = @At(value = "INVOKE", remap = false,
            target = "Lcom/simibubi/create/content/equipment/armor/BacktankUtil;getAllWithAir(Lnet/minecraft/world/entity/LivingEntity;)Ljava/util/List;"))
    private static List<ItemStack> strata_tweaks$fullSuitOnly(LivingEntity entity) {
        return DivingSuit.mayBreatheFromTank(entity) ? BacktankUtil.getAllWithAir(entity) : List.of();
    }
}
