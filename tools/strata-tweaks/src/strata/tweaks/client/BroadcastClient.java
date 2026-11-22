package strata.tweaks.client;

import com.mojang.blaze3d.systems.RenderSystem;
import java.util.Random;
import net.minecraft.Util;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.sounds.SoundEvent;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.neoforge.client.event.RegisterGuiLayersEvent;

/**
 * Draws the Hollow's emergency broadcast over everything on screen and plays its sound (see Broadcast).
 *
 * The times below come from art/make_broadcast.py, which builds the sound: an alert tone, then five spoken
 * lines. The screen is black behind the static until the third line ("It has stopped hiding"); from there the
 * world shows through dimly, because the lines that follow tell the player to move. The player keeps control
 * throughout: this is a HUD layer, not a screen. The static is dim and slow on purpose (no bright full-screen
 * flashing).
 */
public final class BroadcastClient {
    private static final ResourceLocation HOLLOW = ResourceLocation.fromNamespaceAndPath("strata", "hollow");
    private static final ResourceLocation STATIC =
            ResourceLocation.fromNamespaceAndPath("strata_tweaks", "textures/gui/broadcast_static.png");
    private static final SoundEvent SOUND =
            SoundEvent.createVariableRangeEvent(ResourceLocation.fromNamespaceAndPath("strata_tweaks", "broadcast"));
    private static final int LENGTH = 14400, HEADER_AT = 350, SEE_THROUGH_AT = 7432, END_BURST = 500;
    /** When each line under the header appears (the first spoken line is the header itself). */
    private static final int[] CUES = {5357, 7432, 9392, 11605};
    private static final int[] COLOURS = {0xFFFFFFFF, 0xFFE02020, 0xFFFFFFFF, 0xFFE02020};
    private static final int RED = 0xFFE02020;

    private static final Random RANDOM = new Random();
    private static long startedAt;
    private static SoundInstance playing;
    private static int noiseX, noiseY;
    private static long noiseAt;

    private BroadcastClient() {}

    public static void init(IEventBus modBus) {
        modBus.addListener((RegisterGuiLayersEvent event) -> event.registerAboveAll(
                ResourceLocation.fromNamespaceAndPath("strata_tweaks", "broadcast"), BroadcastClient::render));
    }

    public static void start() {
        Minecraft mc = Minecraft.getInstance();
        if (mc.player == null) return;
        stop();
        startedAt = Util.getMillis();
        playing = SimpleSoundInstance.forUI(SOUND, 1f, 1f);
        mc.getSoundManager().play(playing);
    }

    private static void stop() {
        startedAt = 0;
        if (playing != null) Minecraft.getInstance().getSoundManager().stop(playing);
        playing = null;
    }

    private static void render(GuiGraphics graphics, DeltaTracker delta) {
        if (startedAt == 0) return;
        Minecraft mc = Minecraft.getInstance();
        long now = Util.getMillis();
        int t = (int) (now - startedAt);
        if (mc.player == null || t >= LENGTH || !mc.player.level().dimension().location().equals(HOLLOW)) {
            stop();
            return;
        }
        int w = graphics.guiWidth(), h = graphics.guiHeight();
        boolean burst = t < 300 || t > LENGTH - END_BURST;

        // Black behind it at first; later the world shows through.
        float dark = t < SEE_THROUGH_AT ? 1f : Math.max(0.5f, 1f - (t - SEE_THROUGH_AT) / 1200f * 0.5f);
        if (burst) dark = 1f;
        graphics.fill(0, 0, w, h, ((int) (dark * 255) << 24) | 0x050505);

        // Static: a noise tile at twice its size, moved about twelve times a second.
        if (now - noiseAt > 80) {
            noiseAt = now;
            noiseX = RANDOM.nextInt(128);
            noiseY = RANDOM.nextInt(128);
        }
        RenderSystem.enableBlend();
        graphics.pose().pushPose();
        graphics.pose().scale(2f, 2f, 1f);
        graphics.setColor(1f, 1f, 1f, burst ? 0.55f : 0.16f);
        graphics.blit(STATIC, 0, 0, (float) noiseX, (float) noiseY, w / 2 + 1, h / 2 + 1, 128, 128);
        graphics.setColor(1f, 1f, 1f, 1f);
        graphics.pose().popPose();
        for (int y = 0; y < h; y += 3) graphics.fill(0, y, w, y + 1, 0x38000000);
        int roll = (int) ((t / 9) % (h + 60)) - 60;
        graphics.fill(0, roll, w, roll + 40, 0x10FFFFFF);
        if (burst) return;

        if (t >= HEADER_AT) {
            float scale = Math.min(3f, w / 120f);
            int jitter = RANDOM.nextInt(40) == 0 ? RANDOM.nextInt(5) - 2 : 0;
            int barTop = h / 4 - 8, barBottom = barTop + (int) (9 * scale) + 14;
            // Once the world shows through, the text keeps a dark band behind it.
            graphics.fill(0, barTop, w, barBottom + 24 + (int) (CUES.length * (11 * Math.min(1.5f, w / 240f) + 6)), 0xB0050505);
            graphics.fill(0, barTop, w, barTop + 2, RED);
            graphics.fill(0, barBottom, w, barBottom + 2, RED);
            // The header blinks slowly while the tone plays, then holds.
            if (t > 2600 || (t / 360) % 2 == 0) {
                graphics.pose().pushPose();
                graphics.pose().translate(w / 2f + jitter, barTop + 9f, 0f);
                graphics.pose().scale(scale, scale, 1f);
                graphics.drawCenteredString(mc.font, Component.translatable("broadcast.strata_tweaks.header"), 0, 0, RED);
                graphics.pose().popPose();
            }
            float lineScale = Math.min(1.5f, w / 240f);
            int top = barBottom + 16;
            for (int i = 0; i < CUES.length; i++) {
                if (t < CUES[i]) break;
                graphics.pose().pushPose();
                graphics.pose().translate(w / 2f, top + i * 11f * lineScale + i * 6f, 0f);
                graphics.pose().scale(lineScale, lineScale, 1f);
                graphics.drawCenteredString(mc.font, Component.translatable("broadcast.strata_tweaks.line" + i), 0, 0, COLOURS[i]);
                graphics.pose().popPose();
            }
        }
    }
}
