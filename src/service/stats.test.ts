import { describe, test } from "node:test";

import { expect } from "expect";
import { sql } from "kysely";

import { createDatabase, closeDatabase } from "#/storage/db/database-test-init.ts";
import { defer } from "#/utils/interactionUtils.ts";
import { getQuoteStats, getSpotifyStats, getYearRange } from "./stats.ts";

import db from "#db";

async function insertQuote(authorId: string, messageId: string, createdAt: string) {
    await sql`
        insert into quotedMessages (guildId, channelId, messageId, authorId, createdAt)
        values ('g', 'c', ${messageId}, ${authorId}, ${createdAt})
    `.execute(db());
}

void describe("wrapped stats", () => {
    void test("quote stats only count the given year", async () => {
        await createDatabase();
        await using _ = defer(closeDatabase);

        await insertQuote("a", "1", "2025-12-31 23:59:59");
        await insertQuote("a", "2", "2026-01-01 00:00:00");
        await insertQuote("a", "3", "2026-06-01 12:00:00");
        await insertQuote("b", "4", "2026-06-02 12:00:00");
        await insertQuote("b", "5", "2026-06-03 12:00:00");
        await insertQuote("b", "6", "2026-06-04 12:00:00");
        await insertQuote("a", "7", "2027-01-01 00:00:00");

        const range = getYearRange(2026);

        expect(await getQuoteStats("a", range)).toEqual({
            timesQuoted: 2,
            rank: 2,
            totalQuotes: 5,
        });
        expect(await getQuoteStats("c", range)).toEqual({
            timesQuoted: 0,
            rank: undefined,
            totalQuotes: 5,
        });
    });

    void test("spotify stats are only shown for activated lauscher users", async () => {
        await createDatabase();
        await using _ = defer(closeDatabase);

        const ctx = db();
        await ctx
            .insertInto("spotifyTracks")
            .values({ trackId: "t1", name: "Song", imageUrl: "", durationInMs: 180_000 })
            .execute();
        await ctx
            .insertInto("spotifyArtists")
            .values({ artistId: "a1", name: "Artist", imageUrl: "" })
            .execute();
        await ctx
            .insertInto("spotifyTrackToArtists")
            .values({ trackId: "t1", artistId: "a1" })
            .execute();
        await ctx
            .insertInto("lauscherSpotifyLog")
            .values([
                { userId: "u", spotifyId: "t1", startedActivity: "2026-03-01T10:00:00Z" },
                { userId: "u", spotifyId: "t1", startedActivity: "2026-03-01T10:05:00Z" },
                { userId: "u", spotifyId: "t1", startedActivity: "2025-03-01T10:00:00Z" },
            ])
            .execute();

        const range = getYearRange(2026);

        expect(await getSpotifyStats("u", range, 5)).toBeUndefined();

        await ctx
            .insertInto("lauscherRegistration")
            .values({ userId: "u", activated: true })
            .execute();

        expect(await getSpotifyStats("u", range, 5)).toEqual({
            playCount: 2,
            minutesListened: 6,
            topTracks: [{ name: "Song", artists: "Artist", count: 2 }],
            topArtists: [{ name: "Artist", count: 2 }],
        });
        expect(await getSpotifyStats("u", getYearRange(2024), 5)).toBeUndefined();
    });
});
