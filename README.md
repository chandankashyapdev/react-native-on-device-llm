# Offline AI Report Reader (React Native)

Run a small LLM **fully on the phone**: no server, no API key, no internet after the first model download.

This is a learning project, **not a medical tool**. Never rely on its output for medical decisions. Always compare with the original report.

## What it does

- Chat with **Qwen3.5 0.8B** (GGUF, Q4_K_M) running on-device through [`llama.rn`](https://github.com/mybigday/llama.rn)
- Send an image together with a question (vision via the model's `mmproj` file)
- Experimental: read a lab report image with on-device OCR (Google ML Kit), let the model turn rows into JSON, verify every number against the OCR text, and flag values outside the reference range with code

## Stack

React Native (bare CLI, New Architecture), TypeScript, `llama.rn`, `@dr.pogodin/react-native-fs`, `react-native-image-picker`, `@react-native-ml-kit/text-recognition`, `react-native-markdown-display`

## Project structure

```
src/
  QwenChatScreen.tsx     chat UI (markdown rendering, image attach)
  ReportCheckScreen.tsx  report image -> values outside range
  useQwenChat.ts         model loading, streaming, stop, release
  modelStore.ts          downloads model files once (.part + size check)
  cleanText.ts           removes LaTeX markers the UI cannot render
  ocr/labReport.ts       ML Kit OCR + grouping lines into rows
  ocr/extractReport.ts   JSON-schema extraction + number verification
```

## Setup

```bash
npm install
cd ios && pod install && cd ..
npx react-native run-ios --device     # or run-android
```

Notes:

- `@dr.pogodin/react-native-fs` is pinned to `2.40.4`. Newer versions use `ArrayBuffer` in their native spec, which older React Native codegen cannot parse.
- iOS simulator has no Metal GPU support. Set `USE_GPU = false` in `useQwenChat.ts` there. On a real device, add the _Increased Memory Limit_ and _Extended Virtual Addressing_ capabilities in Xcode.
- Add `NSPhotoLibraryUsageDescription` to `Info.plist` for the image picker.
- On first launch the app downloads about 0.75 GB (model + vision file). Model files are stored on the device, not in this repository.

## Known limitations

- A 0.8B model can be wrong. Numbers are verified against OCR text, but a wrong test-to-value pairing can still slip through.
- Only two-sided ranges (for example `13 - 17`) are flagged. Ranges like `< 5` are shown but not flagged.
- Lab report layouts vary a lot. Test on your own samples before trusting any extraction.

## Models and licenses

Model files are downloaded from Hugging Face and are **not** part of this repository. Check the license on the model card of the model you use. The code in this repository is under the MIT license (add a `LICENSE` file).
