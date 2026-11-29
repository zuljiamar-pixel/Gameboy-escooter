#!/bin/sh
# Prüft Scooter-Klau ohne Roblox Studio:
#   1. alle .luau-Dateien kompilieren (Syntax)
#   2. Unit-Tests (Config, Format)
#   3. ganzes Spiel im Nachbau-Roblox durchspielen
#   4. selene (Linter), falls installiert
#   5. ScooterKlau.rbxlx neu bauen
# Braucht Rust (cargo) für den kleinen Luau-Runner in tools/luaurun.
set -e
cd "$(dirname "$0")/.."
cargo build --release --quiet --manifest-path tools/luaurun/Cargo.toml
RUN=tools/luaurun/target/release/luaurun

$RUN check src/*/*.luau tests/*.luau
(cd .. && roblox/$RUN run roblox/tests/run_tests.luau)
(cd .. && roblox/$RUN run roblox/tests/simulate.luau)
if command -v selene >/dev/null 2>&1; then
    selene src
fi
python3 tools/build_place.py
