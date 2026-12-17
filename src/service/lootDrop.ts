import * as fs from "node:fs/promises";

import {
    ButtonBuilder,
    ButtonStyle,
    ChannelType,
    ComponentType,
    type Message,
    type TextChannel,
    type User,
    type GuildMember,
    type Interaction,
    type GuildBasedChannel,
    type TextBasedChannel,
    MessageFlags,
    ContainerBuilder,
    ActionRowBuilder,
    type MessageEditOptions,
    type MessageComponentInteraction,
    type BaseMessageOptions,
} from "discord.js";
import * as sentry from "@sentry/node";

import type { BotContext } from "#/context.ts";
import type { Loot, LootId } from "#/storage/db/model.ts";
import type {
    LootAttributeTemplate,
    LootTemplate,
    SeasonalWeightConfig,
    TimeBasedWeightConfig,
} from "#/storage/loot.ts";
import {
    randomBoolean,
    randomEntry,
    randomEntryWeighted,
    randomSetEntry,
} from "#/service/random.ts";
import * as timeUtils from "#/utils/time.ts";
import { zonedNow } from "#/utils/dateUtils.ts";

import * as lootService from "#/service/loot.ts";
import {
    LootAttributeClass,
    LootAttributeKind,
    type LootAttributeKindId,
    lootAttributeTemplates,
    LootKind,
    lootTemplates,
} from "#/service/lootData.ts";

import log from "#log";

const lootTimeoutMs = timeUtils.minutes(1);

export async function runDropAttempt(context: BotContext) {
    const lootConfig = context.commandConfig.loot;
    const shouldDropLoot = randomBoolean(lootConfig.dropChance);
    if (!shouldDropLoot) {
        return;
    }

    const fallbackChannel = context.textChannels.hauptchat;
    const targetChannelId = lootConfig.allowedChannelIds
        ? randomSetEntry(lootConfig.allowedChannelIds)
        : fallbackChannel.id;

    const targetChannel = (await context.client.channels.fetch(targetChannelId)) ?? fallbackChannel;

    if (targetChannel.type !== ChannelType.GuildText) {
        log.error(
            `Loot target channel ${targetChannelId} is not a guild+text channel, aborting drop`,
        );
        return;
    }

    const lm = targetChannel.lastMessage?.createdAt;
    if (lm === undefined) {
        log.info(
            `Would have dropped loot to ${targetChannel.name}, but it does not have any messages yet`,
        );
        return;
    }

    const now = Temporal.Now.instant();
    const lastMessage = lm.toTemporalInstant();
    const passedTime = now.since(lastMessage);

    if (passedTime.subtract(lootConfig.maxTimePassedSinceLastMessage).sign > 0) {
        log.info(
            `Would have dropped loot to ${targetChannel.name}, but it was too soon since the last message (${lootConfig.maxTimePassedSinceLastMessage})`,
        );
        return;
    }

    log.info(
        `Randomization hit threshold (${lootConfig.dropChance}). Dropping loot to ${targetChannel.name}!`,
    );
    await postLootDrop(context, targetChannel, undefined, randomizedLootClaim());
}

export type ClaimedLootDrop = {
    loot: Loot;
    template: LootTemplate;
    rarity: LootAttributeTemplate | undefined;
    messages: readonly string[];
};

export type LootClaimCallback = (
    winner: User,
    message: Message<true>,
) => Promise<ClaimedLootDrop | undefined>;

export function randomizedLootClaim(predecessorLootId: LootId | null = null): LootClaimCallback {
    return async (winner, message) => {
        const drop = await randomizedLootDrop(winner);
        const loot = await lootService.createLoot(
            drop.template,
            winner,
            message,
            "drop",
            predecessorLootId,
            drop.rarity ?? null,
        );
        if (!loot) return undefined;
        return { loot, ...drop };
    };
}

export async function randomizedLootDrop(winner: User): Promise<Omit<ClaimedLootDrop, "loot">> {
    const now = zonedNow();
    const timeBasedWeightKey = getTimeBasedKey(now);
    const seasonKey = getSeasonKey(now);

    const defaultWeights = lootTemplates.map(t =>
        getEffectiveWeight(t, timeBasedWeightKey, seasonKey),
    );

    const { messages, weights } = await getDropWeightAdjustments(winner, defaultWeights);

    const template = randomEntryWeighted(lootTemplates, weights);

    const rarities = lootAttributeTemplates.filter(a => a.classId === LootAttributeClass.RARITY);
    const rarityWeights = rarities.map(a => a.initialDropWeight ?? 0);

    const rarity =
        template.id === LootKind.NICHTS
            ? undefined
            : (randomEntryWeighted(rarities, rarityWeights) ?? undefined);

    return { template, rarity, messages };
}

export async function postLootDrop(
    context: BotContext,
    channel: GuildBasedChannel & TextBasedChannel,
    donor: User | undefined,
    onClaim: LootClaimCallback,
): Promise<Loot | void> {
    const takeLootButton = new ButtonBuilder()
        .setCustomId("take-loot")
        .setLabel("Geschenk nehmen")
        .setStyle(ButtonStyle.Primary);

    const timeoutSeconds = (lootTimeoutMs / 1000) | 0;
    const message = await channel.send({
        flags: MessageFlags.IsComponentsV2,
        embeds: [],
        components: [
            new ContainerBuilder()
                .addTextDisplayComponents(
                    header => header.setContent("# Geschenk"),
                    body =>
                        body.setContent(
                            donor
                                ? `${donor} hat ein Geschenk fallen lassen! Öffne es schnell, in ${timeoutSeconds} Sekunden ist es weg!`
                                : `Ein Geschenk ist aufgetaucht! Öffne es schnell, in ${timeoutSeconds} Sekunden ist es weg!`,
                        ),
                )
                .addMediaGalleryComponents(media =>
                    media.addItems(image => image.setURL("attachment://00-unopened.gif")),
                ),
            new ActionRowBuilder<ButtonBuilder>().addComponents(takeLootButton),
        ],
        files: [
            {
                name: "00-unopened.gif",
                attachment: await fs.readFile("assets/loot/00-unopened.gif"),
            },
        ],
    });

    let interaction: Interaction | undefined;

    try {
        interaction = await message.awaitMessageComponent({
            filter: i => i.customId === "take-loot",
            componentType: ComponentType.Button,
            time: lootTimeoutMs,
        });
    } catch {
        log.info(`Loot drop ${message.id} timed out; loot was not claimed, cleaning up`);
        await message.edit({
            flags: MessageFlags.IsComponentsV2,
            components: [
                new ContainerBuilder().addTextDisplayComponents(
                    header => header.setContent("-# Geschenk"),
                    body =>
                        body.setContent(
                            donor
                                ? // TODO: `Keiner wollte das Geschenk von ${donor} haben. ${donor} hat es wieder mitgenommen.`
                                  `Das Geschenk von ${donor} verpuffte im nichts :(`
                                : `Oki aber nächstes mal bitti aufmachi, sonst muss ichs wieder mitnehmi ${context.emoji.sadHamster}`,
                        ),
                    footer => footer.setContent("-# ❌ Niemand war schnell genug"),
                ),
            ],
            embeds: [],
            files: [],
        });
        return;
    }

    const claimed = await onClaim(interaction.user, message);

    const reply = await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    if (!claimed) {
        await reply.edit({
            content: `Upsi, da ist was schief gelaufi oder jemand anderes war schnelli ${context.emoji.sadHamster}`,
        });
        return;
    }

    await reply.delete();

    const { loot: claimedLoot, template, rarity: rarityAttribute, messages } = claimed;

    log.info(
        `User ${interaction.user.username} claimed loot ${claimedLoot.id} (template: ${template.id})`,
    );

    const winner = await context.guild.members.fetch(claimedLoot.winnerId);

    const canBeDoubled = !template.excludeFromDoubleDrops;
    const doubleOrNothingButton = new ButtonBuilder()
        .setCustomId("double-or-nothing")
        .setLabel("Doppelt oder Nix")
        .setStyle(ButtonStyle.Primary);
    const merkurleiterButton = new ButtonBuilder()
        .setCustomId("merkurleiter")
        .setLabel("Merkurleiter")
        .setStyle(ButtonStyle.Primary);

    const content = await createDropTakenContent(
        context,
        template,
        claimedLoot,
        winner.user,
        messages,
    );

    if (canBeDoubled) {
        content.components[0].addActionRowComponents(a =>
            a.addComponents(doubleOrNothingButton, merkurleiterButton),
        );
    }

    const dropMessage: MessageEditOptions = {
        flags: MessageFlags.IsComponentsV2,
        components: content.components,
        embeds: [],
        files: content.files,
    };

    await message.edit(dropMessage);

    if (template.onDrop) {
        await template.onDrop(context, winner, channel as TextChannel, claimedLoot).catch(err => {
            log.error(
                err,
                `Error while executing special action for loot ${claimedLoot.id} (template: ${template.id})`,
            );
            sentry.captureException(err);
        });
    }

    if (!canBeDoubled) {
        return;
    }

    let gambleInteraction: MessageComponentInteraction | undefined;

    try {
        gambleInteraction = await message.awaitMessageComponent({
            filter: i =>
                (i.customId === "double-or-nothing" || i.customId === "merkurleiter") &&
                i.user.id === winner.id,
            componentType: ComponentType.Button,
            time: 5000,
        });
    } catch {
        return;
    } finally {
        // Acknowledge first: the edit below re-uploads the asset and may exceed Discord's 3s interaction deadline
        if (gambleInteraction) {
            await gambleInteraction.deferUpdate();
        }
        // Remove the last action row with the buttons. Only works because there is only one action row.
        content.components[0].spliceComponents(content.components[0].components.length - 1, 1);
        await message.edit(dropMessage);
    }

    if (gambleInteraction.customId === "merkurleiter") {
        await runMerkurleiter(
            context,
            channel as TextChannel,
            message,
            winner,
            template,
            claimedLoot,
            rarityAttribute ?? null,
        );
        return;
    }

    if (randomBoolean()) {
        const missedGift = template.displayName;
        await channel.send(
            randomEntry([
                `DOPPELT ODER NIX, ${winner}! Dein Geschenk war **${missedGift}**, aber jetzt ist es weg und du gehst stattdessen leer aus. Loser!`,
                `Pech gehabt, ${winner}! Das **${missedGift}** ist futsch. Vielleicht klappt's beim nächsten Mal und du bekommst was anderes!`,
                `Autsch, ${winner}... Das war wohl nix. Kein **${missedGift}** für dich diesmal!`,
                `Oh nein, ${winner}! Das **${missedGift}** hat sich in Luft aufgelöst. Nix für dich!`,
                `Tja, ${winner}, Risiko nicht belohnt. Das **${missedGift}** bleibt dir verwehrt!`,
                `Schade, ${winner}! Doppelt oder nix hat dir heute kein Glück gebracht – das **${missedGift}** ist weg.`,
                `Das war wohl ein Satz mit X, ${winner}. Das **${missedGift}** ist jetzt Geschichte!`,
                `Manchmal verliert man eben, ${winner}. Heute leider kein **${missedGift}** für dich!`,
                `Das Universum sagt nein, ${winner}. Das **${missedGift}** wandert ins Nirvana!`,
                `DOPPELT ODER NIX, ${winner}! Diesmal leider kein **${missedGift}**. Kopf hoch!`,
            ]),
        );

        await Promise.all([
            lootService.deleteLoot(claimedLoot.id),
            lootService.deleteLootByPredecessor(claimedLoot.id),
            message.delete(),
        ]);
        return;
    }

    if (template.onDuplicateDrop) {
        const proceedWithSecondDrop = await template.onDuplicateDrop(
            context,
            winner,
            claimedLoot,
            message,
        );
        if (!proceedWithSecondDrop) {
            return;
        }
    }

    const extraLoot = await lootService.createLoot(
        template,
        winner.user,
        message,
        "double-or-nothing",
        claimedLoot.id,
        rarityAttribute ?? null,
    );
    if (!extraLoot) {
        await channel.send(`${winner}, ups, da ist was schief gelaufi ${context.emoji.sadHamster}`);
        return;
    }

    await channel.send(
        `DOPPELT ODER NIX, ${winner}! Du bekommst dein Geschenk nochmal! 99% der Spieler hören vor dem großen Gewinn auf. Du gehörst nicht dazu und bist ein Gewinnertyp! 🎉`,
    );
}

export type GeneratedContent = {
    components: [ContainerBuilder];
    files: BaseMessageOptions["files"];
};

export async function createDropTakenContent(
    context: BotContext,
    template: Readonly<LootTemplate>,
    claimedLoot: Readonly<Loot>,
    winner: User,
    dropMessages: readonly string[],
): Promise<GeneratedContent> {
    const attachment = template.drawCustomAsset
        ? await template.drawCustomAsset(context, winner, template, claimedLoot)
        : template.asset
          ? await fs.readFile(template.asset)
          : null;

    const container = new ContainerBuilder().addTextDisplayComponents(
        t => t.setContent(`-# 🎉 ${winner} hat das Geschenk geöffnet und bekommt:`),
        t => t.setContent(`# ${template.displayName}`),
        t => t.setContent(template.dropDescription),
    );

    const lootAttributes = await lootService.getLootAttributes(claimedLoot.id);

    const rarityAttribute = lootAttributes.filter(
        a => a.attributeClassId === LootAttributeClass.RARITY,
    )[0];

    if (rarityAttribute) {
        container.addTextDisplayComponents(
            t => t.setContent("**✨ Rarität**"),
            t =>
                t.setContent(
                    `${rarityAttribute.shortDisplay} ${rarityAttribute.displayName}`.trim(),
                ),
        );
    }

    if (attachment) {
        container.addMediaGalleryComponents(media =>
            media.addItems(image => image.setURL("attachment://opened.gif")),
        );
    }

    const allMessages = dropMessages.join("\n").trim();
    if (allMessages.length > 0) {
        container.addTextDisplayComponents(t => t.setContent(`-# ${allMessages}`));
    }

    return {
        components: [container],
        files: attachment
            ? [
                  {
                      name: "opened.gif",
                      attachment,
                  },
              ]
            : [],
    };
}

export function getEffectiveWeight(
    template: LootTemplate,
    timeBasedWeightKey: keyof TimeBasedWeightConfig | undefined,
    seasonKey: keyof SeasonalWeightConfig | undefined,
): number {
    const seasonalWeight = seasonKey ? template.seasonalWeight?.[seasonKey] : undefined;
    if (seasonalWeight !== undefined) {
        return seasonalWeight;
    }

    const timeBasedWeight = timeBasedWeightKey
        ? template.timeBasedWeight?.[timeBasedWeightKey]
        : undefined;
    return timeBasedWeight ?? template.weight;
}

export function getSeasonKey(
    date: Temporal.ZonedDateTime | Temporal.PlainDate,
): keyof SeasonalWeightConfig | undefined {
    if (date.month === 12 && date.day <= 26) {
        return "christmas";
    }
    if ((date.month === 12 && date.day >= 27) || (date.month === 1 && date.day === 1)) {
        return "silvester";
    }
    return undefined;
}

function getTimeBasedKey(now: Temporal.ZonedDateTime): keyof TimeBasedWeightConfig | undefined {
    // Caution: using a ZonedDateTime and comparing the hour to the raw values breaks when daylight-saving-time happens (an hour can happen multiple times)
    // We disregard these edge-cases, but keep it in mind
    const hour = now.hour;

    // :shibakek:
    switch (true) {
        case 6 <= hour && hour <= 12:
            return "morning";
        case 18 <= hour && hour <= 24:
            return "evening";
        default:
            return undefined;
    }
}

type AdjustmentResult = {
    messages: string[];
    weights: number[];
};

const merkurleiterStepTimeoutMs = 15_000;

function nextRarityTemplate(current: LootAttributeTemplate | null): LootAttributeTemplate | null {
    const rarityLadder: LootAttributeKindId[] = [
        LootAttributeKind.RARITY_NORMAL,
        LootAttributeKind.RARITY_RARE,
        LootAttributeKind.RARITY_VERY_RARE,
    ];
    const currentId = current?.id ?? LootAttributeKind.RARITY_NORMAL;
    const index = rarityLadder.indexOf(currentId);
    if (index === -1 || index === rarityLadder.length - 1) {
        return null;
    }
    return lootAttributeTemplates.find(t => t.id === rarityLadder[index + 1]) ?? null;
}

async function runMerkurleiter(
    context: BotContext,
    channel: TextChannel,
    message: Message<true>,
    winner: GuildMember,
    template: LootTemplate,
    claimedLoot: Loot,
    rarityAttribute: LootAttributeTemplate | null,
) {
    let ladderLoot: Loot | null = null;
    let rarity = rarityAttribute;

    for (;;) {
        const nextRarity = ladderLoot === null ? null : nextRarityTemplate(rarity);
        const nextReward =
            ladderLoot === null
                ? "ein Duplikat deines Geschenks"
                : nextRarity
                  ? `${nextRarity.shortDisplay} ${nextRarity.displayName}`.trim()
                  : null;

        const content = await createDropTakenContent(
            context,
            template,
            ladderLoot ?? claimedLoot,
            winner.user,
            [],
        );

        if (nextReward === null) {
            await message.edit({
                flags: MessageFlags.IsComponentsV2,
                components: content.components,
                embeds: [],
                files: content.files,
            });
            await channel.send(
                `🎉 ${winner} hat die **Merkurleiter** ganz erklommen! Das Duplikat ist jetzt 🌟 Sehr Selten. Du gehörst nicht dazu und bist ein Gewinnertyp!`,
            );
            return;
        }

        const currentRarity =
            ladderLoot === null
                ? null
                : rarity && rarity.id !== LootAttributeKind.RARITY_NORMAL
                  ? ` (${rarity.shortDisplay} ${rarity.displayName})`
                  : "";
        const status =
            ladderLoot === null
                ? "Du stehst am Fuße der Leiter."
                : `Auf der Leiter gesichert: dein Duplikat${currentRarity}`;

        content.components[0].addTextDisplayComponents(t =>
            t.setContent(
                `🪜 **Merkurleiter**\n${status}\nNächste Sprosse: **${nextReward}** – wer ausrutscht, verliert alles!`,
            ),
        );
        content.components[0].addActionRowComponents(a =>
            a.addComponents(
                new ButtonBuilder()
                    .setCustomId("ladder-collect")
                    .setLabel("Einsammeln")
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId("ladder-climb")
                    .setLabel("Höher steigen")
                    .setStyle(ButtonStyle.Success),
            ),
        );

        await message.edit({
            flags: MessageFlags.IsComponentsV2,
            components: content.components,
            embeds: [],
            files: content.files,
        });

        let step: MessageComponentInteraction;
        try {
            step = await message.awaitMessageComponent({
                filter: i =>
                    (i.customId === "ladder-climb" || i.customId === "ladder-collect") &&
                    i.user.id === winner.id,
                componentType: ComponentType.Button,
                time: merkurleiterStepTimeoutMs,
            });
        } catch {
            content.components[0].spliceComponents(content.components[0].components.length - 1, 1);
            await message.edit({
                flags: MessageFlags.IsComponentsV2,
                components: content.components,
                embeds: [],
                files: content.files,
            });
            return;
        }
        await step.deferUpdate();

        if (step.customId === "ladder-collect") {
            content.components[0].spliceComponents(content.components[0].components.length - 1, 1);
            await message.edit({
                flags: MessageFlags.IsComponentsV2,
                components: content.components,
                embeds: [],
                files: content.files,
            });
            await channel.send(
                `${winner} steigt von der Merkurleiter und nimmt alles mit. Vernünftig!`,
            );
            return;
        }

        if (!randomBoolean()) {
            await Promise.all([
                lootService.deleteLoot(claimedLoot.id),
                lootService.deleteLootByPredecessor(claimedLoot.id),
                message.delete(),
            ]);
            await channel.send(
                `Autsch, ${winner}! Du bist von der **Merkurleiter** gerutscht – alles ist weg.`,
            );
            return;
        }

        if (ladderLoot === null) {
            ladderLoot = await lootService.createLoot(
                template,
                winner.user,
                message,
                "merkurleiter",
                claimedLoot.id,
                rarity ?? null,
            );
            if (!ladderLoot) {
                await channel.send(
                    `${winner}, ups, da ist was schief gelaufi ${context.emoji.sadHamster}`,
                );
                return;
            }
        } else {
            rarity = nextRarity;
            await lootService.updateLootRarityAttribute(ladderLoot.id, nextRarity!);
        }
    }
}

async function getDropWeightAdjustments(
    user: User,
    weights: readonly number[],
): Promise<AdjustmentResult> {
    const waste = await lootService.getUserLootCountById(user.id, LootKind.RADIOACTIVE_WASTE);
    const messages = [];

    let wasteFactor = 1;
    if (waste > 0) {
        const wasteDropPenalty = 1.05;
        wasteFactor = Math.min(2, waste ** wasteDropPenalty);
        messages.push(
            `Du hast ${waste} Tonnen radioaktiven Müll, deshalb ist die Chance auf ein Geschenk geringer.`,
        );
    }

    const pkv = await lootService.getUserLootCountById(user.id, LootKind.PKV);
    let pkvFactor = 1;
    if (pkv > 0) {
        pkvFactor = 2;
        messages.push("Da du privat versichert bist, hast du die doppelte Chance auf eine AU.");
    }

    const newWeights = [...weights];
    newWeights[LootKind.NICHTS] = Math.ceil(weights[LootKind.NICHTS] * wasteFactor) | 0;
    newWeights[LootKind.KRANKSCHREIBUNG] = (weights[LootKind.KRANKSCHREIBUNG] * pkvFactor) | 0;

    return {
        messages,
        weights: newWeights,
    };
}
