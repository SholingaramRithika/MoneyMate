#!/usr/bin/env bash
# Compiles the pure Kotlin notification code (parser, app registry, fingerprint) with the real Kotlin compiler
# and runs it against fixtures/notification-cases.json. It does NOT need Gradle, the Android SDK or the network.
#
# Usage:  KOTLIN_LIB=/path/to/kotlin-compiler/lib  ./android/verify/verify-kotlin-parser.sh
#   KOTLIN_LIB must contain kotlin-compiler.jar and kotlin-stdlib.jar (from the kotlin-compiler npm package,
#   or any Kotlin distribution's lib folder).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
LIB="${KOTLIN_LIB:?set KOTLIN_LIB to the Kotlin lib directory}"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
SRC="$ROOT/android/app/src/main/java/com/pennypilot/app/notifications"

cp "$SRC/UpiNotificationParser.kt" "$SRC/PaymentApps.kt" "$WORK/"
# Extract the pure object from DetectionQueue.kt so the Android-only queue class is not compiled.
python3 - "$SRC/DetectionQueue.kt" "$WORK/DetectionFingerprint.kt" << 'PY'
import sys
src = open(sys.argv[1], encoding='utf-8').read()
s = src.index('object DetectionFingerprint {')
e = src.index('\n}\n', s) + 3
open(sys.argv[2], 'w', encoding='utf-8').write('package com.pennypilot.app.notifications\n\nimport java.util.Locale\n\n' + src[s:e])
PY
python3 - "$ROOT/fixtures/notification-cases.json" "$WORK/cases.tsv" << 'PY'
import json, sys
cols = ['verdict','reason','type','amount','merchant','date','time','reference','accountHint','fingerprint']
out = []
for c in json.load(open(sys.argv[1], encoding='utf-8'))['cases']:
    ex = c['expect']
    cells = ['*' if k not in ex else ('NULL' if ex[k] is None else str(ex[k])) for k in cols]
    out.append('\t'.join([c['name'], c['title'], c['text'], c['postedAt']] + cells))
open(sys.argv[2], 'w', encoding='utf-8').write('\n'.join(out) + '\n')
PY
cp "$HERE/Harness.kt" "$WORK/"
sed -i "s#/home/claude/kt-harness/cases.tsv#$WORK/cases.tsv#" "$WORK/Harness.kt"
java -cp "$LIB/*" org.jetbrains.kotlin.cli.jvm.K2JVMCompiler -no-reflect -classpath "$LIB/kotlin-stdlib.jar" \
  -d "$WORK/out" "$WORK/UpiNotificationParser.kt" "$WORK/PaymentApps.kt" "$WORK/DetectionFingerprint.kt" "$WORK/Harness.kt"
java -cp "$WORK/out:$LIB/kotlin-stdlib.jar" com.pennypilot.app.notifications.HarnessKt
