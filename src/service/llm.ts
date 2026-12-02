import * as z from "zod";

import type { BotContext } from "#/context.ts";

const responseFormatSchema = z.array(
    z.object({
        userName: z.string(),
        messagesSummary: z.string(),
    }),
);

export type AiSummary = z.output<typeof responseFormatSchema>;

export type SummaryChatMessage = {
    author: string;
    content: string;
};

export function isAvailable(context: BotContext): boolean {
    return !!context.openAiClient;
}

export async function createSummary(
    context: BotContext,
    messages: SummaryChatMessage[],
    additionalInstructions?: string,
): Promise<AiSummary> {
    const client = context.openAiClient;
    if (!client) {
        throw new Error("OpenAI configuration is not set");
    }

    const payload = messages.map(msg => `${msg.author}: ${msg.content}`).join("\n");

    const response = await client.chat.completions.create({
        model: "z-ai/glm-5.3",
        messages: [
            {
                role: "system",
                content:
                    "You are a helpful discord bot that summarizes chat conversations. Keep the summaries EXTREMELY concise. Mention every participant explicitly. Use the same language for summaries as the messages are in. When in doubt, use german. Maxumum 20 words per participant." +
                    (additionalInstructions ? ` ${additionalInstructions}` : ""),
            },
            {
                role: "user",
                content: `Please summarize the following chat conversation with key points and main ideads for every participant:\n\n${payload}`,
            },
        ],
        response_format: {
            type: "json_schema",
            json_schema: {
                name: "responseFormat",
                schema: responseFormatSchema.toJSONSchema(),
            },
        },
    });
    const content = response.choices[0]?.message.content;
    if (!content) {
        throw new Error("LLM returned no content");
    }
    return responseFormatSchema.parse(JSON.parse(content));
}
