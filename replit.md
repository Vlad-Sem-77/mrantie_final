# Мусье Рантье

Мобильное приложение для учёта аренды недвижимости — объекты, история платежей, статистика, экспорт данных.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Mobile: Expo (React Native) with expo-router
- State: React Context + AsyncStorage (local storage on device)
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/rentier/` — Expo mobile app
- `artifacts/rentier/context/AppContext.tsx` — main state (objects + payments), AsyncStorage persistence, export/import
- `artifacts/rentier/app/(tabs)/index.tsx` — Объекты tab
- `artifacts/rentier/app/(tabs)/history.tsx` — История tab
- `artifacts/rentier/app/(tabs)/stats.tsx` — Статистика tab
- `artifacts/rentier/app/object-detail.tsx` — Object detail + payment buttons
- `artifacts/rentier/components/AddObjectModal.tsx` — Add/edit object form
- `artifacts/rentier/components/AddPaymentModal.tsx` — Add payment form
- `artifacts/rentier/constants/colors.ts` — Navy/gold theme tokens

## Architecture decisions

- All data stored locally via AsyncStorage — no backend required for MVP
- Export/import via JSON backup for restore + human-readable TXT report
- Payment types: аренда / коммуналка / залог получен / залог возвращён / прочее
- Aренда and залог amounts are pre-filled from the object when adding payment
- Статистика screen: summary tiles + per-object breakdown + save report button

## Product

- Вкладка Объекты: список объектов с кнопкой + для добавления, переход в карточку объекта
- Карточка объекта: инфо, метрики, кнопки быстрого добавления платежа (аренда/коммуналка/залог/прочее), история
- Вкладка История: все платежи с фильтрами по объекту и периоду, итоги вверху
- Вкладка Статистика: сводные плитки + список доходов по объектам + меню «Выгрузка данных»
- Экспорт: JSON-бэкап для переноса данных + читаемый отчёт TXT
- Импорт: JSON-бэкап восстанавливается через «Загрузить JSON-отчёт» в меню «Выгрузка данных»

## User preferences

- Валюта: рубли (₽)
- Язык: русский
- Хранение: локально (AsyncStorage), потом возможно облако
- Платежи добавляются вручную из карточки объекта
- После любых правок в `artifacts/rentier` обязательно запускать `pnpm --filter @workspace/rentier run typecheck`
- Изменения в мобильном приложении делаются только по явному указанию пользователя — без лишних доработок и расплывчатых вопросов

## Gotchas

- Always run codegen after OpenAPI spec changes
- expo-file-system, expo-sharing and expo-document-picker must match Expo SDK version (~19.0.x, ~14.0.x, ~13.0.x)

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
