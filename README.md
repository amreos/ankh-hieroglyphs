# 𓋹 ANKH | عَنخ

An open-source, nonprofit Android dictionary and learning tool for Ancient Egyptian. Includes a local SQLite catalog and an Arabic editorial interface. Search words by spelling, transcription or meaning, open linked examples, trace signs and practise with short Egyptian Arabic audio lessons.

عَنخ مشروع غير ربحي لتعلّم المصرية القديمة وقراءة الكتابة الهيروغليفية. تتبع الواجهة لغة الجهاز تلقائيًا، ويمكن اختيار لغة من زر الكرة الأرضية. عند غياب لغة مدعومة تظهر الإنجليزية. المعاني المرجعية بالإنجليزية أو الألمانية، ويشمل المحتوى ترجمات آلية تحتاج مراجعة. التسجيلات بالمصرية. يعمل القاموس والدروس والألعاب دون اتصال.. لا إعلانات ولا حسابات ولا اشتراكات.

## Language settings in 1.2.0 (3)

Ankh uses the first supported device language and falls back to English. Tap the globe to pick a language or return to device settings. The preference, bookmarks and progress stay on this device.

The 35 interface choices include Simplified and Traditional Chinese. The translations ship with the app and work offline. Some interface strings, exercises and short glosses use machine translation and may need corrections. Consult the English or German source definitions. The dictionary has partial coverage in other languages. All 21 recorded clips use a synthetic voice in Egyptian Arabic. The optional GitHub feed updates Arabic glosses only.

To test language selection and screen layouts, run `python3 tests/locales.py` after building with `bash build.sh --unsigned`. The UI tests use Playwright with Chromium.

## تحديث المعاني

افتح «القاموس» ثم «تحديث» واضغط «ابحث عن تحديث». بعد عرض ملخّص التغييرات اضغط «طبّق التحديث». التصحيحات التي يعتمدها المشرف تُقرأ من [ملف التحديث التراكمي](updates/arabic.json). يمكنك تنزيله واستيراده يدويًا على جهاز آخر. لا تتطلب القراءة أو اللعب أي اتصال.

## القاموس

| المجموعة | محتوى الإصدار 1.2.0 |
| --- | --- |
| المداخل | ٣٥٬٨٢٠ مدخلًا بينها أسماء وألقاب وجذور |
| الرسوم | ١٢٬٤٥٠ مدخلًا له رسم |
| التعريب | ١٬١٨٩ معنى عربيًا مختصرًا |
| فهرس العلامات | ١٬٠٧١ علامة |
| الشواهد | ١٢٬٧٧٣ شاهدًا، منها ٥٠ بالعربي |
| التعلّم | ٨ دروس و١٨ سؤالًا و٢١ مقطعًا صوتيًا |

الشروح العربية اجتهادات تعليمية تشمل أحيانًا أول دلالة فقط وتحتاج إلى المراجعة. خمسة مداخل بلا شرح مرجعي. هناك ٤٤٤ معرّفًا في الشواهد خارج مجموعة المداخل الحالية. أبقيناها في فهرس المراجع الناقصة كي تظل قابلة للتتبّع. العلامات معروضة خطيًا. الشرح الصوتي اصطناعي باللهجة المصرية، وقراءة الألفاظ القديمة تقريبية.

## تحرير المعاني

من جذر المشروع شغّل

```bash
python3 database/editor.py
```

يفتح المحرر على جهازك فقط. ابحث عن المعنى أو رقم المدخل أو كود العلامة. اكتب الترجمة والمرجع واحفظها. زر «نسخة احتياطية» يحفظ القاعدة مع السجل، و«تنزيل تحديث للموبايل» يصدّر تصحيحات عربية تراكمية فقط. في أندرويد افتح القاموس ثم «تحديث» لاختيار الملف ومراجعة التغييرات. الرجوع للقاموس المرفق متاح من نفس الشاشة.

قاعدة المصدر هي [ankh.sqlite3](database/ankh.sqlite3). كل نسخة محلية مستقلة، ويحفظ المشرف التصحيحات المقبولة في الفرع الرئيسي. لا يرفع المحرر أي ملفات بنفسه. يُرجى عدم وضع أي معلومات شخصية في سجل المراجعة. قبل نشر أي تعديل راجع [دليل المساهمة](CONTRIBUTING.md).

## بناء أندرويد على Linux

يحتاج إلى Python 3.9 أو أحدث وOpenJDK 17 أو 21 وAndroid SDK Platform 36 وBuild-Tools 36.0.0 وzip وunzip وcurl. المسار الافتراضي للـSDK هو `~/Android/Sdk`. يمكن تعيين `ANDROID_SDK_ROOT`. يعتمد التطبيق على Android System WebView محدث، ويدعم Android 8 أو أحدث.

```bash
python3 database/catalog.py verify
python3 tests/data_check.py
bash build.sh --preview
```

لإنتاج APK وAAB موقّعين استخدم `bash build.sh`. يُنزّل البناء أداة Google bundletool 1.18.2 عند الحاجة ويتحقق من بصمتها. يمكن تمرير المسار المحلي للأداة في `BUNDLETOOL_JAR`. تُحفظ النتائج داخل `out`. ينشئ السكربت مفتاح رفع محليًا إن لم يكن المجلد موجودًا. احتفظ بنسخة احتياطية مشفّرة من `~/.local/share/atumss/ankh/` بالكامل. استرجعه قبل البناء على جهاز جديد. احتفظ بكل المفاتيح وكلمات السر خارج Git. استخدم اسم حزمة مختلفًا لنسختك المستقلة قبل توزيعها.

تستخدم اختبارات الواجهة الاختيارية Playwright وChromium. ابنِ `bash build.sh --unsigned` ثم شغّل `python3 tests/smoke.py`. توجد قائمة لاختبارات الهاتف في [DEVICE.md](tests/DEVICE.md).

## الخصوصية والتحديثات

تُحفظ النجوم والأخطاء والمفضلة على جهاز المستخدم. حذف بيانات التطبيق يمحوها. الاتصال اختياري عند طلب التحقق من تصحيحات القاموس. يتلقى GitHub معلومات الاتصال المعتادة ومنها عنوان IP. لا يرسل التطبيق عمليات البحث أو سجل التعلّم أو معلومات شخصية ضمن طلب التحديث. تُفحص التعديلات كنصوص عربية مرتبطة بمعرّفات معروفة ويحتاج تطبيقها إلى موافقة المستخدم.

## License & credits

Original application code, build scripts and editor are released under [GPL-3.0-only](LICENSE). The original illustration and synthetic lesson audio are included as project assets for redistribution with the application under the same terms to the extent rights are held. No private voice model or signing material is distributed.

TLA data and adaptations including Arabic glosses are [CC BY-SA 4.0](data/CC-BY-SA-4.0.txt). The sign index incorporates Unicode Unikemet. Noto fonts and Unicode data retain their own terms. See [data sources and changes](DATA-LICENSE.txt), [notices](assets/notices.txt) and [original dataset cards](data/). The project is independent of the institutions cited.
