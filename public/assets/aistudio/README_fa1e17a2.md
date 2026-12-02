# مختبر الدارات الكهربائية — TypeScript

| الجزء | التقنية | المكان |
|---|---|---|
| اللغة | TypeScript (strict) | كل `src/` |
| الواجهة | React | `src/App.tsx`, `src/ui/` |
| الرسم والتفاعل | PixiJS v8 | `src/board/Board.ts` |
| الرموز الكهربائية | SVG | `src/board/symbols.ts` |
| محرك المحاكاة | TypeScript مستقل عن الواجهة | `src/engine/` (لا يستورد React ولا Pixi) |
| قاعدة البيانات | SQLite (sql.js/WASM + IndexedDB) | `src/db/sqlite.ts` |

```
npm install
npm run dev        # تشغيل التطوير
npm test           # اختبار المحرك (دون متصفح)
npm run build      # فحص الأنواع + بناء الإنتاج
```
