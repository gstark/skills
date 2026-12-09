# Firmware

## Bring-up firmware

Make one firmware with single-key console commands. Each command tests one function: beep, motor forward, motor reverse, run to the end of travel, read all sensors, sleep. Print each input change at once, so the user can work the device and read the log later.

Add these early. Each one saved hours on the lock project:

- A console over Wi-Fi (a TCP port) next to the USB console. The board in the product has no USB cable.
- OTA updates. Then a firmware change needs no housing removal.
- Buzzer tunes: power-on, Wi-Fi connected, Wi-Fi lost, each failure reason, crash at last boot, low battery. A board in the product with no console still tells its state.
- UDP status messages for tests that turn the radio off. The console drops while Wi-Fi is off.
- Automatic Wi-Fi reconnect after a time offline.

## Secrets

Put the Wi-Fi password, the OTA password, and each user code in a git-ignored header. Commit an example header with placeholder values. Get a secret from the user with the `request_secret` tool, not in chat.

## ESP32 with the Arduino core 3.x

- `analogReadMilliVolts` uses one calibration for each ADC unit. A pin at 0 dB attenuation reads about 3.5 times too high. Keep each pin at 11 dB.
- Call `HWCDC` `setTxTimeoutMs(0)`. Without it, the USB console blocks the loop when no host reads it.
- `ArduinoOTA` with `espota.py`: a port scanner on the computer can connect to the upload port first and break the upload. Use a wrapper that accepts only the IP address of the board.
- Deep sleep: `gpio_hold_en` keeps an output pin, such as a sensor supply, at its level. `esp_sleep_enable_ext1_wakeup_io` sets the wake level for each pin.
- A wake from a keypad UART loses the first key. Design the user flow so that the first key only wakes the board.

## Motors

- Find the end of travel from the motor current, with a time filter. A current peak at start can be higher than the stall threshold. On the lock: at or above 1 A for 50 ms.
- Measure the real run time and the current on the bench, then in the product. Set the timeout to about 4 times the run time.
- Learn the direction of each actuator and sensor in the product. Do not assume it from the schematic.

## Product firmware

Write it after the bring-up tests pass. Ask the user for the behavior choices: sleep, wrong-code lockout, maintenance mode, and how to turn on the radio for updates.

## Gate

`pio run` builds with no warnings for each environment. The user flashes and tests.
