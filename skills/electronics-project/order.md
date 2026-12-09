# Order

## Before upload

- `just check` (or the project equivalent) must pass.
- The order-number placeholder text must match the fab: JLCPCB `JLCJLCJLCJLC`, PCBWay `WayWayWay`.
- For JLCPCB assembly from KiCad, make the files with the kicad-jlcpcb-tools plugin (github.com/Bouni/kicad-jlcpcb-tools), or apply the same rotation corrections in your own script. A KiCad placement file alone often has ICs, diodes, and LEDs turned 90° or 180°.
- A placement file from another EDA tool gets no corrections. Check each polarized part and each IC in the preview.
- Make a pin 1 list (`kwikset-pin1.txt` in the lock project): for each polarized part, the pin 1 side, and for each side-entry connector, the side of the cable opening.
- Write an order remark for each part whose orientation is not clear from a pin 1 dot. Example: "J1 is vertical, plug from above. Pin 1 is toward J2."

## The placement preview

The user must compare the preview with the pin 1 list before payment. Check these first:

- ICs, diodes, LEDs, and electrolytic capacitors.
- Connectors. Check the body and the cable opening, not only the pin 1 dot. The JLCPCB model of the JST S2B-PH-K has its pin 1 dot on the wrong pad, so a pin 1 check passed a J2 that was turned 180°.
- Connector offsets. A connector model can sit offset from its pads.

## Engineering questions

- Answer a fab engineering question on the same day. The PCB can go into production while the assembly waits. After that the order cannot be cancelled.
- Compare each fab render with the PCB courtyards and the pin 1 list before you reply.
- Ask the fab for a placement photo of each part that was in question.
- Draft the reply for the user. The user sends it.

## Status

Do not state an order status from memory. Ask the user to read it on the fab order page.

## Gate

The user compared the preview with the pin 1 list and found no difference.
