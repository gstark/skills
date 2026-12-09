---
name: port-grokbot-to-ai-studio
description: Port a GrokBot (a prompt-only bot that an author maintains in Grok) into DDS AI Studio as a chat-first task behind a feature flag, or update a ported bot to a new version from the author. Use when the user gives a GrokBot package (standing instructions plus a SKILLS folder) or names a bot folder in engines/ai-studio/bots.
---

# Port a GrokBot into DDS AI Studio

A GrokBot is prompt text: one standing instruction and a set of skill files. The author keeps the master copy in Grok. We port each released version into the `dds-dashboard` repository.

The first port was the Goal and Planning Bot v2.14. Its folder is the worked example: `engines/ai-studio/bots/goal-planning/`. Read `engines/ai-studio/bots/README.md` first.

## Rules

- The author's files stay byte for byte in `source/`. Never edit them.
- Change only the passages that name the author's host: Grok, Google Docs, OneDrive, Pages, links, downloads, fonts and point sizes, web research.
- Every change is one entry in `adaptations.yml`. Never edit a file in `adapted/` by hand.
- The author's acceptance checks, verification folders and test outputs are the author's records. They are not part of the port.
- The bot is prompt text plus tools. Do not add bot-specific Ruby unless a tool is missing.

## Port a new bot

1. Read the whole package. Read every skill file from start to end.
2. List the host-specific rules. Search the skills for the host words above. For each hit, decide: remove, replace, or keep because it names no host.
3. Create the folder `engines/ai-studio/bots/<id>/`.
4. Copy the standing instructions and the skill files into `source/` with their names unchanged. Write `source/SOURCE.json` with the version and the SHA-256 of each file. Compare the hashes with the manifest of the author, if the package has one.
5. Write `bot.yml`. Copy the keys from the Goal and Planning Bot: id, name, source version, feature flag, models.json key, session title, document kinds, tools, suggested replies, database facts, and the order of the files.
6. If the bot has a fixed first message, add `welcome` to `bot.yml`: the skill file that holds it and the text just before and just after it. Do not copy the message into a file of its own. To change its words, add an entry to `adaptations.yml`.
7. Write `adaptations.yml`. Each entry has `file`, `original`, `replacement` and `reason`. `original` must appear exactly once in the source file. An empty `replacement` removes the passage; include the trailing space in `original`.
8. Run `bin/rails "ai_studio:bots:adapt[<id>]"`. It writes `adapted/`.
9. Write `host.md`. Keep it short: where the documents live, which tools to use, how the person signs, what the bot cannot do here.
10. Decide if the bot needs new document kinds or tools. See the next section.
11. Add the manual parts. See "Manual parts".
12. Run the checks. See "Checks".
13. Run one full conversation. See "The hands-on conversation".

## Document kinds and tools

- A bot that writes documents uses the document tools: `document-create`, `document-outline`, `document-read`, `document-replace-text`, `document-update-section`, `document-rewrite`. `Agents::DOCUMENT_AUTHOR_TOOLS` holds the list.
- A bot can also hold lookups: `find-people` (employees by name, with their posts), `list-posts` (the org board) and `list-statistics`. Grant a lookup when a transcript shows that the bot guessed a name, a post or a measure. Say in `host.md` when to use each one.
- `dds_data` in `bot.yml` puts facts in the prompt on every turn: the business name, the employee count, the name and the posts of the person in the chat, and today's date.
- The tools work on the kinds in `document_kinds` of `bot.yml`. With more than one kind, each tool call names the document.
- A new kind needs: the kind in `AiStudioArtifact::TYPES`, a row in `Services::AiStudio::ArtifactTypes` (no generation strategy, formats pdf and docx, import destination Library), a branch in `StudioImporter#import_artifact`, and an entry in `authoredDocumentType` in `spa/src/features/aiStudio/artifactTypes.ts`.
- Documents are markdown. State the markdown form in an adapted skill, not in Ruby. Pandoc reads `gfm`: `#` to `###` become Heading 1 to 3, a block quote becomes the Block Text style, and runs of spaces collapse. Markdown cannot align a paragraph or set a point size.
- Chat keeps only user and assistant messages. A tool result does not carry to the next turn. The bot must read a document before each change. The tool guidance says so.
- To change one of several identical lines, the bot passes `after` to `document_replace_text`.
- The whole prompt goes in on every turn. There is no retrieval and no prompt caching.

## Manual parts

- **Feature flag.** Add a data migration that creates the `Feature` (copy `CreateAiStudioGoalPlanningBotFeatureFlag`). Add the key to the `ai-studio` product in `Entitlements::Catalog`.
- **models.json.** Add the key from `bot.yml`. Set `max_tokens` to 8192 or more when the bot writes whole documents in one tool call.
- **SPA tile.** Add a `TaskTile` in `StudioTaskChooser.tsx`. Pass its handler from `AiStudioPage.tsx` only when `userHasFeatureFlag` is true.
- **SPA task config.** Add a row in `studioTaskConfig.ts`. Use `chatFirst: true` when `bot.yml` has a `welcome`, so no kickoff is sent.
- **Tests that list every agent.** Some tests expect each agent to hold `generate-artifact` and the lookup tools. They skip a ported bot.

## Checks

1. `bin/rails test engines/ai-studio/test/services/ai_studio/bot_definition_test.rb`. It proves: the source hashes, each source body in the prompt byte for byte, `adapted/` equal to the replay of the log, a reason on every entry, the welcome in the source, and no host word in the skills. Add the host words of the new bot to the last test.
2. `bin/rails test engines/ai-studio/test engines/llm/test`.
3. `RAILS_ENV=test bin/rails zeitwerk:check`.
4. `just smoke`.
5. New tests need a line in `test/database_tags.json` (`db` or `no-db`).
6. Read the joined prompt once from start to end: `bin/rails runner 'puts Services::AiStudio::BotDefinition.find("<id>").system_prompt'`.

## The hands-on conversation

Run it on a stack that can call the model and the converter. Give the feature flag to the test organization.

Use the sample story from the package. Supply the facts one at a time, in answer to the questions of the bot. Do not paste the story.

Look for:

- The welcome, word for word, as the first message.
- One question in each turn.
- A quoted definition with its citation, when you ask what a term means.
- Each document created once, in the Results panel.
- A revision that changes only what you asked.
- A dictated signature on one Target only.
- No personal answer in a business document.
- The PDF and the Word file of each document, with the brand template of the organization.

Record each difference from the source rules. Decide if a logged edit or the model caused it.

## Update a ported bot to a new version

1. Replace the files in `source/`. Update `SOURCE.json`. Update the file names in `bot.yml` if the version is part of the name.
2. Run `bin/rails "ai_studio:bots:adapt[<id>]"`. An entry whose `original` is gone stops the task and names the passage.
3. For each stopped entry, find the new wording in the source. Update the entry, or delete it if the author removed the rule.
4. Read `git diff` of `source/`. Add an entry for each new passage that names the host of the author.
5. Check that the welcome markers in `bot.yml` still match the skill file. The loader raises an error when they do not.
6. Run the checks. Run the hands-on conversation again.

## Known limits

- An agent is still defined in more than one place: the bot folder, `models.json`, the flag migration, the SPA tile and the SPA task config.
- The person cannot edit a document by hand in Studio. Edits and signatures go through the chat.
- One session holds one document of each kind. A new plan needs a new session.
