#!/bin/sh
# Builds src/vendor/jolt: the physics engine of node_modules/jolt-physics (same version, same source), with SIMD on. The published
# package only has SIMD together with threads, and threads need server headers a static host cannot send.
# Needs git, cmake, ninja and python3. Usage: sh scripts/build-jolt.sh <an empty folder to build in>
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
VERSION=$(node -p "require('$ROOT/node_modules/jolt-physics/package.json').version")
mkdir -p "$1" && cd "$1"
git clone --depth 1 https://github.com/emscripten-core/emsdk
(cd emsdk && ./emsdk install 7.0.5 && ./emsdk activate 7.0.5)
. ./emsdk/emsdk_env.sh
git clone --depth 1 --branch "$VERSION" https://github.com/jrouwe/JoltPhysics.js jolt
cd jolt && mkdir -p dist
cmake -B Build -G Ninja -DCMAKE_BUILD_TYPE=Distribution -DENABLE_SIMD=ON
cmake --build Build
cp dist/jolt-physics.wasm.js dist/jolt-physics.wasm.wasm LICENSE "$ROOT/src/vendor/jolt/"
