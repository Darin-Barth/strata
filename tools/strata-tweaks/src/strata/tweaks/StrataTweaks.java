package strata.tweaks;

import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.ModContainer;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.config.ModConfig;
import net.neoforged.fml.loading.FMLEnvironment;
import net.neoforged.neoforge.common.ModConfigSpec;
import net.neoforged.neoforge.common.NeoForge;

/** Strata's own small server fixes (see tools/strata-tweaks/README.md). */
@Mod(StrataTweaks.MODID)
public final class StrataTweaks {
    public static final String MODID = "strata_tweaks";

    private static final ModConfigSpec.Builder BUILDER = new ModConfigSpec.Builder();
    public static final ModConfigSpec.BooleanValue SKIP_MOD_STRUCTURE_FIXERS = BUILDER
            .comment("Skip Steam 'n' Rails' and Brewin' and Chewin' extra data-fixer passes when a structure template",
                    "(a saved building piece) is read. Those passes tripled the cost of reading templates, which runs",
                    "on the main thread and froze the server for seconds while players explored.")
            .define("skipModStructureFixers", true);
    public static final ModConfigSpec.DoubleValue MONSTER_CAP_SCALE = BUILDER
            .comment("Multiplier for the natural hostile mob cap (vanilla 70 per player area). 1.0 = vanilla.")
            .defineInRange("monsterCapScale", 0.8, 0.1, 2.0);
    public static final ModConfigSpec.BooleanValue ABYSSAL_ROOMS_NEED_OXYGEN = BUILDER
            .comment("In the Abyssal Plain, a dry room a player stands in must have a Create: Deep Seas Oxygen Diffuser",
                    "holding oxygen, or it floods (see AbyssalAir). The Lifepod and ships are exempt.")
            .define("abyssalRoomsNeedOxygen", true);
    public static final ModConfigSpec.BooleanValue ABYSSAL_DIFFUSERS_PUSH_WATER = BUILDER
            .comment("In the Abyssal Plain, an Oxygen Diffuser holding oxygen pushes the water out of a closed room,",
                    "from the ceiling down (nothing else can dry a room there). Does nothing in a space open to the sea.")
            .define("abyssalDiffusersPushWater", true);
    public static final ModConfigSpec.IntValue SUIT_DEPTH_CARAPACE = BUILDER
            .comment("How deep the Carapace Diving Suit (tier 2) holds out, in metres of water. Deep Seas' Copper Diving Suit",
                    "holds to 280 m; 60 m past a suit's limit kills. 0 = no limit.")
            .defineInRange("divingSuitDepthCarapace", 420, 0, 100000);
    public static final ModConfigSpec.IntValue SUIT_DEPTH_ABYSSAL = BUILDER
            .comment("The same for the Abyssal Diving Suit (tier 3). 0 = no limit.")
            .defineInRange("divingSuitDepthAbyssal", 0, 0, 100000);
    public static final ModConfigSpec.DoubleValue ABYSSAL_SUIT_LASER_SCALE = BUILDER
            .comment("Share of the Leviathan's laser damage a diver in the full Abyssal Diving Suit takes (about 10 a hit,",
                    "three hits a second, hardly reduced by armour). 1.0 = no protection.")
            .defineInRange("abyssalSuitLaserScale", 0.25, 0.0, 1.0);
    public static final ModConfigSpec.DoubleValue VAMPIRE_CAP_SCALE = BUILDER
            .comment("Multiplier for Vampirism's own spawn cap for vampires (30 per player area, separate from the",
                    "hostile mob cap above). 1.0 = as the mod ships.")
            .defineInRange("vampireCapScale", 0.4, 0.0, 2.0);
    public static final ModConfigSpec.DoubleValue VAMPIRE_BITE_INFECT_CHANCE = BUILDER
            .comment("Chance that a vampire mob's bite infects the player with Sanguinare Vampiris. The mod infects on",
                    "every bite (1.0). A vampire player infecting someone on purpose is not affected.")
            .defineInRange("vampireBiteInfectChance", 0.15, 0.0, 1.0);
    public static final ModConfigSpec.BooleanValue ABYSSAL_ITEMS_SINK = BUILDER
            .comment("In the Abyssal Plain, dropped items sink to the sea floor instead of floating up to the ceiling.",
                    "Clients read their own copy of this file, so keep it the same on both sides.")
            .define("abyssalItemsSink", true);
    public static final ModConfigSpec SPEC = BUILDER.build();

    public StrataTweaks(IEventBus modBus, ModContainer container) {
        container.registerConfig(ModConfig.Type.COMMON, SPEC);
        DivingSuit.MATERIALS.register(modBus);
        TierTanks.BLOCKS.register(modBus);
        DivingSuit.ITEMS.register(modBus);
        modBus.addListener(TierTanks::addToBlockEntity);
        modBus.addListener(TierTanks::commonSetup);
        modBus.addListener(DivingSuit::addToTabs);
        Omnistrata.COMPONENTS.register(modBus);
        Omnistrata.ITEMS.register(modBus);
        Omnistrata.MENUS.register(modBus);
        modBus.addListener(Omnistrata::registerPayloads);
        modBus.addListener(Omnistrata::addToTabs);
        if (FMLEnvironment.dist.isClient()) strata.tweaks.client.OmnistrataClient.init(modBus);
        modBus.addListener(Broadcast::registerPayloads);
        NeoForge.EVENT_BUS.addListener(Broadcast::registerCommands);
        if (FMLEnvironment.dist.isClient()) strata.tweaks.client.BroadcastClient.init(modBus);
        modBus.addListener(DivingBoots::registerPayloads);
        NeoForge.EVENT_BUS.addListener(DivingBoots::onLogin);
        if (FMLEnvironment.dist.isClient()) strata.tweaks.client.DivingBootsClient.init(modBus);
        NeoForge.EVENT_BUS.addListener(AbyssalAir::onPlayerTick);
        NeoForge.EVENT_BUS.addListener(DivingSuit::onIncomingDamage);
        NeoForge.EVENT_BUS.addListener(DivingSuit::onChangedDimension);
        if (FMLEnvironment.dist.isDedicatedServer() && net.neoforged.fml.ModList.get().isLoaded("eyesinthedarkness")) {
            NeoForge.EVENT_BUS.addListener(EyesCompat::onLevelLoad);
        }
        if (net.neoforged.fml.ModList.get().isLoaded("the_obsessed")) {
            NeoForge.EVENT_BUS.addListener(ObsessedRules::onMount);
            NeoForge.EVENT_BUS.addListener(ObsessedRules::onTravel);
            NeoForge.EVENT_BUS.addListener(ObsessedRules::onPlayerTick);
        }
    }

    public static boolean skipModStructureFixers() {
        return !SPEC.isLoaded() || SKIP_MOD_STRUCTURE_FIXERS.getAsBoolean();
    }

    public static boolean abyssalRoomsNeedOxygen() {
        return !SPEC.isLoaded() || ABYSSAL_ROOMS_NEED_OXYGEN.getAsBoolean();
    }

    public static boolean abyssalDiffusersPushWater() {
        return !SPEC.isLoaded() || ABYSSAL_DIFFUSERS_PUSH_WATER.getAsBoolean();
    }

    public static boolean abyssalItemsSink() {
        return !SPEC.isLoaded() || ABYSSAL_ITEMS_SINK.getAsBoolean();
    }

    public static int suitDepthCarapace() {
        return SPEC.isLoaded() ? SUIT_DEPTH_CARAPACE.get() : 420;
    }

    public static int suitDepthAbyssal() {
        return SPEC.isLoaded() ? SUIT_DEPTH_ABYSSAL.get() : 0;
    }

    public static double abyssalSuitLaserScale() {
        return SPEC.isLoaded() ? ABYSSAL_SUIT_LASER_SCALE.get() : 0.25;
    }

    public static double vampireCapScale() {
        return SPEC.isLoaded() ? VAMPIRE_CAP_SCALE.get() : 1.0;
    }

    public static double vampireBiteInfectChance() {
        return SPEC.isLoaded() ? VAMPIRE_BITE_INFECT_CHANCE.get() : 1.0;
    }

    public static double monsterCapScale() {
        return SPEC.isLoaded() ? MONSTER_CAP_SCALE.get() : 1.0;
    }
}
