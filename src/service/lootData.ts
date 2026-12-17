import type { LootAttributeTemplate, LootTemplate } from "#/storage/loot.ts";

import * as lootDropService from "#/service/lootDrop.ts";
import * as lootService from "#/service/loot.ts";
import * as emoteService from "#/service/emote.ts";
import * as bahnCardService from "#/service/bahncard.ts";
import { GuildMember, type Guild } from "discord.js";
import type { Loot, LootAttribute } from "#/storage/db/model.ts";
import { randomEntry } from "./random.ts";
import log from "#log";

const ACHTUNG_NICHT_DROPBAR_WEIGHT_KG = 0;

export const LootKind = Object.freeze({
    NICHTS: 0,
    KADSE: 1,
    MESSERBLOCK: 2,
    KUEHLSCHRANK: 3,
    DOENER: 4,
    KINN: 5,
    KRANKSCHREIBUNG: 6,
    WUERFELWURF: 7,
    GESCHENK: 8,
    AYRAN: 9,
    PKV: 10,
    TRICHTER: 11,
    GRAFIKKARTE: 12,
    HAENDEDRUCK: 13,
    ERLEUCHTUNG: 14,
    BAN: 15,
    OETTINGER: 16,
    ACHIEVEMENT: 17,
    GME_AKTIE: 18,
    FERRIS: 19,
    HOMEPOD: 20,
    RADIOACTIVE_WASTE: 21,
    SAHNE: 22,
    AEHRE: 23,
    CROWDSTRIKE: 24,
    POWERADE_BLAU: 25,
    GAULOISES_BLAU: 26,
    MAXWELL: 27,
    SCHICHTBEGINN_ASSE_2: 28,
    DRECK: 29,
    EI: 30,
    BRAVO: 31,
    VERSCHIMMELTER_DOENER: 32,
    THUNFISCHSHAKE: 33,
    KAFFEEMUEHLE: 34,
    AWS_RECHNUNG: 35,
    BIBER: 36,
    BLEI: 37,
    USV: 38,
    BAHNCARD_25: 39,
    BAHNCARD_50: 40,
    BAHNCARD_100: 41,
    LABUBU: 42,
    BABYBEL_ORIGINAL: 43,
    BABYBEL_LIGHT: 44,
    BABYBEL_CHEDDAR: 45,
    BABYBEL_EMMENTALER: 46,
    BABYBEL_PROTEIN: 47,
    BABYBEL_GOUDA: 48,
    BABYBEL_VEGAN: 49,
    BABYBEL_EXODIA: 50,
    GIROKONTO: 51,
    STROMTARIF: 52,
    MAGERQUARK: 53,
    NAS: 54,
    USB_KABEL: 55,
    GESCHENKPAPIER: 56,
    DUERUEM: 57,
    TAXI_TELLER: 58,
    MANDARINE: 59,
    SCHOKO_WEIHNACHTSMANN: 60,
    WEIHNACHTSPLAETZCHEN: 61,
    LEBKUCHENMANN: 62,
    GLUEHWEIN: 63,
    CHRISTSTOLLEN: 64,
    RACLETTEGRILL: 65,
    BLEIGIESSEN: 66,
    POLENBOELLER: 67,
    SEKT: 68,
    RAKETEN: 69,
} as const);
export type LootKindId = (typeof LootKind)[keyof typeof LootKind];

export const LootAttributeClass = Object.freeze({
    OTHER: 0,
    RARITY: 1,
    NUTRI_SCORE: 2,
} as const);
export type LootAttributeClassId = (typeof LootAttributeClass)[keyof typeof LootAttributeClass];

export const LootAttributeKind = Object.freeze({
    RARITY_NORMAL: 0,
    RARITY_RARE: 1,
    RARITY_VERY_RARE: 2,
    RADIOACTIVE: 3,
    SWEET: 4,
    NUTRI_SCORE_A: 5,
    NUTRI_SCORE_B: 6,
    NUTRI_SCORE_C: 7,
    NUTRI_SCORE_D: 8,
    NUTRI_SCORE_E: 9,
} as const);
export type LootAttributeKindId = (typeof LootAttributeKind)[keyof typeof LootAttributeKind];

export const lootTemplateMap: Record<LootKindId, LootTemplate> = {
    [LootKind.NICHTS]: {
        id: LootKind.NICHTS,
        weight: 24,
        displayName: "Nichts",
        titleText: "✨Nichts✨",
        dropDescription: "¯\\_(ツ)_/¯",
        asset: null,
        // biome-ignore lint/style/noNonNullAssertion: Won't be shown anywhere else
        emote: null!,
        excludeFromInventory: true,
        excludeFromDoubleDrops: true,
    },
    [LootKind.KADSE]: {
        id: LootKind.KADSE,
        weight: 4,
        displayName: "Niedliche Kadse",
        titleText: "Eine niedliche Kadse",
        dropDescription: "Awww",
        emote: "🐈",
        asset: "assets/loot/01-kadse.jpg",
        initialAttributes: [LootAttributeKind.SWEET],
        attributeAsset: {
            [LootAttributeKind.RADIOACTIVE]: "assets/loot/attributes/01-kadse-verstrahlt.jpg",
        },
        wrapable: true,
    },
    [LootKind.MESSERBLOCK]: {
        id: LootKind.MESSERBLOCK,
        weight: 1,
        displayName: "Messerblock",
        titleText: "Einen Messerblock",
        dropDescription: "🔪",
        emote: "🔪",
        asset: "assets/loot/02-messerblock.jpg",
        wrapable: true,
    },
    [LootKind.KUEHLSCHRANK]: {
        id: LootKind.KUEHLSCHRANK,
        weight: 1,
        displayName: "Sehr teurer Kühlschrank",
        titleText: "Ein sehr teurer Kühlschrank",
        dropDescription:
            "Dafür haben wir keine Kosten und Mühen gescheut und extra einen Kredit aufgenommen.",
        emote: "🧊",
        asset: "assets/loot/03-kuehlschrank.jpg",
        effects: ["Lässt Essen nicht schimmeln"],
        wrapable: true,
    },
    [LootKind.DOENER]: {
        id: LootKind.DOENER,
        weight: 5,
        timeBasedWeight: {
            evening: 10,
        },
        displayName: "Döner",
        titleText: "Einen Döner",
        dropDescription: "Bewahre ihn gut als Geldanlage auf!",
        emote: "🥙",
        asset: "assets/loot/04-doener.jpg",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_C],
        wrapable: true,
    },
    [LootKind.KINN]: {
        id: LootKind.KINN,
        weight: 0.5,
        displayName: "Kinn",
        titleText: "Ein Kinn",
        dropDescription: "Pass gut drauf auf, sonst flieht es!",
        emote: "👶",
        asset: "assets/loot/05-kinn.jpg",
        wrapable: true,
    },
    [LootKind.KRANKSCHREIBUNG]: {
        id: LootKind.KRANKSCHREIBUNG,
        weight: 0.5,
        timeBasedWeight: {
            morning: 1,
        },
        displayName: "Arbeitsunfähigkeitsbescheinigung",
        titleText: "Einen gelben Urlaubsschein",
        dropDescription: "Benutze ihn weise!",
        infoDescription:
            "Mit der Krankschreibung kannst du deine Wärterschicht abbrechen und dich ausruhen.",
        emote: "🩺",
        asset: "assets/loot/06-krankschreibung.jpg",
        onUse: async (interaction, context, _loot) => {
            const lootRoles = await import("./lootRoles.ts");
            const member = interaction.member;
            if (!member || !(member instanceof GuildMember)) {
                return false;
            }
            const isOnDuty = await lootRoles.isInAsseGuardShift(context, member);

            if (!isOnDuty) {
                await interaction.reply(
                    "Du bist gar nicht im Dienst, aber hast dir deinen Urlaub trotzdem wohl verdient.",
                );
                return false;
            }

            await lootRoles.endAsseGuardShift(context, member);
            await interaction.reply(
                "Du hast kränkelnd beim Werksleiter angerufen und dich krankgemeldet. Genieße deinen Tag zu Hause!",
            );

            return false;
        },
        wrapable: true,
    },
    [LootKind.WUERFELWURF]: {
        id: LootKind.WUERFELWURF,
        weight: 4,
        displayName: "Würfelwurf",
        titleText: "Einen Wurf mit einem Würfel",
        dropDescription: "🎲",
        emote: "🎲",
        asset: "assets/loot/07-wuerfelwurf.png",
        excludeFromInventory: true,
        excludeFromDoubleDrops: true,
        onDrop: async (_content, winner, channel, _loot) => {
            const rollService = await import("./roll.ts");
            await rollService.rollInChannel(winner.user, channel, 1, 6);
        },
    },
    [LootKind.GESCHENK]: {
        id: LootKind.GESCHENK,
        weight: 2,
        seasonalWeight: {
            christmas: 15,
        },
        displayName: "Geschenk",
        titleText: "Ein Geschenk",
        dropDescription: "Du kannst jemand anderem eine Freude machen :feelsamazingman:",
        emote: "🎁",
        asset: null,
        onUse: async (interaction, context, loot) => {
            await lootDropService.postLootDrop(
                context,
                interaction.channel,
                interaction.user,
                lootDropService.randomizedLootClaim(loot.id),
            );
            return false;
        },
    },
    [LootKind.AYRAN]: {
        id: LootKind.AYRAN,
        weight: 1,
        timeBasedWeight: {
            evening: 2,
        },
        displayName: "Ayran",
        titleText: "Einen Ayran",
        dropDescription: "Der gute von Müller",
        emote: "🥛",
        asset: "assets/loot/09-ayran.png",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_D], // Ref: https://de.openfoodfacts.org/produkt/4388860730685/ayran-ja
        wrapable: true,
    },
    [LootKind.PKV]: {
        id: LootKind.PKV,
        weight: 1,
        displayName: "Private Krankenversicherung",
        titleText: "Eine private Krankenversicherung",
        dropDescription: "Fehlt dir nur noch das Geld zum Vorstrecken",
        emote: "💉",
        asset: "assets/loot/10-pkv.jpg",
        effects: ["` +100% ` Chance auf AU 🟢"],
        wrapable: true,
    },
    [LootKind.TRICHTER]: {
        id: LootKind.TRICHTER,
        weight: 1,
        timeBasedWeight: {
            evening: 2,
        },
        displayName: "Trichter",
        titleText: "Einen Trichter",
        dropDescription: "Für die ganz großen Schlücke",
        emote: ":trichter:",
        asset: "assets/loot/11-trichter.png",
        wrapable: true,
    },
    [LootKind.GRAFIKKARTE]: {
        id: LootKind.GRAFIKKARTE,
        weight: 1,
        displayName: "Grafikkarte aus der Zukunft",
        titleText: "Eine Grafikkarte aus der Zukunft",
        dropDescription: "Leider ohne Treiber, die gibt es erst in 3 Monaten",
        emote: "🖥️",
        asset: "assets/loot/12-grafikkarte.png",
        wrapable: true,
    },
    [LootKind.HAENDEDRUCK]: {
        id: LootKind.HAENDEDRUCK,
        weight: 1,
        displayName: "Feuchter Händedruck",
        titleText: "Einen feuchten Händedruck",
        dropDescription: "Glückwunsch!",
        emote: "🤝",
        asset: "assets/loot/13-haendedruck.jpg",
        excludeFromInventory: true,
    },
    [LootKind.ERLEUCHTUNG]: {
        id: LootKind.ERLEUCHTUNG,
        weight: 1,
        displayName: "Erleuchtung",
        titleText: "Eine Erleuchtung",
        dropDescription: "💡",
        emote: "💡",
        asset: null,
        excludeFromInventory: true,
        onDrop: async (_context, winner, channel, _loot) => {
            const erleuchtungService = await import("./erleuchtung.ts");
            const { setTimeout } = await import("node:timers/promises");

            await setTimeout(3000);

            const embed = await erleuchtungService.getInspirationsEmbed(winner);
            await channel.send({
                embeds: [embed],
            });
        },
    },
    [LootKind.BAN]: {
        id: LootKind.BAN,
        weight: 1,
        displayName: "Willkürban",
        titleText: "Einen Ban aus reiner Willkür",
        dropDescription: "Tschüsseldorf!",
        emote: "🔨",
        asset: "assets/loot/15-ban.jpg",
        excludeFromInventory: true,
        excludeFromDoubleDrops: true,
        onDrop: async (context, winner, _channel, _loot) => {
            const banService = await import("./ban.ts");
            await banService.banUser(
                context,
                winner,
                context.client.user,
                "Willkürban aus der Lotterie",
                false,
                0.08,
            );
        },
    },
    [LootKind.OETTINGER]: {
        id: LootKind.OETTINGER,
        weight: 1,
        timeBasedWeight: {
            morning: 2,
        },
        displayName: "Oettinger",
        titleText: "Ein warmes Oettinger",
        dropDescription: "Ja dann Prost ne!",
        emote: "🍺",
        asset: "assets/loot/16-oettinger.png",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_B], // Ref: https://archive.is/aonnZ
        wrapable: true,
    },
    [LootKind.ACHIEVEMENT]: {
        id: LootKind.ACHIEVEMENT,
        weight: 1,
        displayName: "Achievement",
        titleText: "Ein Achievement",
        dropDescription: "Das erreichen echt nicht viele",
        emote: "🏆",
        asset: "assets/loot/17-achievement.png",
        wrapable: true,
    },
    [LootKind.GME_AKTIE]: {
        id: LootKind.GME_AKTIE,
        weight: 5,
        displayName: "Wertlose GME-Aktie",
        titleText: "Eine wertlose GME-Aktie",
        dropDescription: "Der squeeze kommt bald!",
        emote: "📉",
        asset: "assets/loot/18-gme.jpg",
        wrapable: true,
    },
    [LootKind.FERRIS]: {
        id: LootKind.FERRIS,
        weight: 3,
        displayName: "Ferris",
        titleText: "Einen Ferris - Die Krabbe",
        dropDescription: "Damit kann man ja endlich den Bot in Rust neuschreiben",
        emote: "🦀",
        asset: "assets/loot/19-ferris.png",
        wrapable: true,
    },
    [LootKind.HOMEPOD]: {
        id: LootKind.HOMEPOD,
        weight: 3,
        displayName: "HomePod",
        titleText: "Einen Apple:registered: HomePod:copyright:",
        dropDescription: 'Damit dein "Smart Home" nicht mehr ganz so smart ist',
        emote: "🍎",
        asset: "assets/loot/20-homepod.jpg",
        wrapable: true,
    },
    [LootKind.RADIOACTIVE_WASTE]: {
        id: LootKind.RADIOACTIVE_WASTE,
        weight: 25,
        displayName: "Radioaktiver Müll",
        titleText: "Radioaktiver Müll",
        dropDescription:
            "Sollte dir ja nichts mehr anhaben, du bist ja durch den Server schon genug verstrahlt 🤷‍♂️",
        emote: "☢️",
        asset: "assets/loot/21-radioaktiver-muell.jpg",
        effects: ["` +5% ` Chance auf leeres Geschenk 🔴"],
    },
    [LootKind.SAHNE]: {
        id: LootKind.SAHNE,
        weight: 1,
        timeBasedWeight: {
            evening: 2,
        },
        displayName: "Sprühsahne",
        titleText: "Sprühsahne",
        dropDescription: "Fürs Frühstück oder so",
        emote: ":sahne:",
        asset: "assets/loot/22-sahne.png",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_D, LootAttributeKind.SWEET], // Ref: https://de.openfoodfacts.org/produkt/4311501745663/spr%C3%BChsahne-gut-g%C3%BCnstig
        wrapable: true,
    },
    [LootKind.AEHRE]: {
        id: LootKind.AEHRE,
        weight: 1,
        displayName: "Ehre",
        titleText: "Ehre aus Mitleid",
        dropDescription:
            "Irgendjemand muss ja den Server am laufen halten, kriegst dafür wertlose Internetpunkte",
        emote: ":aehre:",
        asset: "assets/loot/23-ehre.jpg",
        excludeFromInventory: true,
        onDrop: async (_context, winner, _channel, _loot) => {
            const ehre = await import("#/storage/ehre.ts");
            await ehre.addPoints(winner.id, 1);
        },
    },
    [LootKind.CROWDSTRIKE]: {
        id: LootKind.CROWDSTRIKE,
        weight: 1,
        displayName: "Crowdstrike Falcon",
        titleText: "Crowdstrike Falcon Installation",
        dropDescription: "Bitti nicht rebooti und Bitlocki nutzi",
        emote: "🦅",
        asset: "assets/loot/24-crowdstrike.jpg",
        wrapable: true,
    },
    [LootKind.POWERADE_BLAU]: {
        id: LootKind.POWERADE_BLAU,
        weight: 1,
        displayName: "Blaue Powerade",
        titleText: "Blaue Powerade",
        dropDescription: "Erfrischend erquickend. Besonders mit Vodka. Oder Korn.",
        asset: "assets/loot/25-powerade-blau.jpg",
        emote: ":powerade:",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_D], // Ref: https://de.openfoodfacts.org/produkt/90357350/powerrade-mountain-blast-blue-coca-cola
        wrapable: true,
    },
    [LootKind.GAULOISES_BLAU]: {
        id: LootKind.GAULOISES_BLAU,
        weight: 1,
        timeBasedWeight: {
            evening: 2,
        },
        displayName: "Gauloises Blau",
        titleText: "Eine Schachtel Gauloises Blau",
        dropDescription:
            "Rauchig, kräftig, französisch. Wie du in deinen Träumen.\n\nVerursacht Herzanfälle, genau wie dieser Server",
        emote: "🚬",
        asset: "assets/loot/26-gauloises-blau.png",
        wrapable: true,
    },
    [LootKind.MAXWELL]: {
        id: LootKind.MAXWELL,
        weight: 1,
        displayName: "Maxwell",
        titleText: "Einen Maxwell",
        dropDescription: "Der ist doch tot, oder?",
        emote: "😸",
        asset: "assets/loot/27-maxwell.gif",
        wrapable: true,
    },
    [LootKind.SCHICHTBEGINN_ASSE_2]: {
        id: LootKind.SCHICHTBEGINN_ASSE_2,
        weight: 4,
        displayName: "Wärter Asse II",
        titleText: "Den Schichtbeginn in der Asse II",
        dropDescription: "Deine Wärterschicht bei der Asse II beginnt!",
        emote: "🔒",
        asset: "assets/loot/28-asse-2.jpg",
        excludeFromInventory: true,
        excludeFromDoubleDrops: true,
        onDrop: async (context, winner, channel, _loot) => {
            const lootRoles = await import("./lootRoles.ts");
            await lootRoles.startAsseGuardShift(context, winner, channel);
        },
    },
    [LootKind.DRECK]: {
        id: LootKind.DRECK,
        weight: 2,
        displayName: "Ein Glas Dreck",
        titleText: "Ein Glas Dreck",
        dropDescription: "Ich hab ein Glas voll Dreck",
        emote: "🫙",
        asset: "assets/loot/29-dreck.jpg",
        wrapable: true,
    },
    [LootKind.EI]: {
        id: LootKind.EI,
        weight: 3,
        displayName: "Ei",
        titleText: "Ein Ei",
        dropDescription:
            "Jetzt wär geklärt, was zu erst da war, Ei oder ... (Ja was schlüpft daraus eigentlich?)",
        emote: "🥚",
        asset: "assets/loot/30-ei.png",
        wrapable: true,
    },
    [LootKind.BRAVO]: {
        id: LootKind.BRAVO,
        weight: 2,
        displayName: "Bravo",
        titleText: "Eine Bravo vom Dachboden",
        dropDescription: "Die Seiten kleben noch ein bisschen",
        emote: "🗞️",
        asset: "assets/loot/31-bravo.jpg",
        wrapable: true,
    },
    [LootKind.VERSCHIMMELTER_DOENER]: {
        id: LootKind.VERSCHIMMELTER_DOENER,
        weight: ACHTUNG_NICHT_DROPBAR_WEIGHT_KG,
        displayName: "Verschimmelter Döner",
        titleText: "Einen verschimmelten Döner",
        dropDescription: "Du hättest ihn früher essen sollen",
        emote: "🥙",
        asset: null,
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_E],
        wrapable: true,
    },
    [LootKind.THUNFISCHSHAKE]: {
        id: LootKind.THUNFISCHSHAKE,
        weight: 2,
        displayName: "Thunfischshake",
        titleText: "Ein Thunfischshake, serviert von Markus Rühl persönlich",
        dropDescription: "Nach Rezept zubereitet, bestehend aus Thunfisch und Reiswaffeln",
        emote: "🍼",
        asset: "assets/loot/33-thunfischshake.jpg",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_A],
        wrapable: true,
    },
    [LootKind.KAFFEEMUEHLE]: {
        id: LootKind.KAFFEEMUEHLE,
        weight: 1,
        timeBasedWeight: {
            morning: 2,
        },
        displayName: "Kaffeemühle",
        titleText: "Eine Kaffeemühle für 400€",
        dropDescription: "Kann Kaffee mühlen. Und das gut. Mit Gold.",
        emote: "☕",
        asset: "assets/loot/34-kaffeemuehle.png",
        wrapable: true,
    },
    [LootKind.AWS_RECHNUNG]: {
        id: LootKind.AWS_RECHNUNG,
        weight: 1,
        displayName: "AWS-Rechnung",
        titleText: "Ne dicke AWS-Rechnung",
        dropDescription: "Hast du schon versucht, in die Cloud zu gehen?",
        emote: "📦",
        asset: "assets/loot/35-aws-rechnung.png",
        wrapable: true,
    },
    [LootKind.BIBER]: {
        id: LootKind.BIBER,
        weight: 2,
        displayName: "Süßer Biber",
        titleText: "Bóbr",
        dropDescription: "Bóbr kurwa! Ja pierdolę! Jakie bydlę!",
        emote: "🦫",
        asset: "assets/loot/36-biber.jpg",
        initialAttributes: [LootAttributeKind.SWEET],
        wrapable: true,
    },
    [LootKind.BLEI]: {
        id: LootKind.BLEI,
        weight: ACHTUNG_NICHT_DROPBAR_WEIGHT_KG,
        displayName: "Blei",
        titleText: "Einen Block Blei",
        dropDescription: "Ganz schön schwer.",
        emote: "🪨",
        asset: "assets/loot/37-blei.png",
        initialAttributes: [],
        wrapable: true,
    },
    [LootKind.USV]: {
        id: LootKind.USV,
        weight: 2,
        displayName: "USV",
        titleText: "Eine kaputte USV",
        dropDescription: "Damit dir nie wieder der Strom ausgeht.",
        emote: "🔋",
        asset: "assets/loot/38-usv.png",
        initialAttributes: [],
        wrapable: true,
    },
    [LootKind.BAHNCARD_25]: {
        id: LootKind.BAHNCARD_25,
        weight: 6,
        displayName: "BahnCard 25",
        titleText: "Eine BahnCard 25",
        dropDescription: "Fahr damit überall hin, sogar in die Arbeit!",
        emote: "🚆",
        asset: "assets/loot/39-bahncard-25.png",
        initialAttributes: [],
        wrapable: true,
        drawCustomAsset: (context, owner, template, loot) =>
            bahnCardService.drawBahncardImage(
                context,
                owner,
                template,
                loot,
                false,
                // oxlint-disable-next-line typescript/no-misused-spread
                [...owner.id].map(n => (Number(n) * 7) % 10).join(""),
            ),
        onDuplicateDrop: async (context, winner, loot, dropMessage) => {
            // biome-ignore lint/style/noNonNullAssertion: :shrug:
            const newBc = resolveLootTemplate(LootKind.BAHNCARD_50)!;

            const newLoot = await lootService.replaceLoot(
                loot.id,
                {
                    displayName: newBc.displayName,
                    lootKindId: newBc.id,
                    winnerId: loot.winnerId,
                    claimedAt: loot.claimedAt,
                    guildId: loot.guildId,
                    channelId: loot.channelId,
                    messageId: loot.messageId,
                    origin: "double-or-nothing",
                },
                true,
            );

            const newContent = await lootDropService.createDropTakenContent(
                context,
                lootTemplateMap[LootKind.BAHNCARD_50],
                newLoot,
                winner.user,
                [
                    `DOPPELT ODER NIX, ${winner}! Du hast aus deiner BahnCard 25 eine BahnCard 50 gemacht! 🎉`,
                ],
            );

            await dropMessage.edit(newContent);
            return false;
        },
    },
    [LootKind.BAHNCARD_50]: {
        id: LootKind.BAHNCARD_50,
        weight: 3,
        displayName: "BahnCard 50",
        titleText: "Eine BahnCard 50",
        dropDescription: "Fahr damit überall hin, sogar in die Arbeit!",
        emote: "🚆",
        asset: "assets/loot/40-bahncard-50.png",
        initialAttributes: [],
        wrapable: true,
        drawCustomAsset: (context, owner, template, loot) =>
            bahnCardService.drawBahncardImage(
                context,
                owner,
                template,
                loot,
                false,
                // oxlint-disable-next-line typescript/no-misused-spread
                [...owner.id].map(n => (Number(n) * 13) % 10).join(""),
            ),
        onDuplicateDrop: async (context, winner, loot, dropMessage) => {
            // biome-ignore lint/style/noNonNullAssertion: :shrug:
            const newBc = resolveLootTemplate(LootKind.BAHNCARD_100)!;

            const newLoot = await lootService.replaceLoot(
                loot.id,
                {
                    displayName: newBc.displayName,
                    lootKindId: newBc.id,
                    winnerId: loot.winnerId,
                    claimedAt: loot.claimedAt,
                    guildId: loot.guildId,
                    channelId: loot.channelId,
                    messageId: loot.messageId,
                    origin: "double-or-nothing",
                },
                true,
            );

            const newContent = await lootDropService.createDropTakenContent(
                context,
                lootTemplateMap[LootKind.BAHNCARD_100],
                newLoot,
                winner.user,
                [
                    `DOPPELT ODER NIX, ${winner}! Du hast aus deiner BahnCard 50 eine BahnCard 100 gemacht! 🎉`,
                ],
            );

            await dropMessage.edit(newContent);
            return false;
        },
    },
    [LootKind.BAHNCARD_100]: {
        // Not droppable, only via duplicate BahnCard 50
        id: LootKind.BAHNCARD_100,
        weight: ACHTUNG_NICHT_DROPBAR_WEIGHT_KG,
        displayName: "BahnCard 100",
        titleText: "Eine BahnCard 100",
        dropDescription: "Fahr damit überall hin, sogar in die Arbeit!",
        emote: "🚆",
        asset: "assets/loot/41-bahncard-100.png",
        initialAttributes: [],
        wrapable: true,
        drawCustomAsset: (context, owner, template, loot) =>
            bahnCardService.drawBahncardImage(context, owner, template, loot, true, owner.id),
    },
    [LootKind.LABUBU]: {
        id: LootKind.LABUBU,
        weight: 1,
        displayName: "Labubu",
        titleText: "Einen Labubu",
        dropDescription: "Das Labubu, dein ~~Freund und Helfer in der Not~~ Plastikmüll",
        emote: "🦦",
        asset: "assets/loot/42-labubu.jpg",
        wrapable: true,
    },
    [LootKind.BABYBEL_ORIGINAL]: {
        id: LootKind.BABYBEL_ORIGINAL,
        weight: 3,
        displayName: "Mini Babybel® Original",
        titleText: "Ein Babybel® Original",
        dropDescription:
            "Schon seit 1977 erobert unser roter Superstar die Herzen aller Snack-Liebhaber. Er ist nicht nur praktisch, lecker und immer für eine gute Portion Spaß zu haben, sondern auch ohne Gentechnik und ohne Zusatz von Konservierungsstoffen. Dank der natürlichen Reifung in seiner Wachshülle ist er außerdem laktosefrei sowie reich an Protein und Kalzium.",
        emote: "🧀",
        asset: "assets/loot/43-bb-original.png",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_C],
        wrapable: true,
    },
    [LootKind.BABYBEL_LIGHT]: {
        id: LootKind.BABYBEL_LIGHT,
        weight: 2,
        displayName: "Mini Babybel® Light",
        titleText: "Ein Babybel® Light",
        dropDescription: "Der kleine Käse mit der roten Wachsverpackung, mit weniger Fett!",
        emote: "🧀",
        asset: "assets/loot/44-bb-light.png",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_C],
        wrapable: true,
    },
    [LootKind.BABYBEL_CHEDDAR]: {
        id: LootKind.BABYBEL_CHEDDAR,
        weight: 1,
        displayName: "Mini Babybel® Cheddar-Geschmack",
        titleText: "Ein Babybel® Cheddar-Geschmack",
        dropDescription:
            "Mini Babybel® mit Cheddar-Geschmack erfreut Groß und Klein und bringt Abwechslung in die Lunch-Box.\n\nFür Vegetarier geeignet.",
        emote: "🧀",
        asset: "assets/loot/45-bb-cheddar.png",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_D],
        wrapable: true,
    },
    [LootKind.BABYBEL_EMMENTALER]: {
        id: LootKind.BABYBEL_EMMENTALER,
        weight: 1,
        displayName: "Mini Babybel® Emmentaler-Geschmack",
        titleText: "Ein Babybel® Emmentaler-Geschmack",
        dropDescription:
            "Mini Babybel® mit feinem Emmentaler-Geschmack sorgt für herzhafte Snack-Momente und bereitet viel Vergnügen bei Groß und Klein.",
        emote: "🧀",
        asset: "assets/loot/46-bb-emmentaler.png",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_D],
        wrapable: true,
    },
    [LootKind.BABYBEL_PROTEIN]: {
        id: LootKind.BABYBEL_PROTEIN,
        weight: 1,
        displayName: "Mini Babybel® High Protein",
        titleText: "Ein Babybel® High Protein",
        dropDescription:
            "Lecker Käse in rotem Wachs. Genau der gleiche wie der blaue, aber für echte Männer.",
        emote: "🧀",
        asset: "assets/loot/47-bb-protein.png",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_C],
        wrapable: true,
    },
    [LootKind.BABYBEL_GOUDA]: {
        id: LootKind.BABYBEL_GOUDA,
        weight: 1,
        displayName: "Mini Babybel® Unser Würziger",
        titleText: "Ein Babybel® Unser Würziger",
        dropDescription:
            "Babybel® Unser Würziger ist eine Varietät des klassischen Babybel® Original. Er vereint alle Vorteile eines leckeren Käse-Snacks mit einem würzig-nussigen Geschmack (wir wollten es nicht einfach nur Gouda nennen) und sorgt auf diese Weise für ein etwas intensiveres Babybel®-Erlebnis.\n\nDurch seinen intensiv-herzhaften Geschmack eignet sich der würzig-leckere Snack sehr gut für den kleinen Hunger zwischendurch und bietet damit auch Käseliebhabern mit einem intensiveren Käsegeschmack eine optimale Ergänzung zur klassischen Variante.",
        emote: "🧀",
        asset: "assets/loot/48-bb-gouda.png",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_D],
        wrapable: true,
    },
    [LootKind.BABYBEL_VEGAN]: {
        id: LootKind.BABYBEL_VEGAN,
        weight: 1,
        displayName: "Mini Babybel® Vegan",
        titleText: "Ein Babybel® Vegan",
        dropDescription:
            "Den beliebten Babybel® gibt es jetzt auch als vegane Käsealternative, ganz ohne Milch und schnell erkennbar dank seiner grünen Wachshülle. Mit seinem milden Geschmack und der cremigen Textur ist der vegane Babybel® eine leckere und praktische Alternative als Snack für zuhause oder unterwegs.\n\nDer vegane Babybel® ist erhältlich im praktischen, recyclebaren Papierbeutel und ist eigentlich nur ein Block Kokosfett mit Salz.",
        emote: "🧀",
        asset: "assets/loot/49-bb-vegan.png",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_E],
        wrapable: true,
    },
    [LootKind.BABYBEL_EXODIA]: {
        id: LootKind.BABYBEL_EXODIA,
        weight: ACHTUNG_NICHT_DROPBAR_WEIGHT_KG,
        displayName: "Mini Babybel® Exodia",
        titleText: "Mini Babybel® Exodia",
        dropDescription: "Du hast das Spiel gewonnen.",
        emote: "🧀",
        asset: "assets/loot/50-bb-exodia.png",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_E],
        wrapable: true,
    },
    [LootKind.GIROKONTO]: {
        id: LootKind.GIROKONTO,
        weight: 1,
        displayName: "Girokonto mit Metallkarte",
        titleText: "Ein Girokonto mit Metallkarte",
        dropDescription: "Werbe andere User und erhalte eine Prämie von 75€!",
        emote: "💳",
        asset: "assets/loot/51-girokonto.jpg",
        wrapable: true,
    },
    [LootKind.STROMTARIF]: {
        id: LootKind.STROMTARIF,
        weight: 1,
        displayName: "Dynamischer Stromtarif",
        titleText: "Ein dynamischer Stromtarif",
        dropDescription: "So bezahlst du immer den günstigsten Strompreis.",
        emote: "🔌",
        asset: "assets/loot/52-stromtarif.jpg",
        wrapable: true,
    },
    [LootKind.MAGERQUARK]: {
        id: LootKind.MAGERQUARK,
        weight: 2,
        displayName: "Magerquark",
        titleText: "Einen Becher Magerquark",
        dropDescription: "Viel Protein, wenig Fett.",
        emote: "🍶",
        asset: "assets/loot/53-magerquark.png",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_A],
        wrapable: true,
    },
    [LootKind.NAS]: {
        id: LootKind.NAS,
        weight: 2,
        displayName: "Funktionierendes Unraid-NAS",
        titleText: "Ein funktionierendes Unraid-NAS",
        dropDescription: "Viel Speicherplatz, wenig Stromverbrauch, manchmal funktionstüchtig.",
        emote: "🗄️",
        asset: "assets/loot/54-nas.png",
        wrapable: true,
    },
    [LootKind.USB_KABEL]: {
        id: LootKind.USB_KABEL,
        weight: 2,
        displayName: "USB-Kabel",
        titleText: "Ein USB-Kabel von LTT",
        dropDescription: "Jetzt auch in deinem Land verfügbar!",
        emote: "🛜",
        asset: "assets/loot/55-usb-kabel.png",
        wrapable: true,
    },
    [LootKind.GESCHENKPAPIER]: {
        id: LootKind.GESCHENKPAPIER,
        weight: 12,
        seasonalWeight: {
            christmas: 25,
        },
        displayName: "Geschenkpapier",
        titleText: "Das sieht ja super cringe aus, wer würde sich denn darüber freuen wollen?",
        dropDescription:
            "Mit diesem Geschenkpapier sollte man Geschenke einpacken können, aber irgendwie sieht es auch nicht so aus, als wäre das jemals jemandem gelungen.",
        emote: "🎁",
        asset: "assets/loot/56-geschenkpapier.png",
        onUse: async (interaction, context, _wrappingPaper) => {
            const inventory = await lootService.getInventoryContents(interaction.user);
            const wrapables = inventory.filter(
                l => resolveLootTemplate(l.lootKindId)?.wrapable ?? false,
            );

            if (wrapables.length === 0) {
                await interaction.reply({
                    content: "Du hast nichts, was du einpacken könntest! 😢",
                });
                return true;
            }

            const randomItem = randomEntry(wrapables);
            const rarity =
                randomItem.attributes.find(a => a.attributeClassId === LootAttributeClass.RARITY) ??
                undefined;
            const rarityAttributeTemplate = rarity
                ? resolveLootAttributeTemplate(rarity.attributeKindId)
                : undefined;
            const lootTemplate = resolveLootTemplate(randomItem.lootKindId);
            if (!lootTemplate) {
                log.error(
                    "Failed to resolve loot template for wrapped item: " + randomItem.lootKindId,
                );
                await interaction.reply({
                    content: "Ein Fehler ist aufgetreten, versuch es später nochmal! 😢",
                });
                return true;
            }

            const transferWrappedItemLoot: lootDropService.LootClaimCallback = async winner => {
                const claimedLoot = await lootService.transferLootToUser(
                    randomItem.id,
                    winner,
                    true,
                );
                return {
                    loot: claimedLoot,
                    template: lootTemplate,
                    rarity: rarityAttributeTemplate,
                    messages: [],
                };
            };
            const claimed = await lootDropService.postLootDrop(
                context,
                interaction.channel,
                interaction.user,
                transferWrappedItemLoot,
            );
            if (!claimed) {
                await lootService.deleteLoot(randomItem.id);
            }
            return false;
        },
    },
    [LootKind.DUERUEM]: {
        id: LootKind.DUERUEM,
        weight: 5,
        timeBasedWeight: {
            evening: 10,
        },
        displayName: "Dürüm",
        titleText: "Einen Dürüm",
        dropDescription: "Bewahre ihn gut auf, er ist sehr lecker.",
        emote: "🌯",
        asset: "assets/loot/57-dueruem.jpg",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_C],
        wrapable: true,
    },
    [LootKind.TAXI_TELLER]: {
        id: LootKind.TAXI_TELLER,
        weight: 5,
        timeBasedWeight: {
            evening: 10,
        },
        displayName: "Taxiteller",
        titleText: "Einen Taxiteller",
        dropDescription:
            "Dat is ja mal richtig lecker, dat is ja mal richtig fettig, dat is ja mal richtig geil oderwatt.",
        emote: "🍽️",
        asset: "assets/loot/58-taxi_teller.jpg",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_E],
        wrapable: true,
    },
    [LootKind.MANDARINE]: {
        // Only droppable during christmas season
        id: LootKind.MANDARINE,
        weight: ACHTUNG_NICHT_DROPBAR_WEIGHT_KG,
        seasonalWeight: {
            christmas: 30,
        },
        displayName: "Mandarine",
        titleText: "Eine Mandarine",
        dropDescription:
            "Lag ganz unten im Nikolausstiefel. Die weiße Haut ziehst du natürlich komplett ab.",
        emote: "🍊",
        asset: "assets/loot/59-mandarine.jpg",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_A, LootAttributeKind.SWEET],
        wrapable: true,
    },
    [LootKind.SCHOKO_WEIHNACHTSMANN]: {
        // Only droppable during christmas season
        id: LootKind.SCHOKO_WEIHNACHTSMANN,
        weight: ACHTUNG_NICHT_DROPBAR_WEIGHT_KG,
        seasonalWeight: {
            christmas: 25,
        },
        displayName: "Schoko-Weihnachtsmann",
        titleText: "Einen Schoko-Weihnachtsmann",
        dropDescription: "Hohl, aber trotzdem schön. Wird an Ostern als Osterhase wiederverwertet.",
        emote: "🍫",
        asset: "assets/loot/60-schoko-weihnachtsmann.jpg",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_E, LootAttributeKind.SWEET],
        wrapable: true,
    },
    [LootKind.WEIHNACHTSPLAETZCHEN]: {
        // Only droppable during christmas season
        id: LootKind.WEIHNACHTSPLAETZCHEN,
        weight: ACHTUNG_NICHT_DROPBAR_WEIGHT_KG,
        seasonalWeight: {
            christmas: 25,
        },
        displayName: "Weihnachtsplätzchen",
        titleText: "Eine Dose Weihnachtsplätzchen",
        dropDescription: "Selbstgebacken von Oma. Unter den Plätzchen liegt Nähzeug.",
        emote: "🍪",
        asset: "assets/loot/61-weihnachtsplaetzchen.jpg",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_E, LootAttributeKind.SWEET],
        wrapable: true,
    },
    [LootKind.LEBKUCHENMANN]: {
        // Only droppable during christmas season
        id: LootKind.LEBKUCHENMANN,
        weight: ACHTUNG_NICHT_DROPBAR_WEIGHT_KG,
        seasonalWeight: {
            christmas: 20,
        },
        displayName: "Lebkuchenmann",
        titleText: "Einen Lebkuchenmann",
        dropDescription:
            "Trägt eine Fliege und hat ein Glas Milch dabei. Zuerst wird der Kopf gegessen.",
        emote: "🍪",
        asset: "assets/loot/62-lebkuchenmann.jpg",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_E, LootAttributeKind.SWEET],
        wrapable: true,
    },
    [LootKind.GLUEHWEIN]: {
        // Only droppable during christmas season
        id: LootKind.GLUEHWEIN,
        weight: ACHTUNG_NICHT_DROPBAR_WEIGHT_KG,
        seasonalWeight: {
            christmas: 20,
        },
        displayName: "Glühwein",
        titleText: "Eine Tasse Glühwein",
        dropDescription: "Mit Schuss. 4 € Tassenpfand, die Tasse behältst du trotzdem.",
        emote: "🍷",
        asset: "assets/loot/63-gluehwein.jpg",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_E, LootAttributeKind.SWEET],
        wrapable: true,
    },
    [LootKind.CHRISTSTOLLEN]: {
        // Only droppable during christmas season
        id: LootKind.CHRISTSTOLLEN,
        weight: ACHTUNG_NICHT_DROPBAR_WEIGHT_KG,
        seasonalWeight: {
            christmas: 20,
        },
        displayName: "Christstollen",
        titleText: "Einen Christstollen",
        dropDescription: "Mehr Puderzucker als Stollen. Reicht bis Ostern.",
        emote: "🍞",
        asset: "assets/loot/64-christstollen.jpg",
        initialAttributes: [LootAttributeKind.NUTRI_SCORE_E, LootAttributeKind.SWEET],
        wrapable: true,
    },
    [LootKind.RACLETTEGRILL]: {
        // Only droppable during silvester season
        id: LootKind.RACLETTEGRILL,
        weight: ACHTUNG_NICHT_DROPBAR_WEIGHT_KG,
        seasonalWeight: {
            silvester: 35,
        },
        displayName: "Raclettegrill",
        titleText: "Einen Raclettegrill",
        dropDescription:
            "Wird einmal im Jahr aus dem Keller geholt. Die Pfännchen von 2019 sind noch nicht gespült.",
        emote: "🧀",
        asset: "assets/loot/65-raclettegrill.jpg",
        initialAttributes: [],
        wrapable: true,
    },
    [LootKind.BLEIGIESSEN]: {
        // Only droppable during silvester season
        id: LootKind.BLEIGIESSEN,
        weight: ACHTUNG_NICHT_DROPBAR_WEIGHT_KG,
        seasonalWeight: {
            silvester: 25,
        },
        displayName: "Bleigießen",
        titleText: "Ein Bleigießen-Set",
        dropDescription:
            "Heißt jetzt Wachsgießen, weil Blei verboten ist. Deine Figur sieht aus wie ein Klumpen. Das bedeutet: Klumpen.",
        emote: "🔮",
        asset: "assets/loot/66-bleigiessen.jpg",
        initialAttributes: [],
        wrapable: true,
    },
    [LootKind.POLENBOELLER]: {
        // Only droppable during silvester season
        id: LootKind.POLENBOELLER,
        weight: ACHTUNG_NICHT_DROPBAR_WEIGHT_KG,
        seasonalWeight: {
            silvester: 30,
        },
        displayName: "Polenböller",
        titleText: "Einen Polenböller",
        dropDescription:
            "Direkt vom Markt hinter der Grenze. Hat keine CE-Kennzeichnung, aber dafür Charakter.",
        emote: "🧨",
        asset: "assets/loot/67-polenboeller.jpg",
        initialAttributes: [],
        wrapable: true,
    },
    [LootKind.SEKT]: {
        // Only droppable during silvester season
        id: LootKind.SEKT,
        weight: ACHTUNG_NICHT_DROPBAR_WEIGHT_KG,
        seasonalWeight: {
            silvester: 40,
        },
        displayName: "Sekt",
        titleText: "Eine Flasche Sekt",
        dropDescription: "Rotkäppchen halbtrocken. Um Mitternacht ist er warm.",
        emote: "🍾",
        asset: "assets/loot/68-sekt.jpg",
        initialAttributes: [],
        wrapable: true,
    },
    [LootKind.RAKETEN]: {
        // Only droppable during silvester season
        id: LootKind.RAKETEN,
        weight: ACHTUNG_NICHT_DROPBAR_WEIGHT_KG,
        seasonalWeight: {
            silvester: 40,
        },
        displayName: "Raketen",
        titleText: "Ein Bündel Silvesterraketen",
        dropDescription: "Aus der Leergutflasche gestartet. Landet beim Nachbarn auf dem Balkon.",
        emote: "🎆",
        asset: "assets/loot/69-raketen.jpg",
        initialAttributes: [],
        wrapable: true,
    },
} as const;

export const lootTemplates: LootTemplate[] = Object.values(lootTemplateMap);

/*
    Ideas:
        - Pfeffi
        - eine Heiligsprechung von Jesus höchstpersönlich
        - Vogerlsalat
        - Einlass in den Berghain, am Eingang steht ein Golem, der einen verschimmelten Superdöner (besteht aus 3 verschimmelten Dönern) frisst

    Special Loots mit besonderer Aktion?
        - Timeout?
        - Sonderrolle, die man nur mit Geschenk gewinnen kann und jedes Mal weitergereicht wird (Wächter des Pfeffi?)? Wärter bei Asse II?
*/

/**
 * @remarks The index of an item must be equal to the `LootAttributeKindId` enum value.
 */
export const lootAttributeTemplates: LootAttributeTemplate[] = [
    {
        id: LootAttributeKind.RARITY_NORMAL,
        classId: LootAttributeClass.RARITY,
        displayName: "Normal",
        shortDisplay: "",
        initialDropWeight: 90,
    },
    {
        id: LootAttributeKind.RARITY_RARE,
        classId: LootAttributeClass.RARITY,
        displayName: "Selten",
        shortDisplay: "⭐",
        initialDropWeight: 10,
    },
    {
        id: LootAttributeKind.RARITY_VERY_RARE,
        classId: LootAttributeClass.RARITY,
        displayName: "Sehr Selten",
        shortDisplay: "🌟",
        initialDropWeight: 1,
    },
    {
        id: LootAttributeKind.RADIOACTIVE,
        classId: LootAttributeClass.OTHER,
        displayName: "Verstrahlt",
        shortDisplay: "☢️",
        color: 0xff_ff_ff,
    },
    {
        id: LootAttributeKind.SWEET,
        classId: LootAttributeClass.OTHER,
        displayName: "Süß",
        shortDisplay: "🍬",
    },
    {
        id: LootAttributeKind.NUTRI_SCORE_A,
        classId: LootAttributeClass.NUTRI_SCORE,
        displayName: "Nutri-Score A",
        shortDisplay: "🟩",
        color: 0x00_ff_00,
    },
    {
        id: LootAttributeKind.NUTRI_SCORE_B,
        classId: LootAttributeClass.NUTRI_SCORE,
        displayName: "Nutri-Score B",
        shortDisplay: "🟨",
        color: 0x99_ff_00,
    },
    {
        id: LootAttributeKind.NUTRI_SCORE_C,
        classId: LootAttributeClass.NUTRI_SCORE,
        displayName: "Nutri-Score C",
        shortDisplay: "🟧",
        color: 0xff_ff_00,
    },
    {
        id: LootAttributeKind.NUTRI_SCORE_D,
        classId: LootAttributeClass.NUTRI_SCORE,
        displayName: "Nutri-Score D",
        shortDisplay: "🟥",
        color: 0xff_99_00,
    },
    {
        id: LootAttributeKind.NUTRI_SCORE_E,
        classId: LootAttributeClass.NUTRI_SCORE,
        displayName: "Nutri-Score E",
        shortDisplay: "🟥",
        color: 0xff_00_00,
    },
];

export function resolveLootTemplate(lootKindId: number) {
    return lootTemplates.find(loot => loot.id === lootKindId);
}

export function resolveLootAttributeTemplate(attributeKindId: number) {
    return lootAttributeTemplates.find(a => a.id === attributeKindId);
}

export function getEmote(guild: Guild, item: Loot) {
    const e = lootTemplates.find(t => t.id === item.lootKindId)?.emote;
    return emoteService.resolveEmote(guild, e);
}

export function getAttributesByClass(
    attributes: readonly Readonly<LootAttribute>[],
    c: LootAttributeClassId,
): readonly Readonly<LootAttribute>[] {
    return attributes.filter(a => a.attributeClassId === c);
}

export function extractRarityAttribute(
    attributes: readonly Readonly<LootAttribute>[],
): Readonly<LootAttribute> | undefined {
    const rarities = getAttributesByClass(attributes, LootAttributeClass.RARITY);
    return rarities[0] ?? undefined;
}

export function extractNonRarityAttributes(
    attributes: readonly Readonly<LootAttribute>[],
): Readonly<LootAttribute>[] {
    return attributes.filter(a => a.attributeClassId !== LootAttributeClass.RARITY);
}

export function itemHasAttribute(
    attributes: readonly Readonly<LootAttribute>[],
    kindId: LootAttributeKindId,
): boolean {
    return attributes.some(a => a.attributeKindId === kindId);
}
