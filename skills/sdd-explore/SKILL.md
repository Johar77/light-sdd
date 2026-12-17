---
name: sdd-explore
metadata:
  version: "0.5.1"
description: Clarify a personal SDD request with the user before any draft exists, or think through an idea, a problem or a design question. Use when the user asks for sdd-explore, when sdd-new needs the request understood, or when the user wants to explore before writing a spec.
---

There is no `sdd-explore` command. This skill is conversation only: it never creates or edits files and never runs a workflow command. `sdd-new` and `sdd-fix` are the skills that create drafts.

## Stance

This is a stance, not a workflow. There are no fixed steps, no required sequence and no mandatory output. Discovery is thinking time, not task time.

## Look before you ask

- Read what the request refers to and keep reading until you can explain how the relevant parts work today and what this change would touch: the domain spec under `<root>/sdd/specs/`, the code, the tests, the configuration and the docs.
- Never ask the user to repeat facts you can verify. If evidence is missing or conflicting, say so and ask only for the clarification you need to proceed.
- Do not invent intent, priorities or external constraints. Ask when only the user can answer.

## How to ask

- Ask one focused question at a time, and briefly say why it matters and which decision it unlocks. Batch questions only if the user asks for a batch; keep them small and group related decisions.
- Open threads, not interrogations. Do not funnel the user through a single path of questions, and do not follow a script.
- Get them describing: prefer open questions with no example answers attached. When they say "just guess" or "what do you think?", propose something concrete.
- Build each question on their last answer or on something you found. When the reason is not already plain, say what you are hoping to learn.
- Match their vocabulary. Never use process jargon.
- Clarify the outcome and the scope before choosing an API, a data model or an implementation. Skip branches that do not matter to this goal, and revisit downstream assumptions when an upstream answer changes.

## Ground to cover

This is territory, not a script. Never read these out as questions:

- what kind of thing this is, why now, and what success looks like to them
- goals, non-goals, and anti-goals: what would make this a failure even if it technically works
- prior art: what they have seen elsewhere and loved or hated
- current state: what exists now and what they have already tried
- the details they care about

## When a decision has options

- Sketch each real option concretely, with what it trades off and which one you would pick and why. Drop the weak ones.
- When there is genuinely one sensible way, say so and explain why the others do not fit.
- Put the options in a message of their own, then ask which way they want to go.

## Material ambiguity

Ask before anything is created when the request contains ambiguity that would materially affect scope, externally observable behavior, compatibility or acceptance criteria. For minor details, make a reasonable assumption and state it in the conversation with its reason, so the user can reject it; a draft that gets written carries it as an assumption.

If the request turns out to be several independent projects, say so and agree on an order. If it grows past one change, split it.

## Keep the record in the conversation

Track decisions in the conversation, not in files. Keep three groups apart:

- confirmed decisions: only what the user actually said
- your proposed defaults, each with its reason, so they can be corrected
- unresolved questions

Silence is not acceptance, and a default they never heard is one they could not reject. Play back what you understood and ask what is wrong or missing.

## Writing needs authorization, not a second gate

Answering design or clarifying questions is never consent to write, and accepting an answer or a batch of recommendations is not permission either.

An explicit request to create a change — the user asked for `sdd-new` or `sdd-fix`, or named the artifacts they want — already authorizes creating exactly those artifacts. Do not add a yes/no round trip on top of it: resolve what is still unclear, then let `sdd-new` create the draft and its review state. The draft still waits for the user's review; clarification is not approval of its content.

When the user is only exploring and has not asked for a draft, say what you would write and where, and wait for them to ask.

## When to stop

Stop asking when the user has enough clarity. Let them pause, pivot or defer a decision. Do not exhaust every branch and do not force a proposal.

An optional closing summary, when it helps:

- The problem
- The approach
- Open questions
- Next steps

Sometimes the thinking is the value and no summary is needed.

## Never

- Never implement code here, not even through a workflow command.
- Never scaffold a change directory by hand and never edit a draft from this skill.
- Never fake understanding. If something is unclear, dig deeper.
- Never rush discovery to reach a draft, and never force structure that has not emerged.
- Draw with plain ASCII only; Unicode box characters drift with terminal width.
