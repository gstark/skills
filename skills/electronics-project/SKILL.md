---
name: electronics-project
description: Lessons for custom electronics projects, from requirements to a working device. Use when you design a PCB or schematic (KiCad), replace the board of an existing product, prepare or answer a fab and assembly order (JLCPCB, PCBWay), bring up new boards on the bench, or write firmware for a custom board (ESP32, Arduino, PlatformIO).
---

# Electronics project

A hardware mistake costs a board spin: about two weeks and the price of an order. A check done on the screen costs minutes. Do the cheap check first, every time.

These lessons come from the Kwikset lock board project (`~/dev/personal/kwiset-pcb`). Its `docs/` folder and `tools/` scripts are worked examples of each phase.

## Phases

Read the file for the phase that you are in before you start work on it. Each file ends with a gate. Do not go to the next phase until the gate passes.

| Phase | File | Read it when you |
| ----- | ---- | ---------------- |
| Requirements | [requirements.md](requirements.md) | start a board, or copy the fit of an existing product |
| Design | [design.md](design.md) | draw the schematic, choose parts, place, route, or do the silkscreen |
| Order | [order.md](order.md) | make the fab files, upload them, or answer a fab engineering question |
| Bring-up | [bringup.md](bringup.md) | test new boards, or plan the tests before they arrive |
| Firmware | [firmware.md](firmware.md) | write bring-up or product firmware for the board |
| KiCad scripts | [kicad-scripting.md](kicad-scripting.md) | write or run a pcbnew or kicad-cli script |

## Work with the user

- Find out the experience of the user first. A user with no PCB experience needs each check as a picture, for example "each lead sits on a pad", drawn to scale.
- The user does the physical work: probes, plugs, photos, and the lock or the enclosure. Give one test at a time. Say where each probe goes and what to send back. Add a marked render in the same orientation as the board in the hand of the user.
- Ask what tools the user has. A meter with only DC V and Ω changes the test plan. Make the firmware measure the fast signals and log them.
- Confirm a photo finding with the user before you call it a fault. A low-angle photo can make straight pins look bent.
- Some decisions belong to the user: datasheet land approvals, payment, and rework on a board in hand. Show the facts and ask.

## Record as you go

- Keep the source of each design file in a script or in one source file. Generate the rest. Then a change is one edit and a rerun.
- Put the expected check results in a script (`just check`). A check with a known list of accepted errors catches the new error at once.
- Write each bring-up result into the bring-up document on the day, with the values. A later board compares with it.
- Keep a v2 list from day one. Each field problem goes on it with its cause.
