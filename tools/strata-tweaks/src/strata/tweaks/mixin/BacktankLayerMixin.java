package strata.tweaks.mixin;

import com.simibubi.create.content.equipment.armor.BacktankItem;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;
import strata.tweaks.DivingSuit;

/**
 * Create draws a backtank on a player only when it sits in the chest slot. A tank worn in the Curios Back slot
 * (DivingSuit.wornOnBack) is drawn the same way, over whatever chestplate is on. Client only.
 */
@Mixin(targets = "com.simibubi.create.content.equipment.armor.BacktankArmorLayer", remap = false)
public abstract class BacktankLayerMixin {
    @Redirect(method = "render*", remap = false, at = @At(value = "INVOKE", remap = false,
            target = "Lcom/simibubi/create/content/equipment/armor/BacktankItem;getWornBy(Lnet/minecraft/world/entity/Entity;)Lcom/simibubi/create/content/equipment/armor/BacktankItem;"))
    private BacktankItem strata_tweaks$wornOnBack(Entity entity) {
        BacktankItem worn = BacktankItem.getWornBy(entity);
        if (worn == null && entity instanceof LivingEntity living && DivingSuit.wornOnBack(living).getItem() instanceof BacktankItem tank) return tank;
        return worn;
    }
}
