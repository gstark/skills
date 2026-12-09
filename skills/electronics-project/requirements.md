# Requirements

Most of the costly v1 faults on the lock board were requirement faults, not circuit faults. The board worked. It did not fit.

## Fixed geometry from an existing product

When a new board replaces a stock board, list each feature that the housing or the cables fix:

- Each connector: position, orientation, type, entry direction, and pin order.
- Each cable: its length, and the side from which it arrives.
- Mounting holes, notches, tabs, and buttons that line up with the housing.
- The height limit above and below the board at each area. Measure it.
- Metal near the board, if there is a radio.

For each connector, get all of these from the stock board:

1. A top photo and a side photo of the stock part. The land alone does not tell the entry direction. A vertical part and a side-entry part of the same family can use the same land. The lock v1 used a side-entry JST where the stock part was vertical. The keypad cable then plugged in reversed and could not go through the housing hole.
2. The wire colors on each pin, and the voltage on each pin with the stock board powered.
3. The pin order seen from the plug, matched to the colors.

## Enclosure model

- Confirm the handedness of the model frame with a known feature, such as a hole or a connector, before you place parts. A frame seen from the other side gives a mirror-image layout.
- Run a 3D collision check that includes the cable paths through the walls, and the plug body during insertion.
- Print a fit test (an STL of the board outline with the connector bodies) before the order. It costs little and finds fit faults.

## Field conditions

Write down the conditions that bench tests do not show:

- Metal near the antenna. A door or a metal case can take 40 dB from the signal. The lock board went from −36 dBm on the bench to −80 dBm against the door.
- The battery at end of life, and the cold. The lowest cell voltage sets the brownout margin.
- How the user installs the device, and how many hands that takes.

## Gate

- Each fixed feature has a value and a source (photo, scan, or measurement).
- The user agrees with the list.
