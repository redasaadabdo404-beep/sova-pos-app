# SOVA POS — تطبيق مستقل

هذا مشروع بداية قابل للتشغيل لتطبيق SOVA POS باستخدام Expo + React Native، مع غلاف Windows عبر Electron.

## المتطلبات
- Node.js LTS
- Android Studio لمحاكي/بناء Android محلي
- حساب Apple وEAS لبناء iOS
- Windows لبناء ملف EXE

## التشغيل
```bash
npm install
npx expo start
```
ثم افتح Expo Go أو شغّل محاكي Android. لتشغيل نسخة الويب:
```bash
npm run web
```

## نسخة Windows
```bash
npm run dist:win
```
ينتج ملف التثبيت داخل مجلد `release`.

## نسخة Android
```bash
npx eas-cli build --platform android --profile preview
```
يمكن تثبيت EAS CLI عند الحاجة:
```bash
npm install -g eas-cli
```

## نسخة iPhone
```bash
npx eas-cli build --platform ios
```
بناء iOS يتطلب إعداد Apple Developer من حساب المستخدم.

## ملاحظات مهمة
- التطبيق يستخدم نفس Supabase URL وPublishable Key المرسلين للمشروع.
- لا تضع مفتاح `service_role` داخل التطبيق.
- يجب أن تسمح سياسات RLS للمستخدمين المصرح لهم بقراءة المنتجات وإنشاء الطلبات، وللمدير بتعديل المنتجات.
- هذا إصدار تأسيسي: تسجيل الدخول، تحميل المنتجات، السلة، الخصم، إنشاء الطلب، الطلبات، المطبخ، إدارة المنتجات الأساسية، التقارير والطباعة.
- رفع الصور من الجهاز، إدارة الموظفين المتقدمة، الطباعة الحرارية المباشرة، والمزامنة دون إنترنت تحتاج مرحلة ربط واختبار إضافية.
- لا يغير هذا المشروع ملفات موقع GitHub Pages ولا يحذف بيانات Supabase.
