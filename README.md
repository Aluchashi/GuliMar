<p align="center">
  <img src="docs/images/gulimar-logo.png" width="410" alt="গুলিমার লোগো ও দুর্জয়" />
</p>

<h1 align="center">গুলিমার · Guli Mar</h1>
<p align="center">দেশি পরিবেশে বাংলা 2D অ্যাকশন গেম · Android</p>

<p align="center">
  <a href="build/GuliMar.apk?raw=1"><strong>⬇ Android APK ডাউনলোড</strong></a>
</p>

## গেম সম্পর্কে

ঢাকার ছাদ, সুন্দরবন ও অন্য দেশি পরিবেশে চরিত্র বেছে নিয়ে খেলুন। বটের সঙ্গে ম্যাচ খেলতে পারেন, নিজের নাম সেভ করতে পারেন এবং ফোনের টাচ কন্ট্রোল সাজিয়ে নিতে পারেন।

## গেমের ছবি

| মেইন মেনু | গেমপ্লে |
| --- | --- |
| ![মেইন মেনু](docs/screenshots/main-menu.png) | ![গেমপ্লে](docs/screenshots/gameplay.png) |

### টাচ কন্ট্রোলের নমুনা

![টাচ কন্ট্রোল](docs/screenshots/touch-controls.png)

## ইনস্টল করার নিয়ম

1. **Android APK ডাউনলোড** লিংকে চাপুন।
2. ফোনের Downloads থেকে `GuliMar.apk` খুলুন।
3. Android অনুমতি চাইলে বিশ্বস্ত ফাইল ম্যানেজারের জন্য **Install unknown apps** চালু করুন।
4. Install চাপুন। গেম খুলে ফোন আড়াআড়ি ধরুন।

## কীভাবে শুরু করবেন

- অ্যাভাটার বাটনে গিয়ে চরিত্র ও নাম বেছে **সেভ করো** চাপুন।
- **খেলা শুরু** থেকে মোড ও ম্যাপ বেছে নিন।
- সেটিংস থেকে টাচ কন্ট্রোলের আকার ও অবস্থান সাজান।
- ম্যাচের টাইম কার্ডে ট্যাপ করে স্কোর দেখুন।

চারটি ম্যাপ, বট মোড ও অনলাইন মোড উপলব্ধ। ONLINE স্ক্রিনে যাওয়ার পর রুম খুলে বা কোড দিয়ে বন্ধুদের সঙ্গে খেলুন, অথবা **খেলা খুঁজো** চেপে দ্রুত খেলা শুরু করুন।

## অনলাইন খেলা

- অনলাইন সার্ভার Render-এ চলে (`wss://guli-mar-server.onrender.com`)।
- ফ্রি সার্ভার ১৫ মিনিট কেউ না খেললে ঘুমিয়ে পড়ে। প্রথম খেলোয়াড় ONLINE স্ক্রিন খুললে **সার্ভার জাগছে, একটু অপেক্ষা করো** দেখাবে; সাধারণত ১ মিনিটের মধ্যে জেগে যায়।
- সার্ভার রিস্টার্ট হলে খোলা রুম মুছে যায়।
- কানেকশন ও সার্ভার পরীক্ষা করতে: `npm run check:online <wss-url> --origin <origin> --wait 120`।
- Render-এ পড়ানোর ধাপ: [docs/DEPLOY_RENDER.md](docs/DEPLOY_RENDER.md)।

## সোর্স থেকে Android বিল্ড

প্রয়োজন Node.js 24+, Java 21 এবং Android SDK। Windows PowerShell-এ প্রকল্পের মূল ফোল্ডার থেকে চালান।

```powershell
. .\scripts\android-env.ps1
npm ci
npm run apk
```

জানা থাকুক: APK থেকে `https://gulimar.vercel.app/config.json` পড়া হয়, তাই দূরের সার্ভারের ঠিকানা বদলাতে হলে শুধু `config.json` বদলে push করলেই যথেষ্ট।

```powershell
$env:GULIMAR_WEB_ORIGIN="https://gulimar.vercel.app"
npm run apk
```

বিল্ডে `build/GuliMar-debug.apk` তৈরি হবে এবং সেটি `build/GuliMar.apk` নামেও কপি হবে। SDK সেটআপের বিস্তারিত [BUILD_ANDROID.md](BUILD_ANDROID.md)-এ আছে।

## প্রকল্পের ফোল্ডার

| পথ | ব্যবহার |
| --- | --- |
| `client/` | গেম রানটাইম, চরিত্র, ম্যাপ, UI, সেটিংস ও স্টাইল |
| `shared/` | ক্লায়েন্ট ও সার্ভারের সাধারণ গেম ডেটা |
| `js/` | পুরোনো গেম ডেটার সামঞ্জস্যপূর্ণ এন্ট্রি |
| `art/characters/reference/` | চরিত্রের মূল রেফারেন্স ছবি |
| `assets/` | গেমে ব্যবহৃত ছবি |
| `android/` | Android প্রজেক্ট |
| `docs/screenshots/` | README-এর স্ক্রিনশট |
| `docs/screenshots/archive/` | পুরোনো HUD ও পরীক্ষার ছবি |
| `build/GuliMar.apk` | ডাউনলোডের APK (সর্বশেষ বিল্ড) |
| `build/GuliMar-debug.apk` | বিল্ডের মূল debug APK |
| `config.json` | অনলাইন সার্ভারের ঠিকানা |
| `server/` | অনলাইন সার্ভার |
| `docs/DEPLOY_RENDER.md` | Render-এ সার্ভার পড়ানোর বাংলা গাইড |

ফোল্ডারের দায়িত্ব ও রানটাইম লোডের ক্রমের জন্য [আর্কিটেকচার গাইড](docs/ARCHITECTURE.md) দেখুন।
