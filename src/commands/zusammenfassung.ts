import type { MessageCommand } from "#/commands/command.ts";
import type { BotContext } from "#/context.ts";
import type { ProcessableMessage } from "#/service/command.ts";

import * as llm from "#/service/llm.ts";

export default class ZusammenfassungCommand implements MessageCommand {
    name = "zusammenfassung";
    description = "Macht eine Zusammenfassung der Nachrichten und so";

    async handleMessage(message: ProcessableMessage, context: BotContext): Promise<void> {
        const messages = await message.channel.messages.fetch({
            limit: 100, // 100 is max number
            before: message.id,
        });

        const chatMessages: llm.SummaryChatMessage[] = messages.map(m => ({
            author: m.author.displayName,
            content: m.content,
        }));

        await message.channel.sendTyping();

        const summary = llm.isAvailable(context)
            ? await llm.createSummary(context, chatMessages)
            : this.#bestUsefulSummary(chatMessages);

        await message.channel.send(
            `Habe ${messages.size} Nachrichten abrufen können:\n${summary.map(s => `- ${s.userName}: ${s.messagesSummary}`).join("\n")}`,
        );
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
