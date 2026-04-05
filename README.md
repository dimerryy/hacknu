# Цифровой двойник локомотива

Полностековый дашборд реального времени для мониторинга телеметрии локомотивов с индексом здоровья, алертами и картой маршрута.

Поддерживает два типа локомотивов: **TE33A** (дизель) и **KZ8A** (электровоз).

---

## Быстрый старт

### Вариант 1 — Docker (рекомендуется)

```bash
docker compose up --build
```

Открыть:
- **http://localhost:5173** — Центр управления (логин: `admin` / `changeme`)
- **http://localhost:3002** — Кабина машиниста (логин: ID локомотива (KZ8A-001|TE33A-017|TE33A-042) / `changeme`)

Открыть в браузере: **http://localhost:5173**

| Сервис | Адрес |
|--------|-------|
| Центр управления (диспетчер) | http://localhost:5173 |
| Кабина машиниста (инженер) | http://localhost:3002 |
| Бэкенд API | http://localhost:3001/api |
| Swagger / OpenAPI | http://localhost:3001/api/docs |
| Симулятор 1 (TE33A-017) | http://localhost:8080 |
| Симулятор 2 (KZ8A-001) | http://localhost:8081 |
| Симулятор 3 (TE33A-042) | http://localhost:8082 |

### Вариант 2 — Локальная разработка

**Шаг 1 — скопировать переменные окружения:**
```bash
cp backend/.env.example              backend/.env
cp raw-locomotive-simulator/.env.example  raw-locomotive-simulator/.env
cp frontend/.env.example             frontend/.env
```

**Шаг 2 — запустить сервисы (каждый в своём терминале):**
```bash
# Терминал 1 — симулятор
cd raw-locomotive-simulator
npm install && npm start

# Терминал 2 — бэкенд
cd backend
npm install && npm start

# Терминал 3 — центр управления (диспетчер, с hot-reload)
cd frontend
npm install && npm run dev

# Терминал 4 — кабина машиниста (инженер, с hot-reload, порт 3002)
cd frontend
npm run dev:engineer
```

Открыть:
- **http://localhost:5173** — Центр управления (логин: `admin` / `changeme`)
- **http://localhost:3002** — Кабина машиниста (логин: ID локомотива / `changeme`)

---

## Два интерфейса

| | Центр управления | Кабина машиниста |
|---|---|---|
| Порт | 5173 | 3002 |
| Пользователь | Диспетчер / Admin | Машинист |
| Логин | `admin` | ID локомотива (`TE33A-017`, `KZ8A-001`, …) |
| Пароль | `API_PASSWORD` (`.env`) | тот же `API_PASSWORD` |
| Вид | Весь парк + детали каждого лок. | Только свой локомотив |

Машинист видит **ровно тот же дашборд**, что и диспетчер при выборе его локомотива — вкладка парка скрыта, переключение недоступно.

---

## Архитектура

```
Симулятор (×3, порты 8080–8082)
    │  WebSocket — сырая телеметрия (1 Гц)
    ▼
Бэкенд (порт 3001)
    ├─ EMA-сглаживание (α=0.3)
    ├─ Движок порогов → алерты
    ├─ Индекс здоровья (0–100, A–E)
    ├─ SQLite (история 72 ч)
    └─ WebSocket → фронтенд
            │
            ▼
Фронтенд (порт 5173)
    React + TypeScript + Tailwind + ECharts + Leaflet
```

Подробная документация: [ARCHITECTURE.md](./ARCHITECTURE.md)

---

## Сценарий демо

### 1. Нормальный режим
Откройте дашборд — все три локомотива видны на карте парка. Индекс здоровья ~90+, зон предупреждений нет.

### 2. Режим неисправности
```bash
curl -X POST http://localhost:8080/api/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"fault"}'
```
Или нажмите кнопку **Fault** в строке статуса. Через 10–20 секунд появятся алерты, индекс здоровья снизится.

### 3. Пиковая нагрузка (x10)
```bash
curl -X POST http://localhost:8080/api/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"highload"}'
```
Симулятор генерирует **10 пакетов/сек** вместо 1.

### 4. Потеря связи
```bash
curl -X POST http://localhost:8080/api/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"offline"}'
```
Индикатор переходит в «Переподключение…», бэкенд автоматически переподключается.

### 5. Электровоз KZ8A
```bash
curl -X POST http://localhost:8081/api/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"fault"}'
```
Выберите вкладку **KZ8A-001** в дашборде.

### 6. Воспроизведение и экспорт
- Нажмите **▶ Воспроизведение** для перемотки последних 15 минут
- Нажмите **CSV / JSON / PDF** для выгрузки отчёта

---

## Переменные окружения

Каждый сервис имеет свой `.env` файл. Шаблоны:

| Файл | Описание |
|------|----------|
| `backend/.env.example` | Порт, база данных, конфигурация парка |
| `raw-locomotive-simulator/.env.example` | Порт, тип локомотива, маршрут |
| `frontend/.env.example` | URL бэкенда для Vite-прокси |

---

## API

Документация Swagger: **http://localhost:3001/api/docs**

Основные эндпоинты:

| Метод | Путь | Описание |
|-------|------|----------|
| GET | `/api/health` | Health-check сервиса |
| GET | `/api/status` | Статистика ingestion, кол-во WS-клиентов |
| GET | `/api/fleet` | Состояние всего парка |
| GET | `/api/history` | История телеметрии (max 1500) |
| GET | `/api/alerts` | Журнал алертов |
| GET | `/api/health-timeline` | График индекса здоровья |
| GET | `/api/export?format=csv\|json\|pdf` | Выгрузка отчёта |
| GET | `/api/thresholds?type=TE33A\|KZ8A` | Конфигурация порогов |

WebSocket: `ws://localhost:3001/ws` — поток `telemetry.processed`

---

## Индекс здоровья

```
score = Σ(вес_i × статус_i) / Σ(вес_i) × 100
      − штраф за алерты (3 балла × кол-во алертов, макс. 15)

статус: норма=1.0 · предупреждение=0.5 · критично=0.0
```

| Оценка | Баллы | Статус |
|--------|-------|--------|
| A | 90–100 | Отлично |
| B | 75–89 | Хорошо |
| C | 55–74 | Удовлетворительно |
| D | 35–54 | Плохо |
| E | 0–34 | Критично |

---

## Стек технологий

| Слой | Технологии |
|------|-----------|
| Фронтенд | React 18, TypeScript, Tailwind CSS, ECharts, Leaflet |
| Бэкенд | Node.js, Express, ws, better-sqlite3 |
| Симулятор | Node.js, Express, ws |
| Инфра | Docker Compose, OpenAPI/Swagger |
| БД | SQLite (WAL-режим, хранение 72 ч) |
