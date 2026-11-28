import type { Message } from "discord.js";

import type { SpecialCommand } from "#/commands/command.ts";
import type { BotContext } from "#/context.ts";
import * as instagramService from "#/service/instagram.ts";
import * as ytDlService from "#/service/ytDl.ts";
import TempDir from "#/utils/TempDir.ts";
import { replyWithFallbackEmbed } from "#/utils/embedUtils.ts";
import log from "#log";

const instagramOptions = {
    uriPattern:
        /https?:\/\/(?:www\.)?instagram\.com\/(?:reel|reels|tv|p|share(?:\/(?:reel|reels|tv|p))?)\/([0-9a-zA-Z_-]+)\/?/gi,
    headers: {
        "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/102.0.5005.124 Safari/537.36 Edg/102.0.1245.44",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9",
    },
} as const;

export default class InstagramLink implements SpecialCommand {
    name = "Instagram";
    description = "Embedded Instagram Links";
    randomness = 1;
    cooldownTime = 0;

    matches(message: Message<boolean>): boolean {
        // See instagram.test.ts for spec
        return InstagramLink.matchesPattern(message.content);
    }

    static matchesPattern(message: string) {
        return InstagramLink.extractLinks(message).length > 0;
    }

    static extractLinks(message: string): string[] {
        // Maybe this API works better:
        // https://developer.mozilla.org/en-US/docs/Web/API/URL_Pattern_API
        const res = message.matchAll(instagramOptions.uriPattern);
        return [...res].map(match => match[0]);
    }

    static extractShortCodes(message: string): string[] {
        const res = message.matchAll(instagramOptions.uriPattern);
        return [...res].map(match => match[1]);
    }

    async handleSpecialMessage(message: Message<true>, context: BotContext) {
        const content = message.content.replace("http://", "https://");

        const uris = InstagramLink.extractLinks(content);
        if (uris.length === 0) {
            return;
        }

        const urisToProcess = uris.filter(uri => !content.includes("<" + uri + ">"));
        if (urisToProcess.length === 0) {
            return;
        }

        await message.channel.sendTyping();

        for (const postUri of urisToProcess) {
            // Order: yt-dlp -> social-media-video-downloader API -> kkinstagram embed
            if (await this.tryYtDl(message, context, postUri)) {
                continue;
            }

            // Share links contain an opaque token that only redirects to the actual post, so the API can't handle them
            if (!postUri.includes("/share/") && (await this.tryApi(message, context, postUri))) {
                continue;
            }

            const fallbackUrl = postUri.replace(
                /^https?:\/\/(?:www\.)?instagram\.com/,
                "https://kkinstagram.com",
            );
            await replyWithFallbackEmbed(message, fallbackUrl);
            return;
        }
        await message.suppressEmbeds(true);
    }

    async tryYtDl(message: Message<true>, context: BotContext, postUri: string): Promise<boolean> {
        await using tempDir = await TempDir.create("yt-dl");
        const result = await ytDlService.downloadVideo(context, tempDir.path, postUri);
        if (result.result !== "success") {
            log.info({ postUri, result }, "yt-dlp could not download Instagram post");
            return false;
        }

        try {
            // We need to reply, since we cannot edit a message created by a different user (only remove embeds)
            await message.reply({
                files: [{ attachment: result.fileName, name: "Drecksvideo.mp4" }],
                allowedMentions: { repliedUser: false },
            });
            return true;
        } catch (err) {
            log.error(err, "Could not send Instagram video downloaded via yt-dlp");
            return false;
        }
    }

    async tryApi(message: Message<true>, context: BotContext, postUri: string): Promise<boolean> {
        if (!instagramService.isAvailable(context)) {
            return false;
        }

        const [shortCode] = InstagramLink.extractShortCodes(postUri);
        const result = await instagramService.downloadInstagramContent(context, shortCode);
        if (!result.success) {
            return false;
        }

        const videoFiles = result.videoUrls.map((url, idx) => ({
            attachment: url,
            name: `Drecksvideo_${idx}.mp4`,
        }));
        const imageFiles = result.imageUrls.map((url, idx) => ({
            attachment: url,
            name: `Drecksbild_${idx}.jpg`,
        }));

        try {
            await message.reply({
                files: [...imageFiles, ...videoFiles],
                allowedMentions: { repliedUser: false },
            });
            return true;
        } catch (err) {
            log.error(err, "Could not send Instagram media");
            return false;
        }
    }
}
