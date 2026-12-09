---
name: flux-write-an-epic
description: Create an Epic through user interview, codebase exploration, and module design, then submit as a Flux Epic. Use when user wants to write an epic, create a product requirements document, or plan a new feature.
---

This skill will be invoked when the user wants to create a epic. You may skip
steps if you don't consider them necessary.

1. Ask the user for a long, detailed description of the problem they want to
   solve and any potential ideas for solutions.

2. Explore the repo to verify their assertions and understand the current state
   of the codebase.

3. Interview the user relentlessly about every aspect of this plan until you
   reach a shared understanding. Use your built in question asking prompt
   system to prompt the user. Ask one question at a time. Walk down each branch
   of the design tree, resolving dependencies between decisions one-by-one.

   Use the TUI-backed multiple-choice question tool whenever the question can
   reasonably be answered with 2-6 options, even if one option is "Other" or
   "Not sure yet". Only use freeform chat when the user truly needs open-ended
   nuance or a long explanation.

   Do not batch several unresolved decisions into one freeform question if they
   could be asked as separate one-at-a-time multiple-choice questions.

4. Sketch out the major modules you will need to build or modify to complete
   the implementation. Actively look for opportunities to extract deep modules
   that can be tested in isolation.

A deep module (as opposed to a shallow module) is one which encapsulates a lot
of functionality in a simple, testable interface which rarely changes.

Check with the user that these modules match their expectations. Check with the
user which modules they want tests written for.

5. Once you have a complete understanding of the problem and solution, use the
   template below to write the epic.

6. Before you consider the draft complete, validate it against the exact same
   required-section rules used by Flux epic submission. If the draft does not
   validate, revise it and try again until it does.

7. Only once the draft validates should you save it as a Flux epic draft. The
   epic should then be ready for later submission as a flux epic.

8. After saving the valid draft, end by offering exactly these next steps:
   - Submit Epic and Stop
   - Submit Epic and Start on Issues
   - Stop With Epic Draft available

<epic-template>

## Problem Statement

The problem that the user is facing, from the user's perspective.

## Solution

The solution to the problem, from the user's perspective.

## User Stories

A LONG, numbered list of user stories. Each user story should be in the format
of:

1. As an <actor>, I want a <feature>, so that <benefit>

<user-story-example>
1. As a mobile bank customer, I want to see balance on my accounts, so that I
   can make better informed decisions about my spending
</user-story-example>

This list of user stories should be extremely extensive and cover all aspects
of the feature.

## Implementation Decisions

A list of implementation decisions that were made. This can include:

- The modules that will be built/modified
- The interfaces of those modules that will be modified
- Technical clarifications from the developer
- Architectural decisions
- Schema changes
- API contracts
- Specific interactions

Do NOT include specific file paths or code snippets. They may end up being
outdated very quickly.

## Testing Decisions

A list of testing decisions that were made. Include:

- A description of what makes a good test (only test external behavior, not
  implementation details)
- Which modules will be tested
- Prior art for the tests (i.e. similar types of tests in the codebase)

## Out of Scope

A description of the things that are out of scope for this epic.

## Further Notes

Any further notes about the feature.

The required markdown headings must appear exactly as written above, using
level-2 markdown headings (`## Heading`). Do not rename, omit, or merge any of
these sections.

</epic-template>

