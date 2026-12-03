#!/usr/bin/env bash
# Build Kompass for Android (phones/tablets).  Usage: mobile/build-apk.sh [release|debug]
# Needs: JDK 17, Android SDK (platform 34 + build-tools 34), Gradle 8.7, node.
# Release signing: KOMPASS_ANDROID_KEYSTORE (+ KOMPASS_ANDROID_KEYSTORE_PASS, KOMPASS_ANDROID_KEY_ALIAS) pointing to a
# keystore OUTSIDE the repo. Without it the release APK is unsigned (debug builds use the Android debug key).
set -euo pipefail
cd "$(dirname "$0")/.."
TYPE="${1:-release}"
export JAVA_HOME="${JAVA_HOME:-/opt/jdk/jdk-17}"
export ANDROID_HOME="${ANDROID_HOME:-/opt/android-sdk}"
GRADLE="${GRADLE:-gradle}"
echo "sdk.dir=$ANDROID_HOME" > mobile/android/local.properties
VER=$(node -p "require('./mobile/version.json').versionName")
( cd mobile/android && "$GRADLE" --no-daemon -q "assemble${TYPE^}" )
OUT="mobile/android/app/build/outputs/apk/$TYPE/app-$TYPE.apk"
DIST="${KOMPASS_ANDROID_DIST:-mobile/dist}"
mkdir -p "$DIST"
NAME="Kompass-Android-$VER.apk"; [ "$TYPE" = debug ] && NAME="Kompass-Android-$VER-debug.apk"
cp "$OUT" "$DIST/$NAME"
echo "APK: $DIST/$NAME"
