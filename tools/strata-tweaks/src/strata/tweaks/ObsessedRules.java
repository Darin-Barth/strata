package strata.tweaks;

import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.Registries;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.TickTask;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.LevelAccessor;
import net.neoforged.neoforge.event.entity.EntityMountEvent;
import net.neoforged.neoforge.event.entity.EntityTravelToDimensionEvent;
import net.neoforged.neoforge.event.tick.PlayerTickEvent;

/**
 * Where The Obsessed is allowed to act: the Hollow, and its own lair dimension (see the Obsessed mixins).
 * Also the way back out of the lair: the mod sends a player who leaves it to the Overworld and then to their
 * respawn point, so the place a player was taken from is remembered here and they are put back there.
 */
public final class ObsessedRules {
    public static final ResourceKey<Level> HOLLOW =
            ResourceKey.create(Registries.DIMENSION, ResourceLocation.fromNamespaceAndPath("strata", "hollow"));

    /** Where the player stood when they were taken into the lair (dimension, position, facing). */
    private static final String ORIGIN = "strata_tweaks:obsessed_origin";
    /** Set while the mod's own trip home (its {@code force_tp_home} flag) is running for a player with an origin. */
    private static final String LEAVING = "strata_tweaks:obsessed_leaving";
    /** The mod's flag: true from the moment a player leaves the lair until it has put them at their respawn point. */
    private static final String MOD_HOME_FLAG = "force_tp_home";

    /** Where the player stood when an Obsessed entity picked them up (dimension and block position). */
    private static final String GRABBED = "strata_tweaks:obsessed_grabbed";

    private ObsessedRules() {}

    /** Remembers where a player was when one of the mod's entities picked them up (its abduction). */
    public static void onMount(EntityMountEvent event) {
        if (!event.isMounting() || !(event.getEntityMounting() instanceof ServerPlayer player)) return;
        ResourceLocation type = net.minecraft.core.registries.BuiltInRegistries.ENTITY_TYPE.getKey(event.getEntityBeingMounted().getType());
        if (!type.getNamespace().equals("the_obsessed")) return;
        CompoundTag grabbed = new CompoundTag();
        grabbed.putString("dim", player.level().dimension().location().toString());
        grabbed.putLong("pos", player.blockPosition().asLong());
        player.getPersistentData().put(GRABBED, grabbed);
    }

    /** The place this player was last picked up, if that was in the dimension they are in now. */
    public static BlockPos grabPoint(ServerPlayer player) {
        CompoundTag data = player.getPersistentData();
        if (!data.contains(GRABBED)) return null;
        CompoundTag grabbed = data.getCompound(GRABBED);
        if (!grabbed.getString("dim").equals(player.level().dimension().location().toString())) return null;
        return clearSpot(player.serverLevel(), BlockPos.of(grabbed.getLong("pos")));
    }

    /**
     * The spot itself, or the first one above it with room to stand: the stalker builds, and may have built on
     * the place a player is being put back to.
     */
    private static BlockPos clearSpot(ServerLevel level, BlockPos pos) {
        for (int up = 0; up <= 16; up++) {
            BlockPos feet = pos.above(up);
            if (level.getBlockState(feet).getCollisionShape(level, feet).isEmpty()
                    && level.getBlockState(feet.above()).getCollisionShape(level, feet.above()).isEmpty()) return feet;
        }
        return pos;
    }

    public static boolean inHollow(LevelAccessor level) {
        return level instanceof Level real && real.dimension() == HOLLOW;
    }

    public static boolean inHollowOrLair(LevelAccessor level) {
        return level instanceof Level real && (real.dimension() == HOLLOW || isLair(real.dimension()));
    }

    private static boolean isLair(ResourceKey<Level> dimension) {
        ResourceLocation id = dimension.location();
        return id.getNamespace().equals("the_obsessed") && id.getPath().equals("obsessed_lair");
    }

    /** Remembers where a player was when something moved them into the lair. */
    public static void onTravel(EntityTravelToDimensionEvent event) {
        if (!(event.getEntity() instanceof ServerPlayer player)) return;
        if (!isLair(event.getDimension()) || isLair(player.level().dimension())) return;
        CompoundTag origin = new CompoundTag();
        origin.putString("dim", player.level().dimension().location().toString());
        origin.putDouble("x", player.getX());
        origin.putDouble("y", player.getY());
        origin.putDouble("z", player.getZ());
        origin.putFloat("yaw", player.getYRot());
        origin.putFloat("pitch", player.getXRot());
        player.getPersistentData().put(ORIGIN, origin);
        player.getPersistentData().remove(LEAVING);
    }

    /**
     * Once the mod has finished its own trip home (the flag went up and came down again), the player goes back
     * to where they were taken from. The move runs on the next server tick: a teleport made inside a player's own
     * tick is undone at the end of it.
     */
    public static void onPlayerTick(PlayerTickEvent.Post event) {
        if (!(event.getEntity() instanceof ServerPlayer player)) return;
        CompoundTag data = player.getPersistentData();
        if (!data.contains(ORIGIN)) return;
        if (data.getBoolean(MOD_HOME_FLAG)) {
            data.putBoolean(LEAVING, true);
            return;
        }
        if (!data.getBoolean(LEAVING) || isLair(player.level().dimension())) return;
        CompoundTag origin = data.getCompound(ORIGIN);
        data.remove(ORIGIN);
        data.remove(LEAVING);
        MinecraftServer server = player.server;
        ResourceLocation id = ResourceLocation.tryParse(origin.getString("dim"));
        if (id == null) return;
        ServerLevel level = server.getLevel(ResourceKey.create(Registries.DIMENSION, id));
        if (level == null) return;
        server.tell(new TickTask(server.getTickCount() + 1, () -> {
            if (player.isRemoved() || player.hasDisconnected()) return;
            BlockPos stood = BlockPos.containing(origin.getDouble("x"), origin.getDouble("y"), origin.getDouble("z"));
            int lift = clearSpot(level, stood).getY() - stood.getY();
            player.teleportTo(level, origin.getDouble("x"), origin.getDouble("y") + lift, origin.getDouble("z"),
                    origin.getFloat("yaw"), origin.getFloat("pitch"));
        }));
    }
}
