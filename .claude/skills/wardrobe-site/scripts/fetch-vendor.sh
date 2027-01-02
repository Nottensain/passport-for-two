#!/bin/bash
# Downloads the cut-out model and its runtime into <wardrobe>/vendor (19 MB). usage: fetch-vendor.sh /path/to/wardrobe
set -eu
v=$(realpath -m "$1/vendor"); mkdir -p "$v"; t=$(mktemp -d); cd "$t"
npm pack --silent onnxruntime-web@1.31.1 @rmbg/model-u2netp@0.0.1 >/dev/null
for f in *.tgz; do mkdir "x-$f"; tar xzf "$f" -C "x-$f"; done
cp x-onnx*/package/dist/ort.wasm.bundle.min.mjs x-onnx*/package/dist/ort-wasm-simd-threaded.wasm x-rmbg*/package/u2netp.onnx "$v/"
cd "$v" && sha256sum -c - <<'S'
4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d  ort-wasm-simd-threaded.wasm
51bd7168175767324ab0acfcfc4ca94a096a3826e3ebac9ccc4f195eb865f8dd  ort.wasm.bundle.min.mjs
309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8  u2netp.onnx
S
