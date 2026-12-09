# Design

## Parts

- Compare each part with its datasheet. Check the absolute maximum against the highest voltage that the part can see, which includes the clamp voltage of a TVS diode and a fresh battery.
- Check the pin numbers of the symbol against the footprint and the datasheet.
- Check the live stock and the lifecycle of each part at the fab before you put it in the design. A part can have a KiCad symbol and be out of stock. The lock board changed from ESP32-C6 N4 to H4 for this reason.
- Prefer a basic part that is in stock. Each extended part adds a fee.
- For a button or a switch that a housing presses, match the height and the actuator to the stock part. Then test the press in the housing. A height match on paper did not prove the lock board button.

## Footprints

- Copy each land from the KiCad library or from the datasheet of the BOM part. A land copied from a stock board scan can be wrong for the new part. The lock v1 J1 tabs missed their pads.
- Name the source of each footprint in the generator script. Make a check script that compares each land with its source.
- A datasheet land needs approval from the user. Show the datasheet drawing and the pads to scale.
- Put a pin 1 mark on the silkscreen of each polarized part, outside the land, where it stays visible after assembly.

## Design for bring-up

The first board is a test instrument. Add these when there is space:

- A test point grid on one side, with a silkscreen legend for each test point. Put GND, the battery, and each rail in reach of one probe hand.
- USB or a UART connector for flashing and a console.
- A footprint for each filter or option part that you are not sure of, fitted as DNP (not fitted). Example: a capacitor across the motor terminals.
- A way to measure the sleep current that needs no solder work. Measure at the battery lead with a meter in series. A cut jumper is a rework step that a user with no solder skill cannot undo.
- Buzzer or LED status codes, so the board can report faults without a console.

## Radio

- Use a module with an antenna connector (u.FL, MHF) when the board sits in metal. Put the antenna in a plastic part of the housing.
- Add tie holes for the antenna cable next to the connector. A cable that pulls on the connector lifts it.
- Keep copper out of the module keep-out area.

## Silkscreen

- Mark the cable opening of each side-entry connector with an arrow. The fab cannot tell the opening direction from a pin 1 dot. The lock v1 J2 came back from the fab review turned 180°.
- Label the pins of each user connector with the net names.
- Keep silkscreen 0.25 mm or more from pads.
- Put the fab order-number placeholder on the board.

## Routing

- Route a switching regulator by hand from the layout figure in its datasheet. Lock that copper before an autorouter runs.
- Put GND vias in the thermal pad of the module and of each power IC.
- Freerouting is deterministic: the same board gives the same routes. A second run cannot fix a failed route. Move a part that has freedom by 0.05 to 0.25 mm, then route again.
- Use the DRC result as the gate for each route.

## Checks

A clean ERC and a clean DRC do not prove a board. Do all of these:

1. ERC with 0 violations.
2. DRC with schematic parity and with the rule file of the fab. For JLCPCB the rule files are in github.com/Cimos/kicad-druid. KiCad skips a rule file that does not compile and gives no error. After each change to the rule file, add a rule that always fires on a copy of the board, and confirm that DRC reports it.
3. A netlist audit: export the netlist and compare it pin for pin with the intended nets. Two net labels that touch can short two nets, and ERC only gives a warning. Check each connector pin against the wire colors from the requirements.
4. A footprint check against the source of each land.
5. A gerber and drill review: open the gerbers, and check the hole sizes, slots, and board outline.
6. A placement rotation check of each polarized part against the fab part models (see [order.md](order.md)).
7. An independent review by a subagent that gets the files, not your conclusions.
8. Renders of the top and the bottom. Look at them.

## Gate

All eight checks pass, and the accepted errors are listed in the check script with a reason each.
