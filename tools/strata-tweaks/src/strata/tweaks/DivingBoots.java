package strata.tweaks;

import io.netty.buffer.ByteBuf;
import net.minecraft.ChatFormatting;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.chat.Component;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.neoforged.neoforge.event.entity.player.PlayerEvent;
import net.neoforged.neoforge.network.PacketDistributor;
import net.neoforged.neoforge.network.event.RegisterPayloadHandlersEvent;
import net.neoforged.neoforge.network.handling.IPayloadContext;

/**
 * Diving boots that can be switched between weighted and free (Darin, Dec 2: stuck to the sea floor all the time,
 * nobody could swim in the Abyssal Plain). Create's diving boots pull the wearer down and stop them swimming
 * whenever they are in water ({@code DivingBootsItem.affects}); every tier of boots is a Create diving boot, so
 * one switch covers copper, netherite, Carapace and Abyssal. A key (client/DivingBootsClient) flips it; with the
 * boots free the wearer swims as if barefoot and the boots still count as part of the suit.
 *
 * <p>The choice is kept on the server with the player (it survives death and logging out) and sent to the client
 * when they join; the client holds its own copy because a player's movement is worked out on their side.
 */
public final class DivingBoots {
    private DivingBoots() {}

    private static final String FREE = "strata_boots_free";
    /** The local player's choice, on a client. */
    public static volatile boolean clientFree;

    public record Weight(boolean free) implements CustomPacketPayload {
        public static final Type<Weight> TYPE =
                new Type<>(ResourceLocation.fromNamespaceAndPath(StrataTweaks.MODID, "boots_weight"));
        public static final StreamCodec<ByteBuf, Weight> CODEC = ByteBufCodecs.BOOL.map(Weight::new, Weight::free);

        @Override
        public Type<Weight> type() {
            return TYPE;
        }
    }

    static void registerPayloads(RegisterPayloadHandlersEvent event) {
        // Optional: a client without it still joins and simply keeps weighted boots.
        event.registrar("1").optional().playBidirectional(Weight.TYPE, Weight.CODEC, DivingBoots::onWeight);
    }

    private static void onWeight(Weight message, IPayloadContext context) {
        if (context.player() instanceof ServerPlayer player) {
            persisted(player).putBoolean(FREE, message.free());
            player.displayClientMessage(Component.translatable(message.free()
                    ? "message.strata_tweaks.boots_free" : "message.strata_tweaks.boots_weighted").withStyle(ChatFormatting.AQUA), true);
        } else {
            clientFree = message.free();
        }
    }

    /** Tells a joining player's client what they chose last time. */
    public static void onLogin(PlayerEvent.PlayerLoggedInEvent event) {
        if (!(event.getEntity() instanceof ServerPlayer player) || !player.connection.hasChannel(Weight.TYPE)) return;
        PacketDistributor.sendToPlayer(player, new Weight(persisted(player).getBoolean(FREE)));
    }

    private static CompoundTag persisted(Player player) {
        CompoundTag data = player.getPersistentData();
        if (!data.contains(Player.PERSISTED_NBT_TAG)) data.put(Player.PERSISTED_NBT_TAG, new CompoundTag());
        return data.getCompound(Player.PERSISTED_NBT_TAG);
    }

    /** True when this wearer has switched the weight of their diving boots off. */
    public static boolean free(LivingEntity entity) {
        if (!(entity instanceof Player player)) return false;
        if (player.level().isClientSide) return clientFree && player.isLocalPlayer();
        CompoundTag data = player.getPersistentData();
        return data.contains(Player.PERSISTED_NBT_TAG) && data.getCompound(Player.PERSISTED_NBT_TAG).getBoolean(FREE);
    }
}
