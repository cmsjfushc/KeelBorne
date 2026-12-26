#!/bin/bash
# Runs the bot over groups of missions, four at a time.
i=0; for g in "$@"; do (timeout 290 node tests/bot.mjs $g > shots/bot$i.log 2>&1) & i=$((i+1)); done; wait; for j in $(seq 0 $((i-1))); do cut -c1-600 shots/bot$j.log | grep -v '^ \+at'; done
