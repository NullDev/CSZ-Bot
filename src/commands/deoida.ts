import type { BotContext } from "#/context.ts";
import type { ProcessableMessage } from "#/service/command.ts";
import type { MessageCommand } from "#/commands/command.ts";
import type { AustrianTranslation } from "#/storage/db/model.ts";
import * as austrianTranslation from "#/storage/austrianTranslation.ts";

const regexSpecialCharacters = /[.*+?^${}()|[\]\\]/g;

function normalizeTerm(value: string): string {
    return value.trim().replace(/\s+/g, " ").toLowerCase();
}

function escapeRegex(value: string): string {
    return value.replace(regexSpecialCharacters, "\\$&");
}

function termToPatternSource(term: string): string {
    return term.split(" ").map(escapeRegex).join("\\s+");
}

export function deOida(value: string, translations: readonly AustrianTranslation[]): string {
    const translationsByTerm = new Map<string, AustrianTranslation>();
    const sortedTranslations = translations
        .map(translation => ({
            translation,
            term: normalizeTerm(translation.austrian),
        }))
        .filter(({ term }) => term.length > 0)
        // JavaScript alternation picks the first match, so put longer phrases first
        .toSorted((a, b) => b.term.length - a.term.length);

    for (const { translation, term } of sortedTranslations) {
        if (translationsByTerm.has(term)) {
            continue;
        }
        translationsByTerm.set(term, translation);
    }

    if (translationsByTerm.size === 0) {
        return value;
    }

    const patternSource = Array.from(translationsByTerm.keys(), termToPatternSource).join("|");
    // Unicode-aware lookarounds prevent partial-word matches without treating regex syntax in user data as a pattern.
    const pattern = new RegExp(
        `(?<![\\p{L}\\p{M}\\p{N}_])(?:${patternSource})(?![\\p{L}\\p{M}\\p{N}_])`,
        "giu",
    );

    return value
        .split("\n")
        .map(line =>
            line.replace(
                pattern,
                match => translationsByTerm.get(normalizeTerm(match))?.german ?? match,
            ),
        )
        .join("\n");
}

export default class DeOidaCommand implements MessageCommand {
    name = "deoida";
    description = `
    Wendet super komplexes De-Oidaring an.
    Usage: Mit dem Command auf eine veroidarte (🇦🇹) Nachricht antworten. Alternativ den zu de-oidarten Text übergeben.
    `.trim();

    async handleMessage(message: ProcessableMessage, context: BotContext) {
        const messageToTranslate = message.reference?.messageId
            ? await message.channel.messages.fetch(message.reference.messageId)
            : message;

        if (!messageToTranslate) {
            await message.reply("Nichts zum Übersetzen da :question:");
            return;
        }

        const textToTranslate =
            messageToTranslate === message
                ? message.content
                      .trim()
                      .substring(`${context.prefix.command}${this.name}`.length)
                      .trim()
                : messageToTranslate.content;

        if (!textToTranslate) {
            await message.reply("Nichts zum Übersetzen da :question:");
            return;
        }

        const translations = await austrianTranslation.findAll();
        const translation = deOida(textToTranslate, translations);

        await messageToTranslate.reply({
            content: `🇦🇹 -> 🇩🇪: ${translation}`,
            allowedMentions: {
                parse: [],
            },
        });
    }
}
