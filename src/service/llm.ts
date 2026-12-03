import * as z from "zod";

import type { BotContext } from "#/context.ts";

const summaryEntrySchema = z.object({
    userName: z.string(),
    messagesSummary: z.string(),
});

// Structured outputs require an object at the root, so the array is wrapped
const responseFormatSchema = z.object({
    summaries: z.array(summaryEntrySchema),
});

// Some providers ignore the requested format and return a bare array instead
const lenientResponseSchema = z.union([
    responseFormatSchema.transform(r => r.summaries),
    z.array(summaryEntrySchema),
]);

const { $schema: _, ...responseJsonSchema } = responseFormatSchema.toJSONSchema();

export type AiSummary = z.output<typeof summaryEntrySchema>[];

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

    const payload = messages.map(msg => JSON.stringify(msg)).join("\n");

    const response = await client.chat.completions.create({
        model: "z-ai/glm-5.3",
        messages: [
            {
                role: "system",
                content:
                    "You are a helpful discord bot that summarizes chat conversations. Keep the summaries EXTREMELY concise. Mention every participant explicitly. Use the same language for summaries as the messages are in. When in doubt, use german. Maximum 20 words per participant." +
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
                strict: true,
                schema: responseJsonSchema,
            },
        },
    });

    const choice = response.choices[0];
    const content = choice?.message.content;
    if (!content) {
        throw new Error(`LLM returned no content (finish_reason: ${choice?.finish_reason})`);
    }

    let parsed: unknown;
    try {
        parsed = JSON.parse(extractJson(content));
    } catch (err) {
        throw new Error(
            `LLM returned invalid JSON (finish_reason: ${choice?.finish_reason}): ${content.slice(0, 500)}`,
            { cause: err },
        );
    }
    return lenientResponseSchema.parse(parsed);
}

/** Strips markdown code fences and surrounding prose some models add despite the requested format */
export function extractJson(content: string): string {
    const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(content);
    const text = (fenced?.[1] ?? content).trim();

    const start = text.search(/[[{]/);
    if (start === -1) {
        return text;
    }
    const closing = text[start] === "{" ? "}" : "]";
    const end = text.lastIndexOf(closing);
    return end > start ? text.slice(start, end + 1) : text;
}
