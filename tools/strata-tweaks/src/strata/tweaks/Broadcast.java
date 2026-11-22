package strata.tweaks;

import io.netty.buffer.ByteBuf;
import java.util.Collection;
import net.minecraft.commands.Commands;
import net.minecraft.commands.arguments.EntityArgument;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerPlayer;
import net.neoforged.neoforge.event.RegisterCommandsEvent;
import net.neoforged.neoforge.network.PacketDistributor;
import net.neoforged.neoforge.network.event.RegisterPayloadHandlersEvent;

/**
 * The Hollow's emergency broadcast: a full-screen alert that takes over a player's screen for 14 seconds when the
 * presence starts hunting them (kubejs/server_scripts/hollow_presence.js runs /hollowbroadcast). The server only
 * says "now"; the picture and the sound are client/BroadcastClient.
 */
public final class Broadcast {
    private Broadcast() {}

    public record Show() implements CustomPacketPayload {
        public static final Show INSTANCE = new Show();
        public static final Type<Show> TYPE =
                new Type<>(ResourceLocation.fromNamespaceAndPath(StrataTweaks.MODID, "broadcast"));
        public static final StreamCodec<ByteBuf, Show> CODEC = StreamCodec.unit(INSTANCE);

        @Override
        public Type<Show> type() {
            return TYPE;
        }
    }

    static void registerPayloads(RegisterPayloadHandlersEvent event) {
        // Optional: a client without it still joins, and simply gets no broadcast.
        event.registrar("1").optional().playToClient(Show.TYPE, Show.CODEC,
                (message, context) -> strata.tweaks.client.BroadcastClient.start());
    }

    static void registerCommands(RegisterCommandsEvent event) {
        event.getDispatcher().register(Commands.literal("hollowbroadcast").requires(source -> source.hasPermission(2))
                .then(Commands.argument("targets", EntityArgument.players()).executes(context -> {
                    Collection<ServerPlayer> players = EntityArgument.getPlayers(context, "targets");
                    int sent = 0;
                    for (ServerPlayer player : players) {
                        if (!player.connection.hasChannel(Show.TYPE)) continue;
                        PacketDistributor.sendToPlayer(player, Show.INSTANCE);
                        sent++;
                    }
                    return sent;
                })));
    }
}
