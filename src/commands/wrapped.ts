import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    type CommandInteraction,
    ComponentType,
    ContainerBuilder,
    MessageFlags,
    SlashCommandBuilder,
    type User,
} from "discord.js";

import type { BotContext } from "#/context.ts";
import type { ApplicationCommand } from "#/commands/command.ts";
import { ensureChatInputCommand } from "#/utils/interactionUtils.ts";
import { zonedNow } from "#/utils/dateUtils.ts";
import * as statsService from "#/service/stats.ts";
import log from "#log";

type Page = {
    title: string;
    content: string;
};

const fmt = (n: number, digits = 0) =>
    n.toLocaleString("de-DE", { minimumFractionDigits: digits, maximumFractionDigits: digits });

async function timed<T>(name: string, fn: () => Promise<T>): Promise<T> {
    const start = performance.now();
    try {
        return await fn();
    } finally {
        log.info(`wrapped: "${name}" stats took ${Math.round(performance.now() - start)}ms`);
    }
}

export default class WrappedCommand implements ApplicationCommand {
    name = "wrapped";
    description = "Zeigt deine Jahresstatistiken";

    applicationCommand = new SlashCommandBuilder()
        .setName(this.name)
        .setDescription(this.description);

    async handleInteraction(interaction: CommandInteraction, context: BotContext) {
        const cmd = ensureChatInputCommand(interaction);
        await this.#createWrappedView(context, interaction, cmd.user);
    }

    async #buildPages(context: BotContext, user: User, range: statsService.YearRange) {
        // The sqlite driver is synchronous, so running these in parallel would not help anyway
        const poll = await timed("polls", () => statsService.getPollStats(user.id, range));
        const loot = await timed("loot", () => statsService.getLootStats(user.id, range));
        const honor = await timed("honor", () => statsService.getHonorStats(user.id));
        const penis = await timed("penis", () => statsService.getPenisStats(user.id, range));
        const boobs = await timed("boobs", () => statsService.getBoobsStats(user.id, range));
        const quotes = await timed("quotes", () => statsService.getQuoteStats(user.id, range));
        const emotes = await timed("emotes", () => statsService.getTopEmotes(range, 5));
        const spotify = await timed("spotify", () =>
            statsService.getSpotifyStats(user.id, range, 5),
        );

        const pages: Page[] = [];

        pages.push({
            title: "📋 Umfragen",
            content:
                `Du hast **${fmt(poll.userPolls)}** Umfragen erstellt\n` +
                `und bei **${fmt(poll.userVotedPolls)}** Umfragen abgestimmt.\n\n` +
                `Insgesamt gab es dieses Jahr **${fmt(poll.totalPolls)}** Umfragen ` +
                `mit **${fmt(poll.totalVotes)}** Stimmen.`,
        });

        const lootLines = [
            `Du hast **${fmt(loot.dropsClaimed)}** Geschenke geöffnet` +
                (loot.nothingClaimed > 0
                    ? ` (und **${fmt(loot.nothingClaimed)}**× ✨Nichts✨ bekommen).`
                    : "."),
        ];
        if (loot.favoriteItem) {
            lootLines.push(
                `Am häufigsten: **${loot.favoriteItem.displayName}** (${fmt(loot.favoriteItem.count)}×)`,
            );
        }
        if (loot.doubleOrNothingWins > 0) {
            lootLines.push(`🎲 **${fmt(loot.doubleOrNothingWins)}**× Doppelt oder Nix gewonnen`);
        }
        if (loot.merkurleiterWins > 0) {
            lootLines.push(`🪜 **${fmt(loot.merkurleiterWins)}**× die Merkurleiter erklommen`);
        }
        if (loot.rarestItem) {
            const { displayName, rarity, shortDisplay } = loot.rarestItem;
            lootLines.push(
                `Dein wertvollstes Item: **${displayName}** ${shortDisplay} (${rarity})`,
            );
        }
        lootLines.push(
            "",
            `Aktuell hast du **${fmt(loot.itemCount)}** Items im Inventar – ` +
                `mehr als **${fmt(loot.itemCountPercentile, 1)}%** der anderen! 🎉`,
        );
        pages.push({ title: "🎁 Loot", content: lootLines.join("\n") });

        pages.push({
            title: "⭐ Ehre",
            content:
                honor.rank !== undefined
                    ? `Du hast aktuell **${fmt(honor.points, 1)}** Ehre-Punkte.\n` +
                      `Damit bist du auf **Platz ${honor.rank}** von ${honor.totalRanked}.` +
                      (honor.rank === 1 ? " 👑" : "")
                    : "Du hast keine Ehre. 😔",
        });

        pages.push({
            title: "💬 Zitate",
            content:
                quotes.rank !== undefined
                    ? `Du wurdest **${fmt(quotes.timesQuoted)}**× zitiert.\n` +
                      `Das ist **Platz ${quotes.rank}** auf dem Server` +
                      (quotes.rank === 1 ? " – Zitatkönig! 👑" : ".") +
                      `\n\n*Insgesamt wurden ${fmt(quotes.totalQuotes)} Nachrichten zitiert.*`
                    : "Du wurdest dieses Jahr kein einziges Mal zitiert. Sag mal was Lustiges!",
        });

        const measurementContent = (
            label: string,
            unit: string,
            stats: statsService.MeasurementStats | undefined,
        ) =>
            stats
                ? `**${label}:** Ø ${fmt(stats.averageSize, 1)}${unit} bei ${fmt(stats.measurementCount)} Messungen\n` +
                  `Rekord: ${stats.maxSize}${unit} | Tiefpunkt: ${stats.minSize}${unit}\n` +
                  `Größer als **${fmt(stats.averagePercentile, 1)}%** der anderen ` +
                  `*(Server-Ø: ${fmt(stats.serverAverageSize, 1)}${unit})*`
                : `**${label}:** Dieses Jahr nicht gemessen`;

        pages.push({
            title: "📏 Messungen",
            content: `${measurementContent("Penis", "cm", penis)}\n\n${measurementContent("Boobs", "", boobs)}`,
        });

        if (spotify) {
            const trackList = spotify.topTracks
                .map((t, i) => `${i + 1}. **${t.name}** – ${t.artists} (${fmt(t.count)}×)`)
                .join("\n");
            const artistList = spotify.topArtists
                .map((a, i) => `${i + 1}. **${a.name}** (${fmt(a.count)}×)`)
                .join("\n");
            pages.push({
                title: "🎧 Lauscher",
                content:
                    `Du hast **${fmt(spotify.playCount)}** Songs gehört – ` +
                    `das sind etwa **${fmt(spotify.minutesListened)}** Minuten.\n\n` +
                    `**Deine Top-Songs:**\n${trackList}\n\n` +
                    `**Deine Top-Künstler:**\n${artistList}`,
            });
        }

        pages.push({
            title: "😀 Emotes",
            content:
                emotes.length > 0
                    ? "Die beliebtesten Emotes auf dem Server:\n\n" +
                      emotes
                          .map((emote, idx) => {
                              const emoji = context.client.emojis.cache.get(emote.emoteId);
                              const display = emoji ? `${emoji}` : emote.emoteName;
                              return `${idx + 1}. ${display} – **${fmt(emote.usageCount)}**× verwendet`;
                          })
                          .join("\n")
                    : "Keine Emote-Statistiken verfügbar.",
        });

        const highlights = [
            `📋 ${fmt(poll.userPolls)} Umfragen erstellt, bei ${fmt(poll.userVotedPolls)} abgestimmt`,
            `🎁 ${fmt(loot.dropsClaimed)} Geschenke geöffnet`,
            `💬 ${fmt(quotes.timesQuoted)}× zitiert`,
        ];
        if (honor.rank !== undefined) {
            highlights.push(`⭐ Ehre-Platz ${honor.rank}`);
        }
        if (penis) {
            highlights.push(`📏 Penis-Rekord: ${penis.maxSize}cm`);
        }
        if (spotify?.topArtists[0]) {
            highlights.push(
                `🎧 ${fmt(spotify.minutesListened)} Minuten Musik, meistens ${spotify.topArtists[0].name}`,
            );
        }
        pages.push({
            title: "🏆 Dein Jahr",
            content: `${highlights.join("\n")}\n\n**Du bist:** ${getPersona(poll, loot, honor, quotes, spotify)}`,
        });

        return pages;
    }

    async #createWrappedView(context: BotContext, interaction: CommandInteraction, user: User) {
        // Computing the stats can take longer than the 3 seconds Discord gives us to respond
        await interaction.deferReply();

        const year = zonedNow().year;

        let pages: Page[];
        try {
            pages = await this.#buildPages(context, user, statsService.getYearRange(year));
        } catch (err) {
            log.error(err, "Could not compute wrapped stats");
            await interaction.editReply("Beim Berechnen deines Wrapped ist was explodiert. 💥");
            throw err;
        }

        function buildMessageData(pageIndex: number, disabled = false) {
            const page = pages[pageIndex];
            const container = new ContainerBuilder().addTextDisplayComponents(
                t => t.setContent(`## 📊 ${user}'s Wrapped ${year}`),
                t => t.setContent(`### ${page.title}`),
                t => t.setContent(page.content),
                t => t.setContent(`-# Seite ${pageIndex + 1}/${pages.length}`),
            );

            return {
                components: [
                    container,
                    new ActionRowBuilder<ButtonBuilder>().addComponents(
                        new ButtonBuilder()
                            .setCustomId("wrapped-prev")
                            .setLabel("← Zurück")
                            .setStyle(ButtonStyle.Secondary)
                            .setDisabled(disabled || pageIndex <= 0),
                        new ButtonBuilder()
                            .setCustomId("wrapped-next")
                            .setLabel("Weiter →")
                            .setStyle(ButtonStyle.Secondary)
                            .setDisabled(disabled || pageIndex >= pages.length - 1),
                    ),
                ],
            } as const;
        }

        let pageIndex = 0;

        const message = await interaction.editReply({
            ...buildMessageData(pageIndex),
            flags: MessageFlags.IsComponentsV2,
        });

        const collector = message.createMessageComponentCollector({
            componentType: ComponentType.Button,
            filter: i => i.user.id === interaction.user.id,
            time: 300_000, // 5 minutes
        });

        collector.on("collect", async i => {
            switch (i.customId) {
                case "wrapped-prev":
                    pageIndex = Math.max(0, pageIndex - 1);
                    break;
                case "wrapped-next":
                    pageIndex = Math.min(pages.length - 1, pageIndex + 1);
                    break;
                default:
                    log.warn(`Unknown customId: "${i.customId}"`);
                    return;
            }

            await i.update(buildMessageData(pageIndex)).catch(err => {
                log.error(err, "Could not update wrapped message");
            });
        });

        collector.on("end", async () => {
            await message.edit(buildMessageData(pageIndex, true)).catch(err => {
                log.error(err, "Could not disable wrapped buttons");
            });
        });
    }
}

function getPersona(
    poll: statsService.PollStats,
    loot: statsService.LootStats,
    honor: statsService.HonorStats,
    quotes: statsService.QuoteStats,
    spotify: statsService.SpotifyStats | undefined,
): string {
    if (honor.rank === 1) return "👑 Der Ehrenmann des Jahres";
    if (quotes.rank === 1) return "🎙️ Die Stimme des Servers";
    if (loot.doubleOrNothingWins + loot.merkurleiterWins >= 5) return "🎰 Zocker mit Glück";
    if (spotify && spotify.minutesListened >= 10_000) return "🎧 Der Dauerhörer";
    if (poll.userPolls >= 10) return "📋 Die Umfragemaschine";
    if (loot.itemCountPercentile >= 90) return "🐉 Der Drache auf dem Goldhaufen";
    if (quotes.timesQuoted >= 5) return "😂 Der Spaßvogel";
    if (poll.userVotedPolls >= 20) return "🗳️ Der fleißige Wähler";
    return "🌱 Ein stiller Genießer";
}
