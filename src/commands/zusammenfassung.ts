import type { MessageCommand } from "#/commands/command.ts";
import type { BotContext } from "#/context.ts";
import type { ProcessableMessage } from "#/service/command.ts";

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
            .map(m => ({
                author: m.author.displayName,
                content: m.content,
            }))
            .toReversed();

        await message.channel.sendTyping();

        const serverEmotes = context.guild.emojis.cache
            .map(e => `<:${e.name}:${e.id}>`)
            .slice(0, 20);

        const modification = randomBoolean(0.1)
            ? "Be sarcastic."
            : randomBoolean(0.1)
              ? `Add random/matching discord emotes to each message based on the emote name. Emote format: "<:name:id>" Available emotes which you have to include verbatim (with everything between < and >): ${serverEmotes.join(" ")}`
              : "";

        let summary;
        if (llm.isAvailable(context)) {
            summary = await llm.createSummary(context, chatMessages, modification);
            if (summary.length === 0) {
                summary = [
                    {
                        userName: "Hetzner",
                        messagesSummary:
                            "Unser LLM hat leider ne leere Zusammenfassung geliefert, daher hier die sinnvolle Zusammenfassung der Nachrichten",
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
