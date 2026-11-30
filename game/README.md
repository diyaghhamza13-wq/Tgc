# قفّوز (Qaffoz) – لعبة أندرويد

لعبة جري وقفز: الثعلب كيجري فالصحرا، كتضغط على الشاشة باش يقفز (جوج ضغطات = قفزة دوبل)،
كتفادى الصبّار والحجر والطيور، وكتجمع النجوم باش تزيد السكور. السرعة كتزيد مع الوقت،
وأحسن سكور كيتسجّل فالتيليفون.

## البنية
- `www/index.html` – اللعبة كاملة (HTML5 Canvas + JavaScript، بلا مكتبات). تقدر تحلها فأي متصفح باش تجربها.
- `android/` – مشروع أندرويد (Java) كيعرض اللعبة فـ WebView بشاشة كاملة وبالعرض (landscape).

## كيفاش تجيب ملف APK
كل مرة كيتبدّل شي حاجة فـ `game/`، GitHub Actions كيبني التطبيق أوتوماتيكيا:
1. دخل لـ **Actions** فالريبو ← **Build Android game (Qaffoz)**.
2. حل آخر run ناجح، وتحت **Artifacts** نزّل `qaffoz-apk`.
3. فكّ الـ zip وحط `app-debug.apk` فالتيليفون وثبّتو (خاصك تسمح بـ "تثبيت من مصادر غير معروفة").

## البناء من جهازك
حل الدوسي `game/android` فـ Android Studio، ولا من التيرمينال:
```
cd game/android
./gradlew assembleDebug
```
الـ APK كيخرج فـ `app/build/outputs/apk/debug/app-debug.apk`.

## ملاحظة
هاد الـ APK موقّع بمفتاح debug، مزيان للتجربة. باش تنشرها فـ Google Play خاصك تصايب مفتاح release وتبني `bundleRelease`.
