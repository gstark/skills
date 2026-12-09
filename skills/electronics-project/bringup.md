# Bring-up

## Before the boards arrive

- Write the test plan as a document in the project, with one section for each test and a place for the result.
- Write the list of items to buy: cells, a spare battery holder, cables, a meter, magnets, extension cables for each connector. Extension cables let the user test with the board out of the housing.
- Write the bring-up firmware before the boards arrive (see [firmware.md](firmware.md)). Compile it.

## Rules

- Use one test board. Keep the others for the product.
- Test out of the housing until the board passes the bench tests.
- Disconnect the battery before you connect or disconnect a cable. Plug the motor in with the power off.
- Keep loose magnets and tools away from the powered board.

## Test order

Each test needs the one before it. Stop at the first failure and find its cause.

```mermaid
flowchart TD
  A[1. Inspect: photos under a microscope vs renders] --> B[2. Resistance: each rail to GND, power off]
  B --> C[3. Power: each rail voltage at its test point]
  C --> D[4. Flash: USB and console]
  D --> E[5. Bench signals: ADC, buttons, sensors, buzzer, each connector]
  E --> F[6. Actuators on the bench]
  F --> G[7. In the product]
  G --> H[8. Radio, in the product, at its real location]
  H --> I[9. Sleep current at the battery]
```

## Read the results

- A meter has about 10 MΩ input. On a divider with 1 MΩ resistors it reads low. Calculate the expected value with that load before you call it a fault.
- One low reading is often poor probe contact. Measure again before you look for a fault.
- A 5 ms ADC sample misses short radio current peaks. The real brownout check is "no reset" over many radio cycles.
- Do the radio test at the real location. A bench result does not predict the signal against metal.
- Test with end-of-life cells for the brownout margin. Plan to get them early.

## Rework

A user with little solder skill can damage a board when they remove a part. On the lock project, removing a 4-pin SMD connector lifted its pads. Before you suggest rework, ask about the solder skill and the tools. Offer to wait for the next board revision as an option.

## Gate

Each test has a recorded result with values. Each failure has a cause and a v2 item.
