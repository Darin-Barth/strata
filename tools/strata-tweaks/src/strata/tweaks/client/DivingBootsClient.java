package strata.tweaks.client;

import com.mojang.blaze3d.platform.InputConstants;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.client.event.RegisterKeyMappingsEvent;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.network.PacketDistributor;
import strata.tweaks.DivingBoots;

/** The key that switches diving boots between weighted and free (see {@link DivingBoots}). */
public final class DivingBootsClient {
    private static final KeyMapping KEY = new KeyMapping("key.strata_tweaks.boots_weight", InputConstants.Type.KEYSYM,
            InputConstants.KEY_SEMICOLON, "key.categories.strata_tweaks");

    private DivingBootsClient() {}

    public static void init(IEventBus modBus) {
        modBus.addListener((RegisterKeyMappingsEvent event) -> event.register(KEY));
        NeoForge.EVENT_BUS.addListener(DivingBootsClient::onTick);
    }

    private static void onTick(ClientTickEvent.Post event) {
        Minecraft mc = Minecraft.getInstance();
        if (mc.player == null) return;
        while (KEY.consumeClick()) toggle();
    }

    /** Flips the local player's choice and tells the server (which answers with the action-bar line). */
    public static void toggle() {
        DivingBoots.clientFree = !DivingBoots.clientFree;
        PacketDistributor.sendToServer(new DivingBoots.Weight(DivingBoots.clientFree));
    }
}
