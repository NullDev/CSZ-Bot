import type { MessageCommand } from "#/commands/command.ts";
import type { BotContext } from "#/context.ts";
import type { ProcessableMessage } from "#/service/command.ts";

import * as sentry from "@sentry/node";

import log from "#log";
import * as llm from "#/service/llm.ts";
import * as chunking from "#/service/chunking.ts";
import { randomBoolean } from "#/service/random.ts";

export default class ZusammenfassungCommand implements MessageCommand {
    name = "zusammenfassung";
    description = "Macht eine Zusammenfassung der Nachrichten und so";

    async handleMessage(message: ProcessableMessage, context: BotContext): Promise<void> {
        const messages = await message.channel.messages.fetch({
            limit: 100, // 100 is max number
            before: message.id,
        });

        const chatMessages = messages
            .filter(m => !m.author.bot)
            .map(m => ({
                author: m.author.displayName,
                content: m.cleanContent.trim(),
            }))
            .filter(m => m.content.length > 0)
            .toReversed();

        await message.channel.sendTyping();

        const serverEmotes = context.guild.emojis.cache
            .filter(e => e.available !== false && e.name)
            .map(e => e.toString())
            .slice(0, 100);

        const modification = randomBoolean(0.1)
            ? "Be sarcastic."
            : randomBoolean(0.1) && serverEmotes.length > 0
              ? `IMPORTANT: Every messagesSummary MUST contain at least one discord emote that matches its content (judge by the emote name). Emotes do not count towards the word limit. Only use emotes from this list and copy them verbatim, including everything between < and >: ${serverEmotes.join(" ")}`
              : "";

        let summary: llm.AiSummary;
        if (llm.isAvailable(context) && chatMessages.length > 0) {
            try {
                summary = await llm.createSummary(context, chatMessages, modification);
            } catch (err) {
                log.error(err, "Could not create LLM summary");
                sentry.captureException(err);
                summary = [];
            }

            if (summary.length === 0) {
                summary = [
                    {
                        userName: "Hetzner",
                        messagesSummary:
                            "Unser LLM hat leider keine brauchbare Zusammenfassung geliefert, daher hier die sinnvolle Zusammenfassung der Nachrichten",
                    },
                    ...this.#bestUsefulSummary(chatMessages),
                ];
            }
        } else {
            summary = this.#bestUsefulSummary(chatMessages);
        }

        const response = [
            `Habe ${messages.size} Nachrichten abrufen können:`,
            ...summary.map(s => `- ${s.userName}: ${s.messagesSummary}`),
        ];

        const chunks = chunking.splitInChunks(response, { charLimitPerChunk: 1000 });

        for (const chunk of chunks) {
            await message.channel.send(chunk);
        }
    }

    #bestUsefulSummary(messages: llm.SummaryChatMessage[]): llm.AiSummary {
        const res = [];

        const grouped = Object.groupBy(messages, msg => msg.author);
        for (const [author, messages] of Object.entries(grouped)) {
            if (!messages) {
                continue;
            }

            const charCount = Math.sumPrecise(messages.map(msg => msg.content.length));
            res.push({
                userName: author,
                messagesSummary: `${messages.length} Nachrichten (${charCount | 0} Zeichen)`,
            });
        }
        return res;
    }
}
