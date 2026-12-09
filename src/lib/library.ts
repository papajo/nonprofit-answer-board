/**
 * Entry point for `openui generate src/lib/library.ts --spec`, which writes
 * both exports to `src/generated/spec.json`.
 *
 * We re-export the Intelligent UI library unchanged, and extend its prompt
 * options with the Nonprofit Answer Board rules (policy groups, workflow
 * cards, tappable next steps). Run `npm run generate` after editing this —
 * it also runs automatically before `npm run dev`.
 */
import {
  library,
  promptOptions as basePromptOptions,
} from "@openuidev/intelligent-ui-library";

import { NONPROFIT_RULES } from "./nonprofit";

export { library };

export const promptOptions = {
  ...basePromptOptions,
  additionalRules: [
    ...((basePromptOptions as { additionalRules?: string[] }).additionalRules ?? []),
    ...NONPROFIT_RULES,
  ],
};
