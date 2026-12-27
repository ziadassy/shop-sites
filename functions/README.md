# تشغيل الأوردرات الحقيقية لمتجر «خيط»

الديمو الحالي بيشتغل على جهاز العميل: الأوردر بيتحفظ في المتصفح، ورقم الأوردر والتتبع شغالين عليه.
الكود اللي تحت بيحوّله لمحل حقيقي بأوردرات محفوظة على السيرفر — من غير سيرفر مدفوع.

## اللي موجود في الفولدر ده

```
functions/
  _catalog.js              جدول الأسعار والمقاسات والألوان (من ملف بيانات الموقع)
  _lib.js                  التحقق من المدخلات، حساب الإجمالي، رقم الأوردر، rate limit
  api/orders.js            POST /api/orders — إنشاء أوردر
  api/orders/[id].js       GET  /api/orders/KH-…?phone=… — تتبع
  api/admin/orders.js      GET/PATCH /api/admin/orders — قائمة الأوردرات وتغيير الحالة
```

نقاط مهمة:
- **السعر بيتحسب على السيرفر** من `_catalog.js`. أي سعر أو إجمالي بيجي من المتصفح بيتم تجاهله.
- التحقق من المدخلات كله على السيرفر: الاسم، الموبايل، العنوان، المقاس، اللون، الكمية، والحد الأقصى للأوردر.
- التتبع محتاج رقم الأوردر **و** الموبايل اللي طلب بيه. الاسم بيرجع مقنّع، ومفيش عنوان في الرد.
- الأدمن محمي بتوكن في متغير بيئة (`ADMIN_TOKEN`)، بيتقارن على السيرفر. مفيش أي سر في صفحات الموقع.
- `rate limit` بسيط على KV: 5 أوردرات في الدقيقة لكل IP.

## خطوات التشغيل (٥ دقايق، مرة واحدة)

1. Cloudflare → **Workers & Pages** → Create → **Pages** → Connect to Git → اختار ريبو `shop-sites`.
   - Build command: فاضي. Build output directory: `/`.
2. من إعدادات المشروع → **Functions** → **KV namespace bindings** → أضف:
   - Variable name: `ORDERS`
   - KV namespace: اعمل واحد جديد اسمه `shop-orders`.
3. **Settings → Environment variables** → أضف `ADMIN_TOKEN` بقيمة طويلة عشوائية (دي كلمة سر لوحة الإدارة).
4. في `assets/shop-api-config.js` غيّر السطر لـ:
   ```js
   window.SHOP_API = { enabled: true, base: "" };
   ```
   واعمل commit. (الصفحات على نفس الدومين، فالـbase فاضي.)
5. افتح `/clothing/admin.html` على دومين Cloudflare، وادخل بالتوكن.

## ملاحظات

- الملفات دي مش بتأثر على GitHub Pages: صفحات ستاتيك عادي، والـ`functions/` بيتقرأ بس على Cloudflare Pages.
- لو حبيت Netlify أو Vercel بدل Cloudflare: نفس الـ4 مسارات تتحوّل لـNetlify Functions أو Vercel Functions بسهولة، والمنطق كله في `_lib.js`.
- لتغيير المنتجات أو الأسعار: عدّل `data3.py` وأعد بناء الموقع — `_catalog.js` بيتولد تلقائيًا بنفس الأسعار اللي في الصفحات.
