package strata.tweaks;

import java.lang.reflect.Method;
import net.neoforged.neoforge.event.level.LevelEvent;

/**
 * Eyes in the Darkness attaches its spawner to a level in a level-load handler that is subscribed on the client
 * distribution only, so on a dedicated server the spawner is never attached and no eyes ever appear on their own
 * (single player is fine). On a dedicated server this calls that same handler.
 */
public final class EyesCompat {
    private static Method levelLoad;
    private static boolean failed;

    private EyesCompat() {}

    public static void onLevelLoad(LevelEvent.Load event) {
        if (failed || event.getLevel().isClientSide()) return;
        try {
            if (levelLoad == null) {
                levelLoad = Class.forName("dev.gigaherz.eyes.EyesSpawningManager").getMethod("levelLoad", LevelEvent.Load.class);
            }
            levelLoad.invoke(null, event);
        } catch (ReflectiveOperationException | LinkageError e) {
            failed = true;
            org.slf4j.LoggerFactory.getLogger("Strata Tweaks")
                    .error("Eyes in the Darkness: could not attach its spawner (did the mod change?)", e);
        }
    }
}
