import { sql, type Kysely } from "kysely";
import type { Snowflake } from "discord.js";

import type { Database } from "#/storage/db/model.ts";
import { LootAttributeClass, LootAttributeKind, LootKind } from "#/service/lootData.ts";
import db from "#db";

/**
 * Lexicographically comparable bounds. Works for both sqlite's `current_timestamp` format
 * (`YYYY-MM-DD HH:MM:SS`) and ISO 8601 instants (`YYYY-MM-DDTHH:MM:SSZ`).
 */
export interface YearRange {
    year: number;
    start: string;
    end: string;
}

export function getYearRange(year: number): YearRange {
    return {
        year,
        start: `${String(year).padStart(4, "0")}-01-01`,
        end: `${String(year + 1).padStart(4, "0")}-01-01`,
    };
}

function percentileBelow(values: readonly number[], value: number): number {
    if (values.length === 0) {
        return 0;
    }
    const below = values.filter(v => v < value).length;
    return Math.round((below / values.length) * 10000) / 100;
}

function average(values: readonly number[]): number {
    return values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length;
}

export interface PollStats {
    totalPolls: number;
    totalVotes: number;
    userPolls: number;
    userVotedPolls: number;
}

export async function getPollStats(
    userId: Snowflake,
    range: YearRange,
    ctx: Kysely<Database> = db(),
): Promise<PollStats> {
    const [totalPolls, totalVotes, userPolls, userVotedPolls] = await Promise.all([
        ctx
            .selectFrom("polls")
            .where("createdAt", ">=", range.start)
            .where("createdAt", "<", range.end)
            .select(({ fn }) => fn.countAll<number>().as("count"))
            .executeTakeFirstOrThrow(),
        ctx
            .selectFrom("pollAnswers")
            .where("createdAt", ">=", range.start)
            .where("createdAt", "<", range.end)
            .select(({ fn }) => fn.countAll<number>().as("count"))
            .executeTakeFirstOrThrow(),
        ctx
            .selectFrom("polls")
            .where("authorId", "=", userId)
            .where("createdAt", ">=", range.start)
            .where("createdAt", "<", range.end)
            .select(({ fn }) => fn.countAll<number>().as("count"))
            .executeTakeFirstOrThrow(),
        ctx
            .selectFrom("pollAnswers")
            .innerJoin("pollOptions", "pollOptions.id", "pollAnswers.optionId")
            .where("pollAnswers.userId", "=", userId)
            .where("pollAnswers.createdAt", ">=", range.start)
            .where("pollAnswers.createdAt", "<", range.end)
            .select(({ fn }) => fn.count<number>("pollOptions.pollId").distinct().as("count"))
            .executeTakeFirstOrThrow(),
    ]);

    return {
        totalPolls: totalPolls.count,
        totalVotes: totalVotes.count,
        userPolls: userPolls.count,
        userVotedPolls: userVotedPolls.count,
    };
}

export interface LootStats {
    /** Items currently in the inventory */
    itemCount: number;
    itemCountPercentile: number;
    /** Drops claimed in the year (excluding "Nichts") */
    dropsClaimed: number;
    nothingClaimed: number;
    doubleOrNothingWins: number;
    merkurleiterWins: number;
    favoriteItem?: { displayName: string; count: number };
    rarestItem?: { displayName: string; rarity: string; shortDisplay: string };
}

export async function getLootStats(
    userId: Snowflake,
    range: YearRange,
    ctx: Kysely<Database> = db(),
): Promise<LootStats> {
    const inYear = ctx
        .selectFrom("loot")
        .where("winnerId", "=", userId)
        .where("claimedAt", ">=", range.start)
        .where("claimedAt", "<", range.end);

    const [allUserCounts, byOrigin, favoriteItem, rarestItem] = await Promise.all([
        ctx
            .selectFrom("loot")
            .where("deletedAt", "is", null)
            .where("lootKindId", "!=", LootKind.NICHTS)
            .groupBy("winnerId")
            .select(["winnerId", ({ fn }) => fn.countAll<number>().as("count")])
            .execute(),
        inYear
            .groupBy("origin")
            .select([
                "origin",
                ({ fn }) => fn.countAll<number>().as("count"),
                ({ fn }) =>
                    fn
                        .sum<number>(
                            sql`case when "lootKindId" = ${LootKind.NICHTS} then 1 else 0 end`,
                        )
                        .as("nothingCount"),
            ])
            .execute(),
        inYear
            .where("lootKindId", "!=", LootKind.NICHTS)
            .where("origin", "in", ["drop", "double-or-nothing", "merkurleiter", "birthday"])
            .groupBy(["lootKindId", "displayName"])
            .select(["displayName", ({ fn }) => fn.countAll<number>().as("count")])
            .orderBy("count", "desc")
            .orderBy("displayName", "asc")
            .limit(1)
            .executeTakeFirst(),
        ctx
            .selectFrom("loot")
            .innerJoin("lootAttribute", "lootAttribute.lootId", "loot.id")
            .where("loot.winnerId", "=", userId)
            .where("loot.deletedAt", "is", null)
            .where("lootAttribute.deletedAt", "is", null)
            .where("lootAttribute.attributeClassId", "=", LootAttributeClass.RARITY)
            .where("lootAttribute.attributeKindId", ">", LootAttributeKind.RARITY_NORMAL)
            .select([
                "loot.displayName",
                "lootAttribute.displayName as rarity",
                "lootAttribute.shortDisplay",
            ])
            .orderBy("lootAttribute.attributeKindId", "desc")
            .orderBy("loot.claimedAt", "asc")
            .limit(1)
            .executeTakeFirst(),
    ]);

    const itemCount = allUserCounts.find(u => u.winnerId === userId)?.count ?? 0;
    const originCount = (origin: string) => byOrigin.find(o => o.origin === origin)?.count ?? 0;
    const nothingClaimed = byOrigin.find(o => o.origin === "drop")?.nothingCount ?? 0;

    return {
        itemCount,
        itemCountPercentile: percentileBelow(
            allUserCounts.map(u => u.count),
            itemCount,
        ),
        dropsClaimed: originCount("drop") - nothingClaimed,
        nothingClaimed,
        doubleOrNothingWins: originCount("double-or-nothing"),
        merkurleiterWins: originCount("merkurleiter"),
        favoriteItem: favoriteItem && favoriteItem.count > 1 ? favoriteItem : undefined,
        rarestItem,
    };
}

export interface HonorStats {
    points: number;
    /** 1-based, undefined if user has no points */
    rank?: number;
    totalRanked: number;
}

/**
 * Honor points are a running total (with deflation), so they cannot be scoped to a year.
 */
export async function getHonorStats(
    userId: Snowflake,
    ctx: Kysely<Database> = db(),
): Promise<HonorStats> {
    const holders = await ctx
        .selectFrom("ehrePoints")
        .where("points", ">=", 0.1)
        .select(["userId", "points"])
        .orderBy("points", "desc")
        .execute();

    const index = holders.findIndex(h => h.userId === userId);
    return {
        points: index === -1 ? 0 : holders[index].points,
        rank: index === -1 ? undefined : index + 1,
        totalRanked: holders.length,
    };
}

export interface MeasurementStats {
    measurementCount: number;
    averageSize: number;
    maxSize: number;
    minSize: number;
    /** Percentile of the user's yearly average compared to all users' yearly averages */
    averagePercentile: number;
    serverAverageSize: number;
}

async function getMeasurementStats(
    table: "penis" | "boobs",
    userId: Snowflake,
    range: YearRange,
    ctx: Kysely<Database>,
): Promise<MeasurementStats | undefined> {
    const rows = await ctx
        .selectFrom(table)
        .where("createdAt", ">=", range.start)
        .where("createdAt", "<", range.end)
        .select(["userId", "size"])
        .execute();

    const sizesByUser = Map.groupBy(rows, r => r.userId);
    const userSizes = sizesByUser.get(userId)?.map(r => r.size);
    if (!userSizes || userSizes.length === 0) {
        return undefined;
    }

    const averages = [...sizesByUser.values()].map(r => average(r.map(x => x.size)));
    const averageSize = average(userSizes);

    return {
        measurementCount: userSizes.length,
        averageSize,
        maxSize: Math.max(...userSizes),
        minSize: Math.min(...userSizes),
        averagePercentile: percentileBelow(averages, averageSize),
        serverAverageSize: average(averages),
    };
}

export function getPenisStats(userId: Snowflake, range: YearRange, ctx: Kysely<Database> = db()) {
    return getMeasurementStats("penis", userId, range, ctx);
}

export function getBoobsStats(userId: Snowflake, range: YearRange, ctx: Kysely<Database> = db()) {
    return getMeasurementStats("boobs", userId, range, ctx);
}

export interface QuoteStats {
    timesQuoted: number;
    /** 1-based, undefined if never quoted */
    rank?: number;
    totalQuotes: number;
}

export async function getQuoteStats(
    userId: Snowflake,
    range: YearRange,
    ctx: Kysely<Database> = db(),
): Promise<QuoteStats> {
    const counts = await ctx
        .selectFrom("quotedMessages")
        .where("createdAt", ">=", range.start)
        .where("createdAt", "<", range.end)
        .groupBy("authorId")
        .select(["authorId", ({ fn }) => fn.countAll<number>().as("count")])
        .orderBy("count", "desc")
        .execute();

    const timesQuoted = counts.find(c => c.authorId === userId)?.count ?? 0;
    return {
        timesQuoted,
        rank: timesQuoted > 0 ? counts.filter(c => c.count > timesQuoted).length + 1 : undefined,
        totalQuotes: counts.reduce((sum, c) => sum + c.count, 0),
    };
}

export interface EmoteStats {
    emoteId: Snowflake;
    emoteName: string;
    usageCount: number;
}

/** Emote usage is not tracked per user, so this is server-wide. */
export async function getTopEmotes(
    range: YearRange,
    limit: number,
    ctx: Kysely<Database> = db(),
): Promise<EmoteStats[]> {
    return await ctx
        .selectFrom("emoteUse")
        .innerJoin("emote", "emote.id", "emoteUse.emoteId")
        .where("emote.deletedAt", "is", null)
        .where("emoteUse.createdAt", ">=", range.start)
        .where("emoteUse.createdAt", "<", range.end)
        .groupBy(["emote.emoteId", "emote.name"])
        .select([
            "emote.emoteId",
            "emote.name as emoteName",
            ({ fn }) => fn.countAll<number>().as("usageCount"),
        ])
        .orderBy("usageCount", "desc")
        .limit(limit)
        .execute();
}

export interface SpotifyStats {
    playCount: number;
    minutesListened: number;
    topTracks: { name: string; artists: string; count: number }[];
    topArtists: { name: string; count: number }[];
}

/**
 * @returns `undefined` if the user has not activated the Lauscher or has no playbacks in the year.
 */
export async function getSpotifyStats(
    userId: Snowflake,
    range: YearRange,
    limit: number,
    ctx: Kysely<Database> = db(),
): Promise<SpotifyStats | undefined> {
    const registration = await ctx
        .selectFrom("lauscherRegistration")
        .where("userId", "=", userId)
        .where("activated", "=", true)
        .select("id")
        .executeTakeFirst();
    if (!registration) {
        return undefined;
    }

    const logsInYear = ctx
        .selectFrom("lauscherSpotifyLog")
        .where("lauscherSpotifyLog.userId", "=", userId)
        .where("lauscherSpotifyLog.startedActivity", ">=", range.start)
        .where("lauscherSpotifyLog.startedActivity", "<", range.end);

    const [totals, topTracks, topArtists] = await Promise.all([
        logsInYear
            .leftJoin("spotifyTracks", "spotifyTracks.trackId", "lauscherSpotifyLog.spotifyId")
            .select(({ fn }) => [
                fn.countAll<number>().as("playCount"),
                fn.sum<number | null>("spotifyTracks.durationInMs").as("durationInMs"),
            ])
            .executeTakeFirstOrThrow(),
        logsInYear
            .innerJoin("spotifyTracks", "spotifyTracks.trackId", "lauscherSpotifyLog.spotifyId")
            .groupBy(["spotifyTracks.trackId", "spotifyTracks.name"])
            .select(({ fn }) => [
                "spotifyTracks.trackId",
                "spotifyTracks.name",
                fn.countAll<number>().as("count"),
            ])
            .orderBy("count", "desc")
            .orderBy("spotifyTracks.name", "asc")
            .limit(limit)
            .execute(),
        ctx
            .selectFrom("lauscherSpotifyLogView")
            .where("userId", "=", userId)
            .where("startedActivity", ">=", range.start)
            .where("startedActivity", "<", range.end)
            .groupBy(["artistId", "artistName"])
            .select(({ fn }) => ["artistName as name", fn.countAll<number>().as("count")])
            .orderBy("count", "desc")
            .orderBy("artistName", "asc")
            .limit(limit)
            .execute(),
    ]);

    if (totals.playCount === 0) {
        return undefined;
    }

    const trackArtists = await ctx
        .selectFrom("spotifyTrackToArtists")
        .innerJoin("spotifyArtists", "spotifyArtists.artistId", "spotifyTrackToArtists.artistId")
        .where(
            "spotifyTrackToArtists.trackId",
            "in",
            topTracks.length > 0 ? topTracks.map(t => t.trackId) : [""],
        )
        .select(["spotifyTrackToArtists.trackId", "spotifyArtists.name"])
        .execute();

    return {
        playCount: totals.playCount,
        minutesListened: Math.round((totals.durationInMs ?? 0) / 60_000),
        topTracks: topTracks.map(t => ({
            name: t.name,
            artists: trackArtists
                .filter(a => a.trackId === t.trackId)
                .map(a => a.name)
                .join(", "),
            count: t.count,
        })),
        topArtists,
    };
}
